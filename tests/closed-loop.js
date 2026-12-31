const assert=require('node:assert/strict')
const {run}=require('../closed-loop')
const {score,accept,validate,REGIONS}=require('../evidence')
const feature=(id,region,holdout=false)=>({id,region,view:'front',target:0,tolerance:1,confidence:1,holdout,metric:'synthetic'})
const spec={version:1,stage:'geometry',features:[feature('eye','eye.left'),feature('jaw','jaw'),feature('held','eye.left',true)]}
const opts={requireCoverage:false,regionSlack:0,relativeSlack:0}
assert.throws(()=>validate(spec),/Missing confident/)
assert.throws(()=>score(spec,{eye:1,jaw:1},opts),/Missing candidate/)
const base=score(spec,{eye:1,jaw:4,held:1},opts)
const bad=score(spec,{eye:2,jaw:0,held:1},opts)
assert.ok(bad.total<base.total)
assert.equal(accept(base,bad,opts).ok,false)
assert.equal(accept(base,score(spec,{eye:0,jaw:0,held:1.1},opts),opts).ok,false)
const controls=[{id:'a',stage:'geometry',region:'jaw',min:0,max:2,step:.01,probe:.1,limit:.5},
{id:'b',stage:'appearance',region:'lips',min:0,max:2,step:.01,probe:.1,limit:.5}]
function fixture({fail=false,drift=false,stale=false}={}){
 let state={a:0,b:1},protectedState=1,n=0
 return {controls,read:async()=>({...state}),protection:async()=>({protectedState}),
 write:async x=>{state={...x};protectedState=drift&&x.a!==0?2:1},
 capture:async ({sequence})=>{
   if(fail&&++n===2)throw Error('capture failed')
   return {sequence:stale?0:sequence,frames:{front:'f'+sequence,left:'l'+sequence,right:'r'+sequence},
    values:{eye:1-state.a*.5,jaw:2-state.a,held:1-state.a*.5}}
 }}
}
;(async()=>{
 const a=fixture(), result=await run(a,spec,{...opts,passes:4})
 assert.ok(result.final.total<result.baseline.total)
 assert.ok(result.candidate.a>0);assert.equal(result.candidate.b,1)
 assert.deepEqual(await a.read(),{a:0,b:1});assert.equal(result.verifiedInNativeEditor,false)
 for(const [flags,msg] of [[{fail:true},/capture failed/],[{drift:true},/Protected native state changed/],[{stale:true},/stale capture/]]){
  const a=fixture(flags);await assert.rejects(run(a,spec,opts),msg)
  assert.deepEqual(await a.read(),{a:0,b:1})
 }
 console.log('closed-loop: synthetic regression, holdout, boundary, isolation, failure rollback, stale capture passed')
})().catch(e=>{console.error(e);process.exitCode=1})
