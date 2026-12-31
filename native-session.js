// No credentials, filenames or transport assumptions. All hooks are local.
const {isDeepStrictEqual:same}=require('node:util')
const {run}=require('./closed-loop')
const {VIEWS,validate}=require('./evidence')

function synchronized({controls,read,write,protection,render,measure,cameras}){
  const used=new Set()
  return {controls,read,write,protection,async capture({sequence,stage}){
    const before=structuredClone(await read()),frames={},images={}
    for(const view of VIEWS){
      const frame=await render(view,{sequence,stage})
      if(!frame || frame.view!==view || !frame.id || used.has(frame.id) ||
         !cameras[view] || !same(frame.camera,cameras[view]))
        throw Error('Missing, reused or drifting frame: '+view)
      used.add(frame.id)
      frames[view]=frame.id
      images[view]=frame
    }
    const values=await measure(images,{sequence,stage})
    if(!same(before,await read()))throw Error('State changed during measurement')
    return {frames,values,sequence}
  }}
}

async function humanoit({call,duplicate,definitions,measure,saveFrame,cameras,guard}){
  async function invoke(name,args={}){
    const result=await call('humanoit_'+name,args)
    if(!result||result.isError)throw Error('Failed native operation: '+name)
    return result.structuredContent||result
  }
  async function inspect(){
    const s=await invoke('inspect')
    if(s.busy||s.access!=='control'||!s.capture||!s.files||!s.projects?.writable||
       !duplicate||(await invoke('list_projects')).current!==duplicate)throw Error('Need active writable study duplicate')
    return s
  }
  await inspect()
  const ids=definitions.map(c=>c.id)
  if(!ids.length||ids.length>128||new Set(ids).size!==ids.length)throw Error('Invalid batch')
  const catalog=(await invoke('list_controls',{ids})).controls
  const controls=definitions.map(c=>{
    const n=catalog.find(x=>x.id===c.id)
    const geometry=/^(face|anatomy)\./.test(c.id)
    const appearance=/^(appearance|iris|skin|lashes)\./.test(c.id)
    if(!n||n.readOnly||!(geometry&&c.stage==='geometry'||appearance&&c.stage==='appearance'))
      throw Error('Unavailable or wrong stage: '+c.id)
    return {...c,min:n.min,max:n.max,step:n.step}
  })
  async function read(){
    await inspect()
    const entries=(await invoke('list_controls',{ids})).controls
    const state=Object.fromEntries(entries.map(c=>[c.id,c.value]))
    if(ids.some(id=>!Number.isFinite(state[id])))throw Error('Incomplete readback')
    return state
  }
  async function write(state){
    const prev=await read()
    const changes=ids.filter(id=>state[id]!==prev[id]).map(id=>({id,value:state[id],expected:prev[id]}))
    if(changes.length)await invoke('set_controls',{changes})
    if(!same(await read(),state))throw Error('Native readback mismatch')
  }
  async function protection(stage){
    const s=await inspect(),protectedValues={}
    let offset=0,total
    do{
      const page=await invoke('list_controls',{offset,limit:128})
      if(!page.controls?.length||!Number.isInteger(page.total)||page.total<1||
        (total!==undefined&&total!==page.total))throw Error('Incomplete protection catalog')
      total=page.total
      for(const {id,value} of page.controls){
        if(!controls.some(c=>c.stage===stage&&c.id===id))protectedValues[id]=value
      }
      offset+=page.controls.length
    }while(offset<total)
    const native=await guard(s,stage)
    if(!native?.topology||!native.rig||!native.body)throw Error('Missing native identity')
    return {native,protectedValues,engine:s.engine,garments:s.garments,preview:await invoke('get_preview')}
  }
  async function render(view,meta){
    const result=await call('humanoit_capture',{angle:view,focus:'head',width:640,height:640})
    const data=result.structuredContent, image=result.content?.find(x=>x.type==='image')
    if(result.isError||!image||!data?.cameraKey||data.angle!==view||data.width!==640||data.height!==640)
      throw Error('Missing Humanoit camera evidence')
    return {view,camera:data.cameraKey,id:await saveFrame(image,view,meta)}
  }
  return synchronized({controls,read,write,protection,render,measure,cameras})
}

// Each run restores its own baseline. The outer transaction also restores
// preceding accepted passes when a later region fails.
async function staged(adapter,spec,groups,options={}){
  validate(spec)
  if(!groups.length||groups.some(g=>!Array.isArray(g)||!g.length))throw Error('Empty stage')
  const original=structuredClone(await adapter.read())
  const protectedState=structuredClone(await adapter.protection(spec.stage))
  const reports=[]
  async function apply(state){
    await adapter.write(structuredClone(state))
    if(!same(await adapter.read(),state)||!same(await adapter.protection(spec.stage),protectedState))
      throw Error('Stage restoration or isolation failed')
  }
  try{
    for(const group of groups){
      const controls=adapter.controls.filter(c=>group.includes(c.region)||group.includes(c.id))
      const result=await run({...adapter,controls},spec,{...options,requireCoverage:true})
      reports.push(result)
      await apply(result.candidate)
    }
    return {candidate:structuredClone(await adapter.read()),reports,approved:false}
  }finally{await apply(original)}
}
// bridge dispatches to LandmarkSession on the editor thread. The state
// vector contains absolute offsets from one immutable coefficient baseline.
async function metahuman({bridge,render,measure,cameras}){
  const controls=await bridge('catalog')
  if(!Array.isArray(controls)||!controls.length)throw Error('No native landmark axes')
  const read=()=>bridge('read')
  const write=async state=>{
    await bridge('write',state)
    if(!same(state,await read()))throw Error('Landmark readback mismatch')
  }
  const protection=async stage=>{
    if(stage!=='geometry')throw Error('Landmark session is geometry only')
    const snapshot=await bridge('protection')
    if(!snapshot?.asset||!snapshot.body||!snapshot.rig||!snapshot.topology||!snapshot.materials)
      throw Error('Incomplete MetaHuman protection')
    return snapshot
  }
  return synchronized({controls,read,write,protection,render,measure,cameras})
}
module.exports={synchronized,humanoit,metahuman,staged}