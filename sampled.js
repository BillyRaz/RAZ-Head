const {fit}=require('./calibrate')
// Offline linear prediction for editors with asynchronous readback.
// Re-measure the proposed step inside the editor before accepting it.
module.exports=function propose({base,samples,h},measure,target,options={}){
  if(!(h>0&&Number.isFinite(h)))throw Error('Invalid probe size')
  const origin=measure(base)
  const controls=Object.keys(samples).map(id=>({
    id,min:-4*h,max:4*h,step:h/50,probe:h,limit:3*h
  }))
  const columns=controls.map(({id})=>{
    const [plus,minus]=samples[id].map(measure)
    return plus.map((x,i)=>(x-minus[i])/(2*h))
  })
  let state={}
  return fit({controls,read:()=>state,write:x=>{state=x},
    measure:()=>origin.map((x,i)=>controls.reduce((v,c,j)=>
      v+columns[j][i]*(state[c.id]??0),x))},target,{...options,passes:1})
}