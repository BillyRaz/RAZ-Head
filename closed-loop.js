// Async native fitting. Adapter owns capture, material/geometry isolation,
// editor synchronization, readback, and absolute restoration.
const {isDeepStrictEqual:same}=require('node:util')
const {validate,score,accept,linearWeights,VIEWS}=require('./evidence')
async function run(adapter,spec,options={}){
  const {passes=4,ridge=.02,locks=[],requireCoverage=true}=options
  if(!Number.isInteger(passes)||passes<1||!Number.isFinite(ridge)||!(ridge>0)||!Array.isArray(locks))throw Error('Invalid solve options')
  const {usable}=validate(spec,{requireCoverage})
  const train=usable.filter(f=>!f.holdout)
  const controls=adapter.controls.filter(c=>c.stage===spec.stage&&!locks.includes(c.id)&&!locks.includes(c.region))
  const ids=new Set()
  for(const c of controls){
    if(ids.has(c.id)||![c.min,c.max,c.probe,c.step,c.limit].every(Number.isFinite)||
      c.min>=c.max||c.step<=0||c.probe<c.step||c.limit<c.step)throw Error('Invalid control: '+c.id)
    ids.add(c.id)
  }
  if(!controls.length)throw Error('No supported controls for '+spec.stage)
  if(typeof adapter.protection!=='function')throw Error('Native protection snapshot required')
  const original=structuredClone(await adapter.read())
  const protectedBaseline=structuredClone(await adapter.protection(spec.stage))
  if(protectedBaseline==null)throw Error('Missing native protection snapshot')
  async function checkProtection(){
    if(!same(await adapter.protection(spec.stage),protectedBaseline))throw Error('Protected native state changed')
  }
  for(const c of controls)if(!Number.isFinite(original[c.id])||original[c.id]<c.min||original[c.id]>c.max)
    throw Error('Missing/out-of-range native baseline: '+c.id)
  async function write(x,{check=true}={}){
    await adapter.write(structuredClone(x))
    if(!same(await adapter.read(),x))throw Error('Native readback mismatch')
    if(check)await checkProtection()
  }
  let seq=0
  async function capture(){
    await checkProtection()
    const expected=structuredClone(await adapter.read())
    const data=await adapter.capture({stage:spec.stage,sequence:++seq})
    // A capture must be for the requested state and identify all three views.
    // This validates metadata, not visual authenticity. Native adapters must
    // use fresh captures and validate the camera/light/pose lock themselves.
    if(data?.sequence!==seq||!data.frames||VIEWS.some(v=>typeof data.frames[v]!=='string'||!data.frames[v]))
      throw Error('Missing or stale capture evidence')
    await checkProtection()
    if(!same(expected,await adapter.read()))throw Error('State changed during capture')
    return {values:data.values,frames:data.frames,score:score(spec,data.values,{requireCoverage})}
  }
  const history=[]
  let state=structuredClone(original), current, baseline
  const norm=(v,f)=>v[f.id]/f.tolerance
  try{
    baseline=current=await capture()
    for(let pass=0;pass<passes;pass++){
      const columns=[]
      for(const c of controls){
        const distance=x=>Math.floor(Math.min(c.probe,x)/c.step+1e-9)*c.step
        const hp=distance(c.max-state[c.id]),hm=distance(state[c.id]-c.min)
        const h=Math.min(hp,hm)
        const p=h>=c.step?h:hp,m=h>=c.step?h:hm
        if(p+m<c.step)continue
        const readSample=async offset=>{
          if(!offset)return current.values
          try{
            await write({...state,[c.id]:state[c.id]+offset})
            return (await capture()).values
          }finally{await write(state)}
        }
        const plus=await readSample(p), minus=await readSample(-m)
        const range=Math.max(c.limit,c.step)
        columns.push({c,range,lo:Math.max(c.min-state[c.id],-range)/range,hi:Math.min(c.max-state[c.id],range)/range,
          a:train.map(f=>(norm(plus,f)-norm(minus,f))*range/(p+m))})
      }
      const w=linearWeights(usable,current.values)
      const residual=train.map(f=>(f.target-current.values[f.id])/f.tolerance)
      const dot=(a,b)=>a.reduce((s,x,i)=>s+w[i]*x*b[i],0)
      const d=columns.map(()=>0)
      for(let sweep=0;sweep<80;sweep++)for(const [j,col] of columns.entries()){
        const old=d[j]
        d[j]=Math.max(col.lo,Math.min(col.hi,old+(dot(col.a,residual)-ridge*old)/(dot(col.a,col.a)+ridge)))
        col.a.forEach((x,i)=>residual[i]-=x*(d[j]-old))
      }
      const response=columns.map(({c,range,a})=>({
        id:c.id,derivative:Object.fromEntries(train.map((f,i)=>[f.id,a[i]*f.tolerance/range]))
      }))
      const row={pass,before:current.score,probes:columns.map(x=>x.c.id),response,trials:[],accepted:false}
      history.push(row)
      for(const scale of [1,.5,.25,.125]){
        const trial={...state}
        columns.forEach(({c,range},j)=>{
          const change=Math.round(d[j]*range*scale/c.step)*c.step
          if(change&&Math.abs(change)<=c.limit+1e-9&&state[c.id]+change>=c.min&&state[c.id]+change<=c.max)trial[c.id]=state[c.id]+change
        })
        if(same(trial,state))continue
        await write(trial)
        const next=await capture(), verdict=accept(current.score,next.score,options)
        row.trials.push({scale,score:next.score,frames:next.frames,...verdict})
        if(verdict.ok){state=trial;current=next;row.accepted=true;break}
        await write(state)
      }
      if(!row.accepted)break
    }
    return {candidate:state,stage:spec.stage,baseline:baseline.score,final:current.score,frames:current.frames,
      baselineFrames:baseline.frames,history,verifiedInNativeEditor:false,
      status:history.some(x=>x.accepted)?'candidate for visual review':'stalled'}
  }finally{await write(original,{check:false});await checkProtection()}
}
module.exports={run}
