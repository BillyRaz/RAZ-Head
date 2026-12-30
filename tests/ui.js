// Exercise both tabs, simulated canvas events and the saved JSON without a browser.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
class Element {
  children=[]
  fields={}
  querySelector(s){return this.fields[s]??=new Element()}
  getContext(){return new Proxy({}, {get:()=>()=>{}})}
  getBoundingClientRect(){return {left:0,top:0,width:800,height:1000}}
  setPointerCapture(){}
  setAttribute(){}
  append(el){this.children.push(el)}
  replaceChildren(){this.children=[]}
  click(){}
}
const document=new Element()
document.createElement=()=>new Element()
let blob
const $=s=>document.querySelector(s)
$('#strength').value=50
const context={document,structuredClone,Blob,setTimeout:()=>{},URL:{createObjectURL:b=>{blob=b}},createImageBitmap:async()=>({width:800,height:1000})}
vm.runInNewContext(['solver.js','app.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n'),context)
async function run(){
  for(const tab of ['#ref','#base']){
    $(tab).onclick()
    for(const [i,card] of $('section').children.entries()){
      await card.querySelector('input').onchange({target:{files:[{}]}})
      const c=card.querySelector('canvas')
      const points=i===1?[[300,300],[500,300],[400,700],[340,450],[460,450],[310,530],[490,530],[220,590],[580,590]]:[[300,300],[420,700],[tab==='#ref'?500:480,460],[450,650]]
      for(const [clientX,clientY] of points){
        c.onpointerdown({clientX,clientY})
        c.onpointerup()
      }
    }
  }
  assert.equal($('#save').disabled,true)
  const file={name:'base.face.json',text:async()=>JSON.stringify({version:1,name:'base',head:{preset:'neutral',values:{}}})}
  await $('#face').onchange({target:{files:[file]}})
  assert.equal($('#save').disabled,false)
  $('#save').onclick()
  assert.equal(JSON.parse(await blob.text()).head.values.noseDepth,10)
  $('#ref').onclick()
  $('section').children[0].querySelector('button').onclick()
  assert.equal($('#save').disabled,true)
  console.log('Simulated interface flow passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
