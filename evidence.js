// Versioned image-observation contract. Values must be extracted from aligned
// reference/candidate images (or projected verified native geometry).
const VIEWS=['front','left','right']
const REGIONS={
  geometry:{
    front:['eye.left','eye.right','brow.left','brow.right','nose','mouth','cheek.left','cheek.right','jaw','chin'],
    left:['forehead','eye.left','nose','mouth','jaw','chin','ear.left'],
    right:['forehead','eye.right','nose','mouth','jaw','chin','ear.right']
  },
  appearance:{
    front:['skin','iris.left','iris.right','brow.left','brow.right','lid.left','lid.right','lips'],
    left:['skin','lips'],right:['skin','lips']
  }
}
function validate(spec,{requireCoverage=true}={}){
  if(spec?.version!==1||!REGIONS[spec.stage]||!Array.isArray(spec.features)||!spec.features.length)
    throw Error('Expected version 1 geometry or appearance evidence')
  const seen=new Set()
  for(const f of spec.features){
    if(typeof f.id!=='string'||!f.id||seen.has(f.id)||!REGIONS[spec.stage][f.view]?.includes(f.region)||
       !Number.isFinite(f.target)||!Number.isFinite(f.tolerance)||f.tolerance<=0||
       !Number.isFinite(f.confidence)||f.confidence<0||f.confidence>1||
       typeof f.holdout!=='boolean'||typeof f.metric!=='string'||!f.metric)
      throw Error('Invalid or duplicate evidence feature: '+f.id)
    seen.add(f.id)
  }
  const usable=spec.features.filter(f=>f.confidence>=.5)
  const missing=Object.entries(REGIONS[spec.stage]).flatMap(([view,regions])=>
    regions.filter(region=>!usable.some(f=>f.view===view&&f.region===region)).map(region=>view+'/'+region))
  if(requireCoverage&&missing.length)throw Error('Missing confident features: '+missing.join(', '))
  if(!usable.some(f=>!f.holdout))throw Error('No fitting features')
  return {usable,missing}
}
const group=f=>f.view+'/'+f.region
const average=a=>a.reduce((s,x)=>s+x,0)/a.length
function score(spec,values,{requireCoverage=true}={}){
  const {usable,missing}=validate(spec,{requireCoverage})
  const byGroup={},fitByGroup={},heldByGroup={}
  for(const f of usable){
    if(!Object.hasOwn(values,f.id)||!Number.isFinite(values[f.id]))throw Error('Missing candidate measurement: '+f.id)
    const error=(values[f.id]-f.target)/f.tolerance
    const item={id:f.id,error,confidence:f.confidence,holdout:f.holdout}
    ;(byGroup[group(f)]??=[]).push(item)
    ;((f.holdout?heldByGroup:fitByGroup)[group(f)]??=[]).push(item)
  }
  const rms=items=>Math.sqrt(items.reduce((s,x)=>s+x.confidence*x.error*x.error,0)/items.reduce((s,x)=>s+x.confidence,0))
  const summarize=groups=>Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,rms(v)]))
  const groups=summarize(byGroup), fitGroups=summarize(fitByGroup),holdoutGroups=summarize(heldByGroup)
  // Equal weight per view and region; a dense lip trace cannot overwhelm an eye.
  const balanced=summary=>average(VIEWS.filter(v=>Object.keys(summary).some(k=>k.startsWith(v+'/'))).map(v=>
    average(Object.entries(summary).filter(([k])=>k.startsWith(v+'/')).map(([,x])=>x*x))))
  return {groups,fitGroups,holdoutGroups,missing,
    total:Math.sqrt(balanced(groups)),fit:Math.sqrt(balanced(fitGroups))}
}
function accept(before,after,{minGain=.002,regionSlack=.08,relativeSlack=.02}={}){
  if(![minGain,regionSlack,relativeSlack].every(x=>Number.isFinite(x)&&x>=0))throw Error('Invalid acceptance thresholds')
  const regressions=[]
  for(const key of ['groups','holdoutGroups']){
    for(const [id,old] of Object.entries(before[key])){
      const next=after[key][id]
      if(!Number.isFinite(next)||next>old+regionSlack+relativeSlack*old)
        regressions.push({kind:key,id,before:old,after:next})
    }
  }
  return {ok:regressions.length===0&&after.fit<before.fit-minGain&&after.total<=before.total,regressions}
}
// Each fitting region receives equal total weight within its view. Use
// Huber reweighting at the current linearization point to reduce outliers.
function linearWeights(features,values){
  const train=features.filter(f=>!f.holdout&&f.confidence>=.5)
  const counts={},sums={}
  for(const f of train){(counts[f.view]??=new Set()).add(group(f));sums[group(f)]=(sums[group(f)]??0)+f.confidence}
  return train.map(f=>{
    const error=Math.abs((values[f.id]-f.target)/f.tolerance)
    return f.confidence/sums[group(f)]/counts[f.view].size*Math.min(1,2/Math.max(error,1e-9))
  })
}
module.exports={REGIONS,VIEWS,validate,score,accept,linearWeights}
