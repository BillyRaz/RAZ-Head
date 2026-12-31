const assert=require('node:assert/strict')
const {synchronized,staged,humanoit,metahuman}=require('../native-session')
const {REGIONS}=require('../evidence')
const {run}=require('../closed-loop')
const spec={version:1,stage:'geometry',features:Object.entries(REGIONS.geometry).flatMap(
  ([view,list])=>list.flatMap(region=>[false,true].map(holdout=>({
    view,region,metric:'px',id:view+region+holdout,target:2,tolerance:1,confidence:1,holdout
  }))))}
const control={id:'face.width',region:'global',stage:'geometry',min:-5,max:5,probe:1,limit:3,step:1}
const cameras={front:'a',left:'b',right:'c'}
let state={'face.width':0},counter=0
const hooks={controls:[control],cameras,read:async()=>state,write:async x=>{state=x},
  protection:async()=>({rig:'test'}),render:async view=>({view,id:String(++counter),camera:cameras[view]}),
  measure:async()=>Object.fromEntries(spec.features.map(f=>[f.id,state['face.width']]))}
async function test(){
  const out=await staged(synchronized(hooks),spec,[['global']])
  assert.equal(out.candidate['face.width'],2)
  assert.equal(out.reports[0].history[0].response[0].derivative[spec.features[0].id],1)
  assert.equal(state['face.width'],0)
  for(const render of [async view=>({view,id:view,camera:cameras[view]}),
      async view=>({view,id:view,camera:'wrong'})]){
    await assert.rejects(run(synchronized({...hooks,render}),spec),/drifting/)
    assert.equal(state['face.width'],0)
  }
  await assert.rejects(humanoit({call:async()=>({busy:true})}),/duplicate/)
  const bridge=async(op,x)=>({catalog:hooks.controls,read:state,write:op==='write'?await hooks.write(x):null,
    protection:{asset:'duplicate',body:[1],rig:'unrigged',topology:'test',materials:[1]}})[op]
  const baseline=state
  const corrupt=synchronized({...hooks,measure:async()=>{state={'face.width':4};return {}}})
  await assert.rejects(run(corrupt,spec),/State changed/)
  assert.deepEqual(state,baseline)
  const native=await metahuman({...hooks,bridge})
  assert.equal((await run(native,spec)).candidate['face.width'],2)
  assert.equal(state['face.width'],0)
  console.log('Session staging, signed derivative, camera drift, duplicate and rollback checks passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})