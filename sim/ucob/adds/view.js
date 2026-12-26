const vortex=ids.map(()=>{
 const g=new THREE.Group();scene.add(g)
 for(let j=0;j<6;j++){
  const m=mesh(new THREE.TorusGeometry(5+j*2.2,1.2,6,25),j%2?0x55ffac:0xcaffdd,0,4+j*5,0,g,true)
  m.rotation.x=pi/2+.26;m.rotation.y=.14*j
 }
 return g
})

const embers=Array.from({length:5},(_,i)=>{
 const g=new THREE.Group();scene.add(g)
 for(let j=0;j<20;j++){
  const a=j*2.4,r=10+68*Math.sqrt(j/20)
  const m=mesh(new THREE.ConeGeometry(5,14,5),j%3?0xff6d18:0xffce61,r*Math.cos(a),0,r*Math.sin(a),g,true)
  m.material.transparent=true;m.material.depthWrite=false
 }
 return g
})
const darkOrbs=pads.map(()=>{
 const g=mesh(orb,0x170c27,0,0,0,scene,true);g.scale.setScalar(13)
 const glow=mesh(new THREE.TorusGeometry(1,.12,8,36),0xc67fff,0,0,0,g,true)
 return g
})
function renderPair(g,i){
 const {core,wings,head,tail,shadow}=g.userData,p=boss(i),phase=t*3.5+i
 const h=(i===1?72:i===0?27:18)+Math.sin(phase)*2
 const tank=i===0?(t>=61.3&&t<118.1?0:1):(t<11.4||t>=61.3&&t<118.1?1:0)
 const q=i===1?O:pos[tank]
 g.position.set(p[0],0,-p[1]);g.rotation.y=Math.PI-Math.atan2(q[0]-p[0],q[1]-p[1])
 core.position.y=h;core.rotation.x=.04*Math.sin(phase)
 wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*(.1+.22*Math.sin(phase)))
 tail.forEach((w,j)=>w.rotation.y=.18*Math.sin(phase*.67-j*.82))
 shadow.material.opacity=i===1?0:.37
 const fade=!overhead&&dist(p,pos[me])<76
 if(g.userData.fade!==fade){
  g.userData.fade=fade
  core.traverse(o=>{if(o.isMesh){o.material.transparent=fade;o.material.opacity=fade?.32:1;o.material.depthWrite=!fade;o.material.needsUpdate=true}})
 }
 return {p,h}
}
function drawTag(i,k,offset=0){
 const mine=i===me,whiteTag=k===8,green=k===7||k>0&&k<6
 const color=whiteTag?'#fff':green?'#55ffa2':k===6?'#ff464f':'#e595ff'
 const [x,y]=screen(pos[i],68)
 ctx.save();ctx.translate(x+offset,y-(overhead?40:10)+Math.sin(t*8)*2)
 ctx.scale(mine?1.08:.8,mine?1.08:.8)
 ctx.shadowBlur=9;ctx.shadowColor=color
 ring(ctx,0,0,13,'#0c1022',4,'#101627')
 ring(ctx,0,0,11,color,3)
 if(!whiteTag){
  ring(ctx,0,0,5,color,1,color)
  for(let z=0;z<4;z++){ctx.fillStyle=color;ctx.fillRect(-1.5,9,3,9);ctx.rotate(pi/2)}
 }
 if(!whiteTag){
  ctx.fillStyle=mine?gold:'#c7d9ec';ctx.font='bold 13px sans-serif';ctx.textAlign='center'
  ctx.shadowBlur=0;ctx.strokeStyle='#071224';ctx.lineWidth=4
  ctx.strokeText(names[i],0,-22);ctx.fillText(names[i],0,-22)
 }
 if(mine){
  ctx.fillStyle=gold;ctx.beginPath();ctx.moveTo(-6,20);ctx.lineTo(6,20);ctx.lineTo(0,27);ctx.closePath();ctx.fill()
 }
 ctx.restore()
}
function draw(){
 ctx.clearRect(0,0,W,H)
 pos.forEach((p,i)=>{
  let [x,y]=rot(i===me?body():p),g=actors[i],data=g.userData,prev=data.prev||[x,y],d=dist(prev,[x,y])
  if(d>.001){g.rotation.y=Math.atan2(prev[0]-x,y-prev[1]);data.step+=d*.15}
  data.limbs.forEach((l,j)=>l.rotation.x=d>.001?Math.sin(data.step)*.54*[1,-1,-1,1][j]:0)
  data.prev=[x,y];let f=Math.min(1,fall/1.15),air=i===me&&dist(flight)>0
  g.position.set(x,air?4*90*f*(1-f):0,-y)
  if(death&&i===me){g.rotation.z=Math.min(1,fall*3)*pi/2;g.position.y+=5*Math.min(1,fall*3)}
  g.visible=i===me||dist(pos[me],p)>7
 })

 const help=$('help').checked||auto

 trio.forEach(renderPair)
 const live=pools.filter(b=>t<b.at+11)
 embers.forEach((g,i)=>{
  const b=live[i];g.visible=!!b
  if(!b)return
  g.position.set(b.p[0],0,-b.p[1])
  g.children.forEach((m,j)=>{
   m.visible=Math.hypot(b.p[0]+m.position.x,b.p[1]-m.position.z)<298
   const f=.75+.44*Math.sin(t*8+j*5)+.22*Math.sin(t*13+j*2)
   m.scale.y=f;m.position.y=6*f;m.rotation.z=.18*Math.sin(t*9+j)
   m.material.opacity=t<b.at+1.3?.38:.81
  })
 })
 darkOrbs.forEach((g,i)=>{
  const b=balls.find(b=>b.i===5+i)
  g.visible=!!b
  if(b){g.position.set(b.p[0],15,-b.p[1]);g.rotation.y=t*4}
 })
 vortex.forEach((g,i)=>{
  g.visible=!!wind[i]&&t<wind[i].at+2.5
  if(g.visible){const [x,y]=wind[i].p;g.position.set(x,0,-y);g.rotation.y=t*9+i}
 })
 follow();overlay.rotation.y=-ang
 const head=actors[me].position.clone();head.y+=22;head.project(cam)
 for(let {sprite,pillar} of markerLabels){
  const point=sprite.position.clone().project(cam)
  const gap=Math.hypot((point.x-head.x)*W/2,(point.y-head.y)*H/2)
  const fade=!overhead&&point.z<head.z&&gap<Math.max(45,H*45/zoom)
  sprite.material.opacity=fade?.16:.9
  pillar.material.opacity=fade?.045:.12
 }
 view.classList.toggle('overhead',overhead)

 let c=ink;c.clearRect(0,0,1024,1024);c.save();c.translate(512,512);c.scale(1024/660,-1024/660)
 const area=({p,r,c:color,inner=0,angle},alpha=.35)=>{
  c.save();c.translate(...p);c.globalAlpha=alpha;c.beginPath()
  if(angle!==undefined){c.moveTo(0,0);c.arc(0,0,r*unit,pi/2-angle-pi/3,pi/2-angle+pi/3);c.closePath()}
  else{c.arc(0,0,r*unit,0,tau);if(inner){c.moveTo(inner*unit,0);c.arc(0,0,inner*unit,0,tau,true)}}
  c.fillStyle=color;c.fill('evenodd');c.globalAlpha=Math.min(1,alpha*2);c.strokeStyle=color;c.lineWidth=2;c.stroke();c.restore()
 }
 for(const p of pads){
  ring(c,...p,2*unit,'#9aeeff',2,'#399dee44')
  ring(c,...p,1.6*unit,'#b2ffff',1.4)
 }
 c.save();c.beginPath();c.arc(0,0,300,0,tau);c.clip()
 for(const {p,at} of pools)if(t<at+11){
  const r=6*unit,active=t>=at+1.3
  const g=c.createRadialGradient(...p,0,...p,r)
  g.addColorStop(0,'#fff0a0');g.addColorStop(.42,'#ff7b1f');g.addColorStop(1,'#ad1911')
  c.globalAlpha=active?.79:.48;ring(c,...p,r,'#ffab4a',2,g);c.globalAlpha=1
  for(let j=0;j<4;j++)ring(c,...p,5+((t-at)*48+j*20)%80,'#ffd17eaa',1.6)
 }
 for(const a of flashes)if(t<a.at+.68)area(a,.8*(1-(t-a.at)/.68))
 if(help){
  const next=events.find(e=>e.at>t&&e.at<=t+3.1)
  if(next?.type==='quote'){
   const k=next.k
   if(k<2)area({p:dragged,r:k?8.55:22,inner:k?0:6,c:'#ff7345'})
   else if(k===2)pos.forEach(p=>area({p,r:3,c:'#ff5353'},.18))
   else area({p:O,r:4,c:'#5cffdf'})
  }
  if(next?.type==='claw'&&!next.k){
   const b=pos[t>=63?0:1];area({p:A,r:12,c:'#ff935b',angle:Math.atan2(b[0],b[1]-114)})
  }
  if(next?.type==='wind')aimed.forEach(p=>area({p,r:1.25,c:'#61ffc1'}))
  balls.forEach(b=>ring(c,...b.p,8*unit,'#d096ff',1.5))
  const goal=path(me,t+1.5)
  c.beginPath();c.moveTo(...pos[me]);c.lineTo(...goal);c.setLineDash([6,4]);c.strokeStyle='#ffd975';c.lineWidth=2.5;c.stroke();c.setLineDash([])
  ring(c,...goal,12,gold,2,'#ffdf7577')
 }
 c.restore()
 ring(c,...body(),11,gold,2,'#ffcc5533')
 c.restore();marks.needsUpdate=true;gl.render(scene,cam)
 if(help){
  label(boss(0),'雙塔尼亞','#ffc079',0,14,88);label(boss(2),'奈爾','#fbb3ee',0,14,69)
  for(let j=0;j<4;j++)label(rot([0,318],j*pi/2),'NESW'[j],gold,0,13)
 }
 for(const i of [...ids.filter(j=>j!==me),me]){
  if(i===me&&death||i!==me&&(dist(pos[i],pos[me])<15||ids.some(j=>j<i&&dist(pos[i],pos[j])<12)))continue
  label(pos[i],(i===me?'◆ ':'')+names[i],i===me?gold:colors[i],-12,14,39)
 }

 const s=t-stepsAt(t)
 if(s>=17.4&&s<27)for(const i of [5,6,7])if(s<20.5||balls.some(b=>b.i===i))drawTag(i,0)
 mapHandle.hidden=!mapOn
 if(mapOn)drawMap()
}
const mapHandle=document.createElement('div'),mapKey='adds-map-layout-v1'
mapHandle.id='mapHandle'
mapHandle.tabIndex=0
mapHandle.title='拖曳移動小地圖，雙擊恢復自動靠邊'
mapHandle.setAttribute('aria-label','小地圖，方向鍵移動，Home 恢復自動靠邊')
view.append(mapHandle)
let mapPosition=null,mapDrag=null
try{
 const p=JSON.parse(localStorage.getItem(mapKey))
 if(p&&Number.isFinite(p.x)&&Number.isFinite(p.y))mapPosition={x:clamp(p.x),y:clamp(p.y)}
}catch{}
function mapLayout(){
 const r=Math.min(73,Math.max(39,W*.087),H*.13),margin=r+22
 const w=Math.max(1,W-2*margin),h=Math.max(1,H-2*margin-34)
 let x=margin+w*(mapPosition?.x??1)
 const y=margin+34+h*(mapPosition?.y??(1-(W<550?42:33)/h))
 const style=mapHandle.style
 style.width=style.height=2*(r+16)+'px'
 style.left=x+'px';style.top=y+'px'
 return {x,y,r,w,h,margin}
}
function moveMap(x,y){
 const {margin,w,h}=mapLayout()
 mapPosition={x:clamp((x-margin)/w),y:clamp((y-margin-34)/h)}
 revision++
}
function saveMap(){
 try{localStorage.setItem(mapKey,JSON.stringify(mapPosition))}catch{}
 revision++
}
mapHandle.onpointerdown=e=>{
 if(e.button!==0||mapDrag)return
 e.preventDefault()
 const {x,y}=mapLayout()
 mapDrag={id:e.pointerId,dx:e.clientX-x,dy:e.clientY-y}
 mapHandle.setPointerCapture(e.pointerId)
}
mapHandle.onpointermove=e=>{
 if(mapDrag?.id===e.pointerId)moveMap(e.clientX-mapDrag.dx,e.clientY-mapDrag.dy)
}
mapHandle.onlostpointercapture=()=>{mapDrag=null;saveMap()}
mapHandle.ondblclick=()=>{mapPosition=null;saveMap()}
mapHandle.onkeydown=e=>{
 if(e.key==='Home'){e.preventDefault();mapHandle.ondblclick();return}
 const step={ArrowUp:[0,-12],ArrowDown:[0,12],ArrowLeft:[-12,0],ArrowRight:[12,0]}[e.key]
 if(!step)return
 e.preventDefault()
 const {x,y}=mapLayout()
 moveMap(x+step[0],y+step[1]);saveMap()
}


