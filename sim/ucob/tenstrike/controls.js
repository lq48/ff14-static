function btn(id,n,fn){let b=document.createElement('button');b.textContent=n;b.onclick=fn;$(id).append(b)}
names.forEach((n,i)=>btn('roles',n,()=>{me=i;selectRole(i);randomize()}))
steps.forEach(([s,n])=>btn('steps',n,()=>{
 reset(s,false)
 recenter()
}))
$('bait').onclick=()=>{reset(8.3,false);recenter()}
$('mode').onclick=()=>setMode(!overhead)
$('center').onclick=recenter
$('mapToggle').onclick=()=>{mapOn=!mapOn;$('mapToggle').setAttribute('aria-pressed',String(mapOn));revision++}
$('retry').onclick=()=>reset(checkpoint)
$('speed').onchange=()=>$('speed').blur()
$('reset').onclick=randomize;$('track').oninput=e=>reset(+e.target.value,false)
$('go').onclick=()=>{if(death){reset(checkpoint);return}if(t>=practice.end)reset(checkpoint);ready=false;run=!run;if(run)unlockSound();else stopEffects();update()}
$('demo').onclick=()=>{let start=!auto;reset(checkpoint);auto=run=start;ready=!start;if(run)unlockSound();update()}
onkeydown=e=>{if(handleSprintKey(e)||e.altKey||e.ctrlKey||e.metaKey)return;let key=e.key.toLowerCase();if(!death&&['a','s','d','w'].includes(key)){keys.add(key)}if(key===' '&&e.target.tagName!=='SELECT'){e.preventDefault();if(!death&&!e.repeat)$('go').click()}if(key==='r')reset(checkpoint);if(key==='f')recenter()}
onkeyup=e=>keys.delete(e.key.toLowerCase());onblur=()=>{keys.clear();run=false;stopEffects()}

hud.oncontextmenu=e=>e.preventDefault()
hud.onpointerdown=e=>{if(overhead||drag||e.button>2)return;hud.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.pointerId]}
hud.onpointermove=e=>{
 if(!drag||drag[2]!==e.pointerId)return
 // Positive yaw looks right. Pitch measures the downward angle from the horizon.
 const dx=e.clientX-drag[0],dy=e.clientY-drag[1]
 yaw+=dx*.006
 pitch=THREE.MathUtils.clamp(pitch+dy*.005,-Math.asin(15/zoom),65*pi/180)
 drag=[e.clientX,e.clientY,e.pointerId]
}
hud.onlostpointercapture=()=>drag=null
hud.addEventListener('wheel',e=>{
 if(e.ctrlKey||overhead)return;e.preventDefault()
 wanted=THREE.MathUtils.clamp(wanted*Math.exp(e.deltaY*(e.deltaMode?.04:.0016)),70,cameraLimit)
},{passive:false})
let last=performance.now(),stamp=''
function loop(now){
 let elapsed=Math.min(.2,(now-last)/1000),dt=elapsed*+$('speed').value;last=now
 zoom=THREE.MathUtils.lerp(zoom,wanted,1-Math.exp(-17*elapsed))
 if(Math.abs(zoom-wanted)<.05)zoom=wanted
 pitch=Math.max(pitch,-Math.asin(15/zoom))
 if(run)while(dt>0&&run){let step=Math.min(dt,.012);tick(step);dt-=step}
 else if(ready&&(keys.size||sprintCD)){pos[me]=walk(pos[me],elapsed);stepSprint(elapsed)}
 if(death)fall=Math.min(1.15,fall+elapsed)
 let id=[revision,sprintLeft,Math.ceil(sprintCD*10),fall,t,me,ang,W,H,yaw,pitch,zoom,overhead,pos[me],keys.size,run,auto,$('help').checked,links].join()
 if(stamp!==id){update();draw();stamp=id}
 requestAnimationFrame(loop)
}
function installRoutePreview(){
 const dialog=document.createElement('dialog')
 dialog.id='tsRoutes'
 dialog.setAttribute('aria-labelledby','tsRouteTitle')
 document.body.append(dialog)
 const open=document.createElement('button')
 open.id='tsOpen';open.textContent='八人路線 · 指定紫標'
 $('choices').before(open)
 function launch(plan,focus,demo){
  if(focus>=0){me=focus;selectRole(me)}
  $('pattern').value=String(plan.v+1)
  $('job').value=''
  dialog.close()
  loadPlan(plan)
  reset(8.3,false);recenter()
  if(demo){setMode(true);$('demo').click()}
  else $('help').checked=true
  revision++;update()
 }
 const preview=mountTenstrikeRoutes(dialog,{launch})
 open.onclick=()=>{
  run=false;keys.clear();stopEffects();update()
  dialog.showModal()
  preview.show(currentPlan)
 }
 const requested=tenstrikeModel.fromNames(query.get('purple'))
 if(requested)launch(requested,-1,query.get('start')==='demo'&&!query.has('routes'))
 else randomize()
 if(query.get('routes')==='1')open.click()
}
function startPractice(){
 installRoutePreview()
 zoom=wanted
 new ResizeObserver(()=>{resize();revision++;draw()}).observe(view);resize()
 requestAnimationFrame(loop)
}
