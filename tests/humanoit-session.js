const assert=require('node:assert/strict')
const {humanoit}=require('../native-session')
const {run}=require('../closed-loop')
const id='face.size'
let value=0,body=1,seq=0,drift=false,missing=false,switched=false
const config={
 duplicate:'study.humanoit',
 definitions:[{id,region:'global',stage:'geometry',probe:1,limit:2}],
 cameras:{front:'front',left:'left',right:'right'},
 guard:async()=>({rig:'test',topology:'test',body:'test'}),
 saveFrame:async()=>String(++seq),
 measure:async()=>({width:value}),
 async call(name,args){
   switch(name){
     case 'humanoit_inspect':return {access:'control',files:true,capture:true,projects:{writable:true}}
     case 'humanoit_list_projects':return {current:switched?'other':this?.duplicate||'study.humanoit'}
     case 'humanoit_list_controls':{
       const controls=[{id,value,min:-3,max:3,step:1}]
       if(!args.ids)controls.push({id:'body.width',value:body})
       return {controls,total:controls.length}
     }
     case 'humanoit_get_preview':return {mode:'studio'}
     case 'humanoit_set_controls':
       assert.equal(args.changes[0].expected,value)
       value=args.changes[0].value
       if(drift)body=1+value
       return {applied:args.changes}
     case 'humanoit_capture':return {structuredContent:{...args,cameraKey:missing?null:args.angle},
       content:[{type:'image',data:'synthetic'}]}
     default: throw Error(name)
   }
 }
}
async function test(){
 const spec={version:1,stage:'geometry',features:[{id:'width',region:'jaw',view:'front',
   metric:'pixels',target:2,confidence:1,tolerance:1,holdout:false}]}
 const adapter=await humanoit(config)
 const solve=()=>run(adapter,spec,{requireCoverage:false})
 assert.equal((await solve()).candidate[id],2)
 assert.equal(value,0)
 drift=true
 await assert.rejects(solve(),/Protected/)
 assert.equal(body,1)
 drift=false
 missing=true
 await assert.rejects(solve(),/camera/)
 switched=true
 await assert.rejects(adapter.read(),/duplicate/)
 console.log('Humanoit transport, coupling, missing camera and switched project checks passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})