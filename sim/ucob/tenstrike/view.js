const spheres=pads.map(()=>{
 const g=new THREE.Group();scene.add(g)
 mesh(new THREE.SphereGeometry(15,24,18),0x140a23,0,0,0,g)
 for(let i=0;i<3;i++){
  const halo=mesh(new THREE.TorusGeometry(16+i*1.8,.85,6,40),i===1?0xf6cdff:0xb76bff,0,0,0,g,true)
  halo.rotation.x=i*pi/3
 }
 return g
})
function wedge(c,p,fill){
 const a=Math.atan2(p[1],p[0])
 c.beginPath();c.moveTo(0,0);c.arc(0,0,302,a-pi/4,a+pi/4);c.closePath()
 c.fillStyle=fill;c.fill();c.strokeStyle='#ffb648';c.lineWidth=1.8;c.stroke()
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
 const bosses=trio.map((g,i)=>{
  const {core,wings,head,tail,shadow}=g.userData
  const king=i===1,nael=i===2,phase=t*4.2+i
  const p=O,up=t<8?clamp((t-4)/1.2)**2:(1-clamp((t-24.6)/.8))**2
  const h=42+Math.sin(phase)*2+up*310
  g.visible=king&&(t<5.2||t>=24.6)
  g.position.set(0,0,0);g.rotation.y=pi
  core.position.y=h;core.rotation.x=Math.sin(phase)*.04
  head.rotation.x=-core.rotation.x*.7
  wings.forEach((w,j)=>{w.rotation.z=(j?1:-1)*(.1+.26*Math.sin(phase)+up*.6)})
  tail.forEach((w,j)=>w.rotation.y=.17*Math.sin(phase*.67-j*.82))
  shadow.material.opacity=.39*clamp(1-(h-35)/115)
  const fade=!overhead&&dist(p,pos[me])<67
  if(g.userData.fade!==fade){
   g.userData.fade=fade
   core.traverse(o=>{if(o.isMesh){o.material.transparent=fade;o.material.opacity=fade?.36:1;o.material.depthWrite=!fade;o.material.needsUpdate=true}})
  }
  return {p,h}
 })
 spheres.forEach((g,k)=>{
  g.visible=t>=11.4&&t<14.3||t>=15.5&&t<18.3
  if(g.visible){const [x,y]=ballPoint(k);g.position.set(x,18,-y);g.rotation.set(t*2,t*3,k)}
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
 function zone(p,r,col,alpha='40',w=2){ring(c,...p,r,col,w,col+alpha)}
 function line(a,b,col,w=3){c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
 c.save();c.beginPath();c.arc(0,0,300,0,tau);c.clip()
 pads.forEach((p,k)=>{
  zone(p,unit*2,'#66deff','59',3);ring(c,...p,unit*2-6,'#cbf7ff',1.4)
  if(help&&t>=8.3&&t<18.3){
   c.setLineDash([6,5]);line(O,pos[first[k]],'#d5a5ff',2);c.setLineDash([])
   if(t>12.3&&t<14.3||t>16.4)ring(c,...p,unit*8,'#deaeff',1.6)
  }
 })
 if(auto&&overhead&&t>=8.3&&t<18.3){
  // Same waypoints as the route viewer. Only show the current leg.
  for(const i of ids){
   const a=route[i][t<14.3?1:3][1],b=goal(i),p=pos[i]
   const col=first.includes(i)?'#e0a0ff':second.includes(i)?'#64e0ff':'#ffd38c'
   if(dist(a,b)<1)continue
   line(a,p,col+'a8',2.5)
   if(dist(p,b)>18){
    c.setLineDash([7,5]);line(p,b,col,2.5);c.setLineDash([])
    c.save();c.translate(...b);c.rotate(Math.atan2(b[1]-p[1],b[0]-p[0]))
    line([-10,-5],O,col,3);line([-10,5],O,col,3);c.restore()
   }
  }
 }
 if(help&&t>=11.4&&t<19.3)for(const p of pos)ring(c,...p,4*unit,'#ff8768a8',1.2)
 for(const f of mud){
  const active=t>=f.active
  if(active||help){zone(f.p,unit*4,active?'#c49374':'#ffc159',active?'cc':'44');if(active)zone(f.p,unit*3.7,'#4c2827','e1')}
 }
 if(help&&t>=20.2&&t<30.5)for(const i of (t<25.5?wave.slice(0,4):wave.slice(4)))wedge(c,pos[i],'#ffa4262e')
 for(const f of cones)if(t-f.at<.48)wedge(c,f.p,'#ff9c41a0')
 if(help){
  const target=goal(me)
  if(dist(target,pos[me])>12){c.setLineDash([7,5]);line(pos[me],target,gold);c.setLineDash([]);zone(target,12,gold,'80')}
 }
 bursts=bursts.filter(f=>t-f.at<.56)
 for(const f of bursts){c.globalAlpha=1-clamp((t-f.at)/.56);zone(f.p,f.r*unit,f.col,'aa');c.globalAlpha=1}
 c.restore();zone(body(),12,gold,'22');c.restore()
 marks.needsUpdate=true;gl.render(scene,cam)
 if(help){
  for(let i=0;i<8;i++)label(rot([0,317],i*pi/4-ang),['N','NE','E','SE','S','SW','W','NW'][i]+' '+i*45+'°',gold,0,12)
  bosses.forEach(({p,h},i)=>{if(trio[i].visible)label(p,['雙塔','巴哈','奈爾'][i],gold,0,15,h+55)})
 }
 const tags=t>=8.3&&t<11.4||t>=12.4&&t<15.5?first:t>=20.2&&t<25.5?wave.slice(0,4):t>=25.5&&t<30.5?wave.slice(4):[]
 for(const i of [...ids.filter(j=>j!==me),me]){
  if(i===me&&death||i!==me&&(dist(pos[i],pos[me])<15||ids.some(j=>j<i&&dist(pos[i],pos[j])<12)))continue
  label(pos[i],(i===me?'◆ ':'')+names[i],i===me?gold:colors[i],overhead&&tags.includes(i)?29:-12,14,39)
 }
 for(const i of tags){
  const purple=t<19
  const [x,y]=screen(pos[i],70)
  ctx.save();ctx.translate(x,y+3*Math.sin(t*6));ctx.shadowColor=purple?'#c948ff':'#ffb11a';ctx.shadowBlur=10
  ctx.beginPath();ctx.moveTo(0,12);ctx.lineTo(-13,-5)
  if(purple)ctx.lineTo(0,-22)
  ctx.lineTo(13,-5);ctx.closePath()
  ctx.fillStyle=purple?'#a228eb':'#ffb316';ctx.fill()
  ctx.strokeStyle=purple?'#f5cdff':'#fff3ae';ctx.lineWidth=2.4;ctx.stroke()
  ctx.fillStyle=purple?'#451268':'#85380a'
  ctx.beginPath();ctx.arc(0,purple?-5:0,3.6,0,tau);ctx.fill();ctx.restore()
 }
 mapHandle.hidden=!mapOn
 if(mapOn)drawMap()
}
function update(){
 updateSprint()
 const help=auto||$('help').checked,done=t>=practice.end
 const k=first.indexOf(me),j=second.indexOf(me),n=wave.indexOf(me)
 const spot=route[me][2][1],edge=spot[0]<0?'左':'右'
 const standby=j>=0?edge+(j===2?'下':'上')+'方等待，第一球炸完再進 '+(j+1)+' 號圈。':edge+'側'+(spot[1]>0?'靠東西軸':'偏南')+'分散，不接球。'
 const side=['左','左上','右上','右','左','左下','右下','右'][n]
 const list=[
 [8.3,'面向 A 排 V 字','左側 H1、MT、ST、H2，右側 D1、D2、D3、H3。'],
 [14.3,'第一輪黑球',k>=0?'你中紫標，進 '+(k+1)+' 號拘束器。等爆炸後直退。':standby+' 離接球者超過 8 米。'],
 [18.3,'第二輪黑球',k>=0?'沿原方向退到場邊，不要橫移。':j>=0?'斜進 '+(j+1)+' 號拘束器，留到黑球爆炸。':'留在外側，不要碰到球路。'],
 [19.3,'最後一次隕石流','等第八次炸完再往內靠。'],
 [20.2,'集合吃補','向場中靠攏，等黃標。'],
 [25.5,'第一輪大地搖動',n<4?'往'+side+'展開，扇形打完回 A。':'先站 3 號的'+['左上','左下','右下','右上'][n-4]+'角。'],
 [30.5,'第二輪大地搖動',n<4?'回 A 集合，避開汙泥。':'往'+side+'拉開，避開上一輪汙泥。'],
 [39.3,'十億火光','移回 4 號集合，準備團減。']]
 const [until,title,note]=list.find(x=>x[0]>t),next=events.find(x=>x[0]>t)
 $('warnings').textContent=help&&next&&!death?next[1]+'　'+practiceRemaining(next[0]-t):''
 const cast=t<4?[4,4,'連擊的三重奏']:t>=32.6&&t<38.6?[38.6,6,'十億火光']:null
 $('cast').hidden=!cast||!!death
 if(cast){
  $('spell').textContent=cast[2]+'　'+practiceRemaining(cast[0]-t)
  $('fill').style.width=100*clamp(1-(cast[0]-t)/cast[1])+'%'
 }
 $('death').hidden=!death
 $('who').textContent=(auto?'示範':'操作')+'　'+names[me]
 $('clock').textContent=fmt(t)
 $('cue').textContent=death?'死亡':done?'完成':help?'本段剩 '+practiceRemaining(until-t):'實戰模式'
 $('title').textContent=death?'練習失敗':done?auto?'示範完成':'練習成功':help?title:'連擊的三重奏'
 const calls=t<8.3?'面向 A 排 V 字。左 H1、MT、ST、H2，右 D1、D2、D3、H3。':t<19.3?'補球報位　'+second.map((i,k)=>(k+1)+' '+names[i]).join('　'):t<20.2?'集合吃補':t<30.5?'北組（左至右） '+wave.slice(0,4).map(i=>names[i]).join(' / ')+'\n南組（左至右） '+wave.slice(4).map(i=>names[i]).join(' / '):'集合，準備團減。'
 $('hint').style.whiteSpace='pre-line'
 $('hint').textContent=death?'按 R 保留點名重試。':done?'十億火光結束。':help?note:calls
 $('track').value=t;$('timer').textContent=fmt(checkpoint)+' → '+fmt(practice.end)
 $('go').textContent=run?'暫停':death?'重新練習':done||ready?'開始練習':'繼續'
 $('demo').textContent=auto?'退出示範':'示範'
 Array.from($('roles').children).forEach((b,i)=>{b.className=i===me?'on':'';b.style.color=i===me?'':colors[i]})
}
const mapHandle=document.createElement('div'),mapKey='tenstrike-map-layout-v1'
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
 const y=margin+34+h*(mapPosition?.y??(W<550?1-42/h:overhead&&W>=887?Math.min(1,72/h):12/h))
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
 for(const [x,y] of pads)ring(c,x*k,-y*k,unit*2*k,'#73e5ff',1.2,'#64dfff40')
 for(const f of mud)if(t>=f.active)ring(c,f.p[0]*k,-f.p[1]*k,unit*4*k,'#b47353',1,'#80432a99')
 if($('help').checked)ring(c,...rot(goal(me)).map((n,i)=>n*k*(i?-1:1)),4,gold,2)
}
