import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import solver from './calibrate.js'

// Use the user's installed editor and licensed runtime. Never export geometry.
export async function createAdapter(root,document,project){
  const load=rel=>import(pathToFileURL(resolve(root,rel)))
  const {controls}=await load('src/head/catalog.js')
  const {parseFace}=await load('src/precision/document.js')
  const {resolveAsset}=await load('services/epic-paths.mjs')
  const {readFileSync}=await import('node:fs')
  const bytes=rel=>readFileSync(resolveAsset(rel))
  const {loadPoseSkin}=await load('src/posing/skin.js')
  const {loadEpic}=await load('src/epic/index.js')
  const poseSkin=await loadPoseSkin({bytes:bytes('public/posing/skin-v1.bin')})
  const body=await loadEpic({poseSkin,bytes:bytes('public/epic/form-v1.bin')})
  const head=await body.enableHead({bytes:bytes('public/head/model-v1.bin')})
  parseFace(structuredClone(document),head)
  return faceAdapter(document,controls,settings=>{
    const result=head.apply({positions:body.anchor},settings)
    return project(result.positions)
  })
}

export function faceAdapter(document,catalog,evaluate){
  const source=structuredClone(document)
  const controls=catalog.map(c=>({...c,probe:5,limit:10}))
  const read=()=>structuredClone(source.head.values)
  const write=values=>{source.head.values=structuredClone(values)}
  const measure=()=>evaluate(structuredClone(source.head))
  return {controls,read,measure,write,fit(target,options){
    const report=solver.fit({controls,read,write,measure},target,options)
    const candidate=structuredClone(source)
    candidate.head.values=report.state
    return {candidate,report}
  }}
}