practice.mapLayout=mapLayout

practice.drawMarkers=(c,k)=>{
 for(const b of balls)ring(c,b.p[0]*k,-b.p[1]*k,3,'#e590ff',1,'#231434')
 if($('help').checked||auto){
  const p=path(me,t+1.5);ring(c,p[0]*k,-p[1]*k,4,gold,2)
 }
}

function update(){
 updateSprint()
 const help=auto||$('help').checked,done=t>=practice.end
 const n=+(t>=63),s=t-63*n,cast=casts.find(([a,b])=>a<=t&&t<b)
 const next=events.find(e=>e.at>t)
 const w=windows.findIndex(([a,b])=>t>=a&&t<b)
 const mine=w>=0&&me<2&&(w>0||me===0)
 const key=$('swap').dataset.key||'Q'
 $('swap').disabled=!mine||!run||auto||!!swaps[w]
 $('swap').classList.toggle('active',mine&&!swaps[w])
 $('swap').textContent=mine?(swaps[w]?'挑釁完成':windows[w][2]+'　'+key):me<2?'挑釁／換坦　'+key:'換坦 · 坦克操作'
 $('warnings').textContent=help&&next&&!death?next.name+'　'+practiceRemaining(next.at-t):''
 $('speech').textContent=!death&&s>=27.4&&s<34.3?lines[quotes[n]]:''
 $('cast').hidden=!cast||!!death
 if(cast){
  $('spell').textContent=cast[2]+'　'+practiceRemaining(cast[1]-t)
  $('fill').style.width=100*clamp((t-cast[0])/(cast[1]-cast[0]))+'%'
 }
 $('death').hidden=!death
 $('who').textContent=(auto?'示範':'操作')+'　'+names[me]
 $('clock').textContent=practiceSeconds(t)
 const phase=n&&s<6?'雙王大傷':s<7?'雙王回場':s<17.5?'液體地獄':s<27.4?'魔力煉成與旋風':s<39?'奈爾台詞':s<43?'旋風':cast?.[2]||'雙王交接'
 const note=s<7?(n?'MT 接雙塔，ST 接奈爾，雙塔正面朝北。':'ST 單接雙王，雙塔正面朝北。MT 等第五爪。'):
 s<17.5?(me===3?'沿東南外圈往南走，保持最遠，放滿五灘後從西側繞回。':me===0&&!n?'第五爪後按 '+key+' 挑釁奈爾，站到北側偏左。':'讓 H2 保持最遠，別走進東南火圈。'):
 s<27.4?(me===7?'3 號左側帶風，再進拘束器接球。':me>=5?'站進 '+(me-4)+' 號接球後往外躲風。':me<2?'出球後拉王往北，旋風讀條後半繼續走。':'避開黑球爆點，旋風讀條後半保持移動。'):
 s<39?sequences[quotes[n]].map(j=>words[j]).join(' → ')+'\n'+(me<2||me===5||me===6?'月環進，鋼鐵出。':'第一招留在奈爾 22 米外。')+'散開以 4 為中心，分攤踩 4。':
 s<43?'分開帶風，保持移動。':n?'先換坦，再到 4 集合補血接百萬核爆。':'先在 4 集合接百萬核爆，再換坦。'
 $('cue').textContent=death?'死亡':done?'完成':(n?'第二輪':'第一輪')+(help?' · 提示':' · 實戰')
 $('title').textContent=death?'練習失敗':done?auto?'示範完成':'練習成功':help?phase:'雙體階段'
 $('hint').textContent=death?'按 R 保留台詞與點名重試。':done?'第二次百萬核爆結束，準備同時擊殺雙王。':help?note:['第五爪後挑釁奈爾，兩次死刑讀條中換坦。','開場單接雙王，兩次死刑讀條中換坦。','凶鳥衝站 4，留意兩次旋風。','東南往南帶五灘火，凶鳥衝站東南。','凶鳥衝站東側，避開右上球。','1 號先接球再躲風。','2 號先接球再躲風。','3 號先躲風再接球。'][me]
 $('track').value=t;$('timer').textContent=practiceSeconds(checkpoint)+' → '+practiceSeconds(practice.end)
 $('go').textContent=run?'暫停':death?'重新練習':done||ready?'開始練習':'繼續'
 $('demo').textContent=auto?'退出示範':'示範'
 Array.from($('roles').children).forEach((b,i)=>{b.className=i===me?'on':'';b.style.color=i===me?'':colors[i]})
}
