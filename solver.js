// RAZ Head • normalized measurements, no geometry or image payload
const RAZ = (() => {
  const front = ['Screen-left pupil','Screen-right pupil','Chin bottom','Left nose wing','Right nose wing','Left mouth corner','Right mouth corner','Left jaw angle','Right jaw angle']
  const side = ['Outer eye corner','Chin bottom','Nose tip','Chin front']
  const labels = ['Left profile','Front','Right profile']
  const keys = ['eyeSpace','noseWidth','mouthWidth','jawWidth','noseDepth','chinDepth']
  function measure(p, i) {
    if (!Array.isArray(p) || p.length !== (i===1?front:side).length ||
        p.some(a=>!Array.isArray(a)||a.length!==2||!a.every(Number.isFinite))) throw Error('Finish marking '+labels[i])
    const [a,b,c,d,e,f,g,h,j]=p
    if(i===1){
      const width=Math.hypot(b[0]-a[0],b[1]-a[1])
      const u=(b[0]-a[0])/width,v=(b[1]-a[1])/width
      const height=(c[1]-a[1])*u-(c[0]-a[0])*v
      const span=(x,y)=>((y[0]-x[0])*u+(y[1]-x[1])*v)/height
      const out=[width/height,span(d,e),span(f,g),span(h,j)]
      if(!(u>.9 && height>0 && out.every(n=>n>0 && n<2)))throw Error('Check front markers and screen order')
      return out
    }
    const height=b[1]-a[1],sign=Math.sign(c[0]-a[0])
    const out=[c,d].map(x=>sign*(x[0]-a[0])/height)
    if(!(height>0 && out[0]>.03 && out.every(n=>Math.abs(n)<1.5)))throw Error('Check profile eye, chin and nose')
    return out
  }
  function fit(reference,base,strength=0.5){
    if(!Number.isFinite(strength)||strength<0||strength>1)throw Error('Invalid strength')
    const errors=labels.map((_,i)=>{
      const r=measure(reference[i],i),b=measure(base[i],i)
      return r.map((n,k)=>n-b[k])
    })
    const [left,mid,right]=errors
    const blocked=[]
    const depth=left.map((x,i)=>{
      const y=right[i]
      if(Math.abs(x-y)>.05 || (x*y<0 && Math.min(Math.abs(x),Math.abs(y))>.01)){
        blocked.push(keys[4+i])
        return 0
      }
      return (x+y)/2
    })
    // Initial diagonal sensitivity estimates. Limit travel until native calibration.
    const gain=[950,750,600,800,1800,1650]
    const deltas=Object.fromEntries([...mid,...depth].map((x,i)=>
      [keys[i], Math.round(Math.max(-20,Math.min(20,x*gain[i]))*strength)||0]))
    return {format:'raz-head/0.1',units:'fractions of eye-to-chin height',errors:{left,front:mid,right},blocked,strength,humanoitDelta:deltas}
  }
  function apply(doc,delta){
    const v=doc?.head?.values
    if(doc?.version!==1 || typeof doc.name!=='string'||typeof doc.head?.preset!=='string'||!v||typeof v!=='object'||Array.isArray(v))throw Error('Choose a Humanoit v1 .face.json export')
    const copy=structuredClone(doc)
    for(const [k,n] of Object.entries(delta)){
      const old=Object.hasOwn(v,k)?v[k]:0
      if(!keys.includes(k)||!Number.isFinite(n)||Math.abs(n)>20||!Number.isFinite(old)||Math.abs(old)>100) throw Error('Unsupported slider or value: '+k)
      if(n)copy.head.values[k]=Math.max(-100,Math.min(100,old+n))
    }
    return copy
  }
  return {front,side,labels,keys,measure,fit,apply}
})()
if(typeof module!=='undefined')module.exports=RAZ
