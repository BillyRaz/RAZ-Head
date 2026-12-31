// Synchronous evaluators receive absolute controls. Always restore live state.
const {isDeepStrictEqual:same}=require('node:util')
function fit(adapter,target,{passes=5,weights=target.map(()=>1),locks=[],ridge=1e-6,tolerance=1e-5}={}){
  const {controls,read,write,measure}=adapter
  const initial=structuredClone(read())
  const check=y=>{
    if(!Array.isArray(y)||!y.length||y.length!==target.length||!y.every(Number.isFinite))throw Error('Invalid measurement')
    return y.slice()
  }
  check(target)
  if(check(weights).some(x=>x<0)||!weights.some(Boolean)||!(ridge>0)||!Number.isInteger(passes)||passes<1)throw Error('Invalid options')
  const active=controls.filter(c=>!locks.includes(c.id)&&!locks.includes(c.group))
  const score=y=>Math.sqrt(y.reduce((s,v,i)=>s+weights[i]*(target[i]-v)**2,0)/weights.reduce((a,b)=>a+b))
  const history=[]
  let state=structuredClone(initial), y=check(measure()), status='pass limit'
  function restore(x){
    write(structuredClone(x))
    if(!same(x,read()))throw Error('Rollback readback mismatch')
  }
  try{
    for(let pass=0;pass<passes;pass++){
      const before=score(y)
      if(before<=tolerance){status='converged';break}
      const columns=[]
      for(const c of active){
        const {id,min,max,step}=c, value=state[id]??0
        const h=Math.min(c.probe,value-min,max-value)
        if(!(h>=step&&step>0&&c.limit>0))continue
        const sample=d=>{
          try{
            write({...state,[id]:value+d})
            if(Math.abs(read()[id]-(value+d))>1e-7)throw Error('Probe clipped')
            return check(measure())
          }finally{restore(state)}
        }
        const plus=sample(h),minus=sample(-h)
        columns.push({id,value,step,lo:Math.max(min-value,-c.limit),hi:Math.min(max-value,c.limit),
          derivative:plus.map((v,i)=>(v-minus[i])/(2*h))})
      }
      const residual=target.map((t,i)=>t-y[i])
      const dot=(a,b)=>a.reduce((s,v,i)=>s+weights[i]*v*b[i],0)
      const delta=columns.map(()=>0)
      for(let sweep=0;sweep<60;sweep++)columns.forEach(({lo,hi,derivative:a},j)=>{
        const old=delta[j]
        delta[j]=Math.max(lo,Math.min(hi,old+(dot(a,residual)-ridge*old)/(dot(a,a)+ridge)))
        a.forEach((v,i)=>residual[i]-=v*(delta[j]-old))
      })
      const row={before,columns,accepted:false}
      history.push(row)
      for(const scale of [1,.5,.25,.125]){
        const trial={...state}
        columns.forEach(({id,value,step,lo,hi},j)=>{
          const d=Math.round(scale*delta[j]/step)*step
          if(d&&d>=lo&&d<=hi)trial[id]=value+d
        })
        write(trial)
        const next=check(measure()),after=score(next)
        if(after<before-1e-12){
          Object.assign(row,{after,accepted:true,scale})
          state=structuredClone(read())
          y=next
          break
        }
        restore(state)
      }
      if(!row.accepted){status='stalled';break}
    }
    return {state,history,status:score(y)<=tolerance?'converged':status,measurements:y,error:score(y)}
  }finally{restore(initial)}
}
module.exports={fit}