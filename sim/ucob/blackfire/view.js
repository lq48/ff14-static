function goal(i){
 if(t<7.3)return O
 const next=route[i].find(([at])=>at>t+.06)
 return next?next[1]:O
}
const beams=towers.map(()=>{
 const g=new THREE.Group();scene.add(g)
 for(const [r,h,a] of [[41,41,.1],[9,85,.26],[3,106,.9]]){
  const m=mesh(new THREE.CylinderGeometry(r*.83,r,h,36,1,true),0xffdd97,0,h/2,0,g,true)
  Object.assign(m.material,{transparent:true,opacity:a,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide})
 }
 return g
})
const halos=ids.map(()=>{const m=mesh(new THREE.TorusGeometry(18,1.9,8,48),0xffffff,0,0,0,scene,true);m.rotation.x=pi/2;return m})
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
  const launch=clamp((t-5)/1.1),drop=1-clamp((t-7.3)/.52)
  const dive=clamp((t-12.06)/.78)
  const p=t<7.3||t>=22.6?O:king?mix(sw,[360,360],dive):nael?north:east
  const [x,y]=rot(p)
  const up=t<7.3?launch**2:t>=22.6?(1-clamp((t-22.6)/.6))**2:drop**2+(!king?clamp((t-13.1)/.78)**2:0)
  const h=(king?42:29)+Math.sin(phase)*2+up*310
  g.visible=king?(t<6.1||t>=7.3&&t<12.84||t>=22.6):t>=7.3&&t<13.88
  g.position.set(x,0,-y);g.rotation.y=king&&t>=7.3&&t<13?ang+pi*.75:Math.atan2(-x,y)
  core.position.y=h;core.rotation.x=Math.sin(phase)*.04+(king?.35*Math.sin(dive*pi):0)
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
 beams.forEach((g,i)=>{
  g.visible=t>=14.4&&t<22.3
  const [x,y]=rot(towers[i]);g.position.set(x,0,-y)
  g.scale.y=1+.12*Math.sin(t*6+i)
 })
 halos.forEach((g,i)=>{
  g.visible=t>=15.3&&t<20.4&&white.includes(i)
  const [x,y]=rot(pos[i]);g.position.set(x,24+6*Math.sin(t*6),-y)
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



 if(t>=14.4&&t<22.3)towers.forEach((p,i)=>{
  const col=pos.some(q=>inside(q,p,3))?'#69ffcf':'#ffbd68'
  zone(p,3*unit,col,'39',3);ring(c,...p,3*unit-6,col,1)
  for(let j=0;j<8;j++){
   const a=t*.7+j*pi/4
   line([p[0]+31*Math.cos(a),p[1]+31*Math.sin(a)],[p[0]+39*Math.cos(a),p[1]+39*Math.sin(a)],col,3)
  }
  if(help&&slot(me)===i)ring(c,...p,47,gold,3)
 })
 for(const f of fields){
  if(t<f.at||t>=f.end)continue
  const p=f.p,r=f.r*unit,age=t-f.at
  const bg=c.createRadialGradient(...p,1,...p,r)
  const colors=f.star?['#06030c','#180d2b','#572687','#cd81ff']:['#70230b','#ac3812','#ed6419','#ffcd55']
  colors.forEach((s,i)=>bg.addColorStop([0,.58,.94,1][i],s+'ef'))
  ring(c,...p,r,colors[3],2,bg)
  for(let j=0;j<28;j++){
   const a=j*2.4+age*(f.star?1:-.4),d=r*(.1+.8*(j%9)/9)
   c.beginPath();c.arc(...p,d,a,a+.2+.21*Math.sin(j+age*5));c.lineWidth=1+j%4;c.strokeStyle=colors[3]+'88';c.stroke()
  }
 }
 if(help&&t>=8.5&&t<12.4||t>=12.4&&t<12.8)line(sw,[240,240],t>=12.4?'#ff543790':'#ff554336',12*unit)
 if(help&&t>=8.5&&t<11.4)zone(pos[beam],4*unit,'#ffe89c','20')
 if(help&&t>=15.3&&t<20.4)zone([0,-124],5*unit,'#fffbdd','35')
 if(t>=15.3&&t<20.4)for(const i of white)ring(c,...pos[i],23,'#ffffff',3)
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
 for(const i of [...ids.filter(j=>j!==me),me]){
  if(i===me&&death||i!==me&&(dist(pos[i],pos[me])<15||ids.some(j=>j<i&&dist(pos[i],pos[j])<12)))continue
  label(pos[i],(i===me?'◆ ':'')+names[i],i===me?gold:colors[i],-12,14,39)
 }
 if(t>=8.25&&t<8.85)label(O,'◎','#ff4135',0,38,61)
 if(t>=15.3&&t<20.4){
  for(const i of white)label(pos[i],'○','#fff',0,23,56)
  ctx.save();ctx.textAlign='center';ctx.font='bold 16px system-ui'
  ctx.fillStyle='#091426dc';ctx.fillRect(W/2-122,69,244,34)
  ctx.fillStyle='#fff';ctx.fillText('○  '+white.map(i=>names[i]).join('   ·   '),W/2,91);ctx.restore()
 }
 mapHandle.hidden=!mapOn
 if(mapOn)drawMap()
}
function update(){
 updateSprint()
 const help=auto||$('help').checked,done=t>=practice.end
 const s=slot(me),own=s<0?'白環分攤':slotNames[s]+'塔'
 const list=[
 [7.3,'黑炎的三重奏','全員到場中 4 號疊好。'],
 [8.5,'找奈爾','轉鏡頭找奈爾。第一灘火出現後再起跑。'],
 [11.4,'直跑分攤','朝奈爾直跑，跟隊伍一起吃熱離子光束。'],
 [12.4,'跑到底再轉','面向奈爾，'+(left(me)?'三補往左。':'坦和 DD 往右，留意俯衝。')],
 [15.3,'沿火線兩側回跑','與火線保持距離，準備看白環。'],
 [18.5,own,s<0?'繞過場中第一灘火，往火線後方集合。':'先在塔外等第一顆超新星。'],
 [20.4,own,s<0?'四人疊好，等分攤傷害再退。':'進入'+own+'，等塔消失。'],
 [22.3,own,s<0?'背離場中撤退，避開超新星。':'繼續留在塔內。'],
 [29,'回場中','繞開紫黑圈，回場中集合。'],
 [30,'十億火光','結束。']]
 const [until,title,note]=list.find(x=>x[0]>t),next=events.find(x=>x[0]>t)
 $('warnings').textContent=help&&next&&!death?next[1]+'　'+practiceRemaining(next[0]-t):''
 const cast=t<4?[4,4,'黑炎的三重奏']:t>=23&&t<29?[29,6,'十億火光']:null
 $('cast').hidden=!cast||!!death
 if(cast){
  $('spell').textContent=cast[2]+'　'+practiceRemaining(cast[0]-t)
  $('fill').style.width=100*clamp(1-(cast[0]-t)/cast[1])+'%'
 }
 $('death').hidden=!death
 $('who').textContent=(auto?'示範':'操作')+'　'+names[me]
 $('clock').textContent=fmt(t)
 $('cue').textContent=death?'死亡':done?'完成':help?'本段剩 '+practiceRemaining(until-t):'實戰模式'
 $('title').textContent=death?'練習失敗':done?auto?'示範完成':'練習成功':help?title:'黑炎的三重奏'
 $('hint').textContent=death?'按 R 保留點名重試。':done?'十億火光結束。':help?note:ready&&t<7.3?'先在場中集合，找奈爾。可指定白環和踩塔人選。':'觀察三王、地面與白環。'
 $('track').value=t;$('timer').textContent=fmt(checkpoint)+' → '+fmt(practice.end)
 $('go').textContent=run?'暫停':death?'重新練習':done||ready?'開始練習':'繼續'
 $('demo').textContent=auto?'退出示範':'示範'
 Array.from($('roles').children).forEach((b,i)=>{b.className=i===me?'on':'';b.style.color=i===me?'':colors[i]})
}
const mapHandle=document.createElement('div'),mapKey='blackfire-map-layout-v1'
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
 if(t>=14.4&&t<22.3)for(const p of towers)ring(c,...rot(p).map((n,i)=>n*k*(i?-1:1)),3*unit*k,'#ffdc92',1.2,'#ffbd5333')
 if($('help').checked)ring(c,...rot(goal(me)).map((n,i)=>n*k*(i?-1:1)),4,gold,2)
}
