function goal(i){
 if(t<7.3)return O
 if(t<13)return spread[i]
 if(t<15.5)return path(i,15.5)
 if(t<20.1)return path(i,20.1)
 if(t<22.5)return towers[i]
 const next=route[i].find(([at])=>at>t+.06)
 return next?next[1]:O
}
const beams=ids.map(()=>{
 const g=new THREE.Group();scene.add(g)
 for(const [r,h,a] of [[41,41,.1],[9,85,.26],[3,106,.9]]){
  const m=mesh(new THREE.CylinderGeometry(r*.83,r,h,36,1,true),0xffdd97,0,h/2,0,g,true)
  Object.assign(m.material,{transparent:true,opacity:a,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide})
 }
 return g
})

const spire=new THREE.Group();scene.add(spire)
const shaft=mesh(new THREE.BoxGeometry(128,224,128),0x241d36,0,112,0,spire)
shaft.material.transparent=true;shaft.material.opacity=.56;shaft.material.depthWrite=false
for(let y of [5,28,170,211]){
 const band=mesh(new THREE.BoxGeometry(138,5,138),0x73d8ff,0,y,0,spire,true)
 band.material.transparent=true;band.material.opacity=.58
}
for(const x of [-65,65])for(const z of [-65,65])mesh(new THREE.BoxGeometry(6,224,6),0x629de0,x,112,z,spire,true)
const vortex=ids.slice(0,4).map(()=>{
 const g=new THREE.Group();scene.add(g)
 for(let j=0;j<6;j++){
  const m=mesh(new THREE.TorusGeometry(5+j*2.2,1.2,6,25),j%2?0x55ffac:0xcaffdd,0,4+j*5,0,g,true)
  m.rotation.x=pi/2+.26;m.rotation.y=.14*j
 }
 return g
})
function fan(c,a,fill,edge){
 for(const sign of [0,180]){
  const start=(90-sign-a-11.25)*degree
  c.beginPath();c.moveTo(0,0);c.arc(0,0,301,start,start+pi/8);c.closePath()
  c.fillStyle=fill;c.fill();c.lineWidth=2;c.strokeStyle=edge;c.stroke()
 }
}
const hideParty=$('hideParty')
hideParty.onchange=()=>{practice.hideTeammates=hideParty.checked;revision++;hideParty.blur()}
function draw(){
 const hidden=practice.hideTeammates
 ctx.clearRect(0,0,W,H)
 pos.forEach((p,i)=>{
  let [x,y]=rot(i===me?body():p),g=actors[i],data=g.userData,prev=data.prev||[x,y],d=dist(prev,[x,y])
  if(d>.001){g.rotation.y=Math.atan2(prev[0]-x,y-prev[1]);data.step+=d*.15}
  data.limbs.forEach((l,j)=>l.rotation.x=d>.001?Math.sin(data.step)*.54*[1,-1,-1,1][j]:0)
  data.prev=[x,y];let f=Math.min(1,fall/1.15),air=i===me&&dist(flight)>0
  g.position.set(x,air?4*90*f*(1-f):t>20.1&&t<20.65?28*Math.sin(pi*(t-20.1)/.55):0,-y)
  if(death&&i===me){g.rotation.z=Math.min(1,fall*3)*pi/2;g.position.y+=5*Math.min(1,fall*3)}
  g.visible=i===me||(!hidden&&dist(pos[me],p)>7)
 })

 const help=$('help').checked||auto
 const bosses=trio.map((g,i)=>{
  const {core,wings,head,tail,shadow}=g.userData
  const king=i===1,nael=i===2,phase=t*4.2+i
  const launch=clamp((t-5)/1.1),drop=1-clamp((t-7.3)/.52)
  const dive=clamp((t-12.12)/.75)
  const p=t<7.3||t>=33.5?O:polar(angles[i],nael?292:296-dive*720)
  const [x,y]=rot(p)
  const up=t<7.3?launch**2:t>=33.5?(1-clamp((t-33.5)/.6))**2:drop**2+(nael?clamp((t-29)/.95)**2:0)
  const h=(king?42:29)+Math.sin(phase)*2+up*310+(nael?Math.sin(clamp((t-12.3)/1.45)*pi)*65:0)
  g.visible=t<7.3?king&&t<6.1:t>=33.5?king:nael?t<30:t<12.87
  g.position.set(x,0,-y);g.rotation.y=t<7.3||t>=33.5?pi:ang+angles[i]*degree
  core.position.y=h;core.rotation.x=Math.sin(phase)*.04+(nael?0:.32*Math.sin(dive*pi))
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
  g.visible=t>=14.5&&t<22.5
  const [x,y]=rot(towers[i]);g.position.set(x,0,-y)
  g.scale.y=1+.12*Math.sin(t*6+i)
 })

 spire.visible=t>=19.4&&t<31.2
 spire.position.y=360*(1-clamp((t-19.4)/.7)**2)+320*clamp((t-30.8)/.4)**2
 spire.rotation.y=ang;shaft.material.opacity=overhead?.18:.48
 vortex.forEach((g,i)=>{
  g.visible=t>=13.8&&t<19.6
  if(g.visible){const [x,y]=rot(whirls[i]);g.position.set(x,0,-y);g.rotation.y=t*9+i}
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



 if(t>=14.5&&t<22.5)towers.forEach((p,i)=>{
  const col=pos.some((q,j)=>(!hidden||j===me)&&inside(q,p,3))?'#69ffcf':'#ffbd68'
  zone(p,3*unit,col,'39',3);ring(c,...p,3*unit-6,col,1)
  for(let j=0;j<8;j++){
   const a=t*.7+j*pi/4
   line([p[0]+31*Math.cos(a),p[1]+31*Math.sin(a)],[p[0]+39*Math.cos(a),p[1]+39*Math.sin(a)],col,3)
  }
  if(help&&me===i)ring(c,...p,47,gold,3)
 })

 if(t>=8.5&&t<12.5&&help||t>=12.5&&t<12.92){
  for(const i of [0,1])line(polar(angles[i],310),polar(angles[i],-310),i?'#ff554455':'#64ffd055',unit*(i?12:8))
 }
 if(t>=13.8&&t<19.6)for(const p of whirls)zone(p,1.25*unit,'#59ffb2','55')
 if(t>=15.5&&t<18.5)for(const p of pools){
  zone(p,6*unit,'#ff903c','6a',3)
  ring(c,...p,6*unit*clamp((t-15.5)/3),'#ffdc88',2)
 }
 if(t>=20.1&&t<31.2){
  c.fillStyle='#245dda9f';c.fillRect(-5*unit,-5*unit,10*unit,10*unit)
  c.strokeStyle='#87f6ff';c.lineWidth=4;c.strokeRect(-5*unit,-5*unit,10*unit,10*unit)
 }
 if(help&&t>=14.5&&t<20.1){
  const q=pos[me],end=atRadius(q,dist(q)+unit*11)
  ring(c,0,0,9*unit,'#88f7ffaf',1.5)
  c.setLineDash([6,4]);line(O,towers[me],'#a4ffff',2);c.setLineDash([])
  line(q,end,dist(end)>=300?'#ff4e52':'#67e7ff',3)
  ring(c,...end,11,'#ffffff',2)
 }
 fanTimes.forEach((at,j)=>{
  const a=fanDir(j)
  if(t>=at-3&&t<at)fan(c,a,at-t<.65?'#ffc121ab':'#ffcc3f44','#ffe06c')
  if(t>=at&&t<at+.35)fan(c,a,'#ff6325cf','#fff8b3')
 })
 for(const f of fields){
  if(t<f.at)continue
  if(t<f.active){
   zone(f.p,16,'#cd7bff','b5')
   ring(c,...f.p,unit*5*(t-f.at)/(f.active-f.at),'#b672fa',2)
   if(help)ring(c,...f.p,unit*5,'#ebbeff',2)
   continue
  }
  const p=f.p,r=5*unit,age=t-f.at
  const bg=c.createRadialGradient(...p,1,...p,r)
  const colors=['#06030c','#180d2b','#572687','#cd81ff']
  colors.forEach((s,i)=>bg.addColorStop([0,.58,.94,1][i],s+'ef'))
  ring(c,...p,r,colors[3],2,bg)
  for(let j=0;j<28;j++){
   const a=j*2.4+age,d=r*(.1+.8*(j%9)/9)
   c.beginPath();c.arc(...p,d,a,a+.2+.21*Math.sin(j+age*5));c.lineWidth=1+j%4;c.strokeStyle=colors[3]+'88';c.stroke()
  }
 }

 if(t>=29.8&&t<35&&(!hidden||ball===me))ring(c,...pos[ball],help?unit*4:18,'#ff6546',3)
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
  if(i===me&&death||i!==me&&(hidden||dist(pos[i],pos[me])<15||ids.some(j=>j<i&&dist(pos[i],pos[j])<12)))continue
  label(pos[i],(i===me?'◆ ':'')+names[i],i===me?gold:colors[i],-12,14,39)
 }

 if(t>=8.5&&t<9.25){label(O,'◎','#ff5249',-9,33,55);label(O,'◇','#61ffae',-9,20,55)}
 if(t>=29.8&&t<35&&(!hidden||ball===me))label(pos[ball],'▼','#ff715a',0,24,61)
 if(help)for(const f of fields)if(t<f.active){
  const tag=overhead?atRadius(f.p,Math.max(70,dist(f.p)-48)):f.p
  label(tag,(hidden&&f.target!==me?'':names[f.target]+' · ')+practiceRemaining(f.active-t),'#f7d2ff',overhead?0:-24,15,52)
 }
 if(help&&t>=14.5&&t<22.5)label(towers[me],names[me]+' 塔',gold,0,16,60)
 mapHandle.hidden=!mapOn
 if(mapOn)drawMap()
}
function update(){
 updateSprint()
 const help=auto||$('help').checked,done=t>=practice.end
 const side=['中間王的西側偏北','中間王的西側偏南','奈爾右側','奈爾左側','中間王的東側偏北','中間王的東側偏南','奈爾對面，靠 H1 這一側','奈爾對面，靠 H2 這一側'][me]
 const target='奈爾腳下'+under+'，你負責'+order[me]+'座。'
 const list=[
 [7.3,'場中集合','先在 4 號疊好，準備轉鏡頭找三王。'],
 [8.5,'找三王','奈爾在'+nael+'。等紅綠頭標出現再散。'],
 [13,'貼邊躲俯衝','三王中間當北，去'+side+'。等旋風鎖定。'],
 [14.5,'往內一步','離開剛才的落點，在外圍等大圈。'],
 [15.5,'從奈爾數塔',target+'大圈出來再回內側。'],
 [18.5,'躲大圈',target+'先離開橘圈。'],
 [20.1,'擊退對準塔','站到場中與塔之間，離中心約 9 米。目前約 '+practiceHalf(dist(pos[me])/unit)+' 米。'],
 [22.5,'落地微調',target+'站進塔心 3 米內。'],
 [25.7,'外圈誘導','留在塔附近看第一對黃扇。腳下出現紫圈後，立刻離開落點。'],
 [28.9,'外圈誘導 · '+(turn>0?'順':'逆')+'時針','沿外圈避開黃扇與黑洞，等第三顆鎖定後再往內收。'],
 [32.1,'沿安全扇區內收','離開最後一顆超新星，避開黃扇和中央方形。'],
 [35,'火球集合','回 4 號，八人疊在火球 4 米內。'],
 [39.8,'十億火光','集合，準備團減。'],
 [41,'十億火光','完成。']]
 const [until,title,note]=list.find(x=>x[0]>t),next=events.find(x=>x[0]>t)
 $('warnings').textContent=help&&next&&!death?next[1]+'　'+practiceRemaining(next[0]-t):''
 const cast=t<4?[4,4,'天地的三重奏']:t>=33.8&&t<39.8?[39.8,6,'十億火光']:null
 $('cast').hidden=!cast||!!death
 if(cast){
  $('spell').textContent=cast[2]+'　'+practiceRemaining(cast[0]-t)
  $('fill').style.width=100*clamp(1-(cast[0]-t)/cast[1])+'%'
 }
 $('death').hidden=!death
 $('who').textContent=(auto?'示範':'操作')+'　'+names[me]
 $('clock').textContent=fmt(t)
 $('cue').textContent=death?'死亡':done?'完成':help?'本段剩 '+practiceRemaining(until-t):'實戰模式'
 $('title').textContent=death?'練習失敗':done?auto?'示範完成':'練習成功':help?title:'天地的三重奏'
 const mine=fields.find(f=>f.target===me&&t<f.active)
 $('hint').textContent=death?'按 R 保留點名重試。':done?'十億火光結束。':help?mine?'超新星已鎖在你的腳下，離開紫圈 5 米以上。':note:ready&&t<7.3?'場中集合。可指定奈爾位置、塔位與黃扇轉向。':'觀察三王、地面與頭標。'
 $('track').value=t;$('timer').textContent=fmt(checkpoint)+' → '+fmt(practice.end)
 $('go').textContent=run?'暫停':death?'重新練習':done||ready?'開始練習':'繼續'
 $('demo').textContent=auto?'退出示範':'示範'
 Array.from($('roles').children).forEach((b,i)=>{b.className=i===me?'on':'';b.style.color=i===me?'':colors[i]})
}
const mapHandle=document.createElement('div'),mapKey='heavensfall-map-layout-v1'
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
 if(t>=14.5&&t<22.5)for(const p of towers)ring(c,...rot(p).map((n,i)=>n*k*(i?-1:1)),3*unit*k,'#ffdc92',1.2,'#ffbd5333')
 if($('help').checked)ring(c,...rot(goal(me)).map((n,i)=>n*k*(i?-1:1)),4,gold,2)
}
