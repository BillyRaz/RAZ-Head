const $=s=>document.querySelector(s)
const groups=[0,1].map(()=>RAZ.labels.map(()=>({points:[]})))
let tab=0, faceDoc, result
function refresh(){
  const counts=groups.map(g=>g.reduce((s,v)=>s+v.points.length,0))
  $('#count').textContent='Photos '+counts[0]+'/17  ·  Character '+counts[1]+'/17'
  $('output').textContent=$('#strength').value+'%'
  $('#results').replaceChildren()
  result=null
  try{
    const data=groups.map(g=>g.map(v=>v.points))
    result=RAZ.fit(...data,$('#strength').value/100)
    $('#status').textContent=result.blocked.length?'Profiles disagree. Held at zero — '+result.blocked.join(', '):'Check the proposed changes before importing.'
    for(const [key,value] of Object.entries(result.humanoitDelta)){
      const d=document.createElement('div')
      d.innerHTML='<small>'+key+'</small><strong>'+(value>0?'+':'')+value+'</strong>'
      $('#results').append(d)
    }
  }catch(e){$('#status').textContent=counts.every(n=>n===17)?e.message:'Complete both sets to calculate slider changes.'}
  $('#recipe').disabled=!result
  $('#save').disabled=!result||!faceDoc
}
function show(n){
  tab=n
  $('#ref').setAttribute('aria-pressed',n===0)
  $('#base').setAttribute('aria-pressed',n===1)
  $('section').replaceChildren()
  groups[n].forEach((view,i)=>{
    const card=document.createElement('article'),names=i===1?RAZ.front:RAZ.side
    card.innerHTML='<div class="line"><h2>'+RAZ.labels[i]+'</h2><label>Choose image<input type="file" accept="image/png,image/jpeg,image/webp"></label></div><canvas width="800" height="1000"></canvas><div class="line"><span></span><button>Undo</button></div>'
    $('section').append(card)
    const c=card.querySelector('canvas'),ctx=c.getContext('2d'),msg=card.querySelector('span'),undo=card.querySelector('button')
    let rect,drag=-1
    function paint(){
      ctx.clearRect(0,0,800,1000)
      ctx.textAlign='center'
      ctx.font='30px system-ui'
      ctx.fillStyle='#a2b1c1'
      if(view.image){
        const im=view.image,s=Math.min(800/im.width,1000/im.height)
        const w=s*im.width,h=s*im.height
        rect=[400-w/2,500-h/2,w,h]
        ctx.drawImage(im,...rect)
      }else ctx.fillText(n?'Load character capture':'Load reference photo',400,500)
      view.points.forEach(([x,y],k)=>{
        ctx.beginPath()
        ctx.arc(x,y,9,0,Math.PI*2)
        ctx.fillStyle='#83ffda'
        ctx.fill()
        ctx.lineWidth=3
        ctx.strokeStyle='#16232b'
        ctx.stroke()
        ctx.strokeText(k+1,x,y-16)
        ctx.fillText(k+1,x,y-16)
      })
      const k=view.points.length
      msg.textContent=!view.image?'Awaiting image':k<names.length?(k+1)+' · '+names[k]:'Complete · drag to refine'
      if(k===names.length)try{RAZ.measure(view.points,i)}catch(e){msg.textContent=e.message}
      undo.disabled=!k
      refresh()
    }
    card.querySelector('input').onchange=async e=>{
      const file=e.target.files[0]
      if(!file)return
      try{
        const image=await createImageBitmap(file)
        view.image?.close()
        view.image=image
        view.points=[]
        paint()
      }catch{msg.textContent='Cannot read image'}
    }
    function point(e){
      const r=c.getBoundingClientRect()
      return [(e.clientX-r.left)*800/r.width,(e.clientY-r.top)*1000/r.height]
    }
    function inside([x,y]){
      return rect&&x>=rect[0]&&x<=rect[0]+rect[2]&&y>=rect[1]&&y<=rect[1]+rect[3]
    }
    c.onpointerdown=e=>{
      const p=point(e)
      if(!inside(p))return
      drag=view.points.findIndex(([x,y])=>Math.hypot(x-p[0],y-p[1])<14)
      if(drag<0&&view.points.length<names.length)drag=view.points.push(p)-1
      c.setPointerCapture(e.pointerId)
      paint()
    }
    c.onpointermove=e=>{
      const p=point(e)
      if(drag>=0&&inside(p)){view.points[drag]=p;paint()}
    }
    c.onlostpointercapture=c.onpointerup=c.onpointercancel=()=>drag=-1
    undo.onclick=()=>{view.points.pop();paint()}
    paint()
  })
}
$('#face').onchange=async e=>{
  const file=e.target.files[0]
  faceDoc=null
  refresh()
  try{
    const data=JSON.parse(await file.text())
    RAZ.apply(data,Object.fromEntries(RAZ.keys.map(k=>[k,0])))
    faceDoc=data
    $('#loaded').textContent=file.name
  }catch(err){$('#loaded').textContent='Invalid face export'}
  refresh()
}
function download(name,data){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('#ref').onclick=()=>show(0)
$('#base').onclick=()=>show(1)
$('#strength').oninput=refresh
$('#recipe').onclick=()=>download('Fit.raz.json',result)
$('#save').onclick=()=>download('RAZ.face.json',RAZ.apply(faceDoc,result.humanoitDelta))
show(0)
