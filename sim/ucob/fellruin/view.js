function goal(i){
 if(t<6.1)return O
 if(t<8.4)return home
 if(t<13.5)return path(i,13.5)
 if(t<16.6){
  if(i<2&&owners[i]!==i)return toward(pos[links[i]],baha,46)
  return path(i,16.6)
 }
 if(t<20.5)return assigned(i)
 if(t<23.8)return wide[i]
 return mix(baha,O,.52)
}
const activeLines=()=>t>=13.55&&t<20.5
const green=ids.slice(0,2).map(()=>{
 const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),new THREE.LineBasicMaterial({color:0x72ffb0,transparent:true,opacity:.88,depthTest:false}))
 l.frustumCulled=false;l.renderOrder=10;scene.add(l);return l
})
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
  const launch=clamp((t-4.9)/1.2),drop=1-clamp((t-6.1)/.66)
  const dive=clamp((t-diveAt()+.48)/.48)
  const p=t<6.1?O:king?baha:nael?(t<diveAt()?mix(home,pos[jump],dive*dive):landing):twin
  const [x,y]=rot(p)
  const up=t<6.1?launch**2:drop**2+(!king?clamp((t-20.1)/.8)**2:0)
  const h=(king?42:29)+Math.sin(phase)*2+up*310+(nael?Math.sin(dive*pi)*82:0)
  g.visible=t<6.1?king:king||t<20.9
  g.position.set(x,0,-y);g.rotation.y=t<6.1?pi:Math.atan2(-x,y)
  core.position.y=h;core.rotation.x=Math.sin(phase)*.04-(nael?.38*Math.sin(dive*tau):0)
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
 green.forEach((l,i)=>{
  l.visible=activeLines()
  if(!l.visible)return
  const attr=l.geometry.attributes.position
  ;[baha,pos[owners[i]]].forEach((p,j)=>{const [x,y]=rot(p);attr.setXYZ(j,x,j?20:46,-y)})
  attr.needsUpdate=true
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


 for(const p of spots){
  zone(p,radius*unit,'#65caff','20',2)
  ring(c,...p,radius*unit-3,'#082e53',4,'#030c23c8')
  ring(c,...p,radius*unit-9,'#68ceff99',2)
  for(let i=0;i<8;i++){
   const a=t*.43+i*pi/4
   c.beginPath();c.arc(...p,radius*unit-5,a,a+.32);c.lineWidth=2;c.strokeStyle='#91e8ff';c.stroke()
  }
 }
 if(t>=6.1&&t<20.9)zone(bosses[2].p,2.4*unit,'#ff7666','19')
 if(activeLines())owners.forEach((i,k)=>{
  line(baha,pos[i],'#053d2e',6);line(baha,pos[i],'#73ff99',3)
  ring(c,...pos[i],15,'#95ffb5',3)
  if(help&&i===k)zone(pos[i],unit*5,'#94ffbc','22')
 })
 function moon(p,alpha){
  ring(c,...p,unit*14,'#af94ff'+alpha,unit*16)
  ring(c,...p,unit*6+1,'#eee5ff',2)
 }
 if(help&&!death){
  if(t>=8.4&&t<16.6){
   const lunar=t<13.5?!first:first
   if(lunar)moon(center(),'48')
   else for(const p of pos)ring(c,...p,3*unit,'#ffb093',1.5)
  }
  if(t>=20.5&&t<23.8)for(const p of pos)ring(c,...p,unit*4,'#ff9674',2)
  const target=goal(me)
  if(t>6.1&&dist(target,pos[me])>12){
   c.setLineDash([7,5]);line(pos[me],target,gold,3);c.setLineDash([])
   zone(target,13,gold,'88',3)
  }
 }
 bursts=bursts.filter(f=>t-f.at<.68)
 for(const f of bursts){
  c.globalAlpha=1-clamp((t-f.at)/.68)
  if(f.inner)moon(f.p,'96');else zone(f.p,f.r*unit,f.col,'86',4)
  c.globalAlpha=1
 }
 if(t>=20.1&&t<20.65||t>=28.8){
  c.globalAlpha=.45*(1-clamp((t-(t<25?20.1:28.8))/.55));zone(O,302,t<25?'#79c3ff':'#ffcb85','dd');c.globalAlpha=1
 }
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
 if(activeLines())for(const i of owners)label(pos[i],'▼','#70ffb1',-32,18,40)
 mapHandle.hidden=!mapOn
 if(mapOn)drawMap()
}
function update(){
 updateSprint()
 const help=auto||$('help').checked,done=t>=practice.end
 const tall=me<2,wing=me===0?'左上':'右上'
 const pickup=tall&&owners[me]!==me?'穿過巴哈與 '+names[links[me]]+' 之間的綠線。':''
 const group=tall?'面對場中，前往'+wing+'拘束器。':'回到奈爾最初的拘束器。'
 const list=[
  [6.1,'災厄的三重奏','先在場中等三王落位。場標固定，記住奈爾出現的位置。'],
  [8.4,'找到奈爾','到奈爾腳下，背對外圈，面向場中。'],
  [13.5,first?'先凶鳥衝':'先月環',first?(tall?'先往場中小分散。':'小分散，與隊友相隔超過 3 米。'):'貼奈爾躲月環。'+(tall?'往巴哈側準備接線。':'站在雙坦後方。')],
  [16.6,first?'跟到新王心':'小分散',pickup+(first?'奈爾跳 '+names[jump]+'，進落點 6 米內。':tall?group:'小分散等奈爾落地，別太早回去。')],
  [20.1,'踩拘束器',pickup+group+'等乙太失控打完。'],
  [20.5,'風暴之翼',tall?'單獨吃線，遠離隊友。':'遠離帶線坦，準備散開。'],
  [23.8,'隕石流大分散','隨機四人受擊，離隊友超過 4 米。打完再集合。'],
  [28.8,'回巴哈面前','往'+(side>0?'右上':'左上')+'集合。十億火光前回到隊伍。'],
  [30,'十億火光','集合完成。']
 ]
 const [until,title,note]=list.find(x=>x[0]>t)
 const next=events.find(x=>x[0]>t)
 // 繁中 NpcYell 6502（凶鳥衝先）與 6503（月環先）
 $('speech').textContent=t>=8.4&&t<13.5&&!death&&(!ready||help)?(first?'我降臨於此對月長嘯！\n召喚星降之夜！':'我自月而來降臨於此，\n召喚星降之夜！'):''
 $('warnings').textContent=help&&next&&next[0]-t<=5.1&&!death?next[1]+'　'+practiceRemaining(next[0]-t):''
 const cast=t<4?[4,4,'災厄的三重奏']:t>=15.1&&t<20.1?[20.1,5,'乙太失控']:t>=22.8&&t<28.8?[28.8,6,'十億火光']:null
 $('cast').hidden=!cast||!!death
 if(cast){
  $('spell').textContent=cast[2]+'　'+practiceRemaining(cast[0]-t)
  $('fill').style.width=100*clamp(1-(cast[0]-t)/cast[1])+'%'
 }
 $('death').hidden=!death
 $('who').textContent=(auto?'示範':'操作')+'　'+names[me]
 $('clock').textContent=fmt(t)
 $('cue').textContent=death?'死亡':done?'完成':help?'本段剩 '+practiceRemaining(until-t):'實戰模式'
 $('title').textContent=death?'練習失敗':done?auto?'示範完成':'練習成功':help?title:'災厄的三重奏'
 $('hint').textContent=death?'按 R 從所選起點重試，保留同一組點名。':done?'十億火光結束。可重抽或重試同一組。':help?note:ready?'找到奈爾，面向場中。讀台詞判斷走位。':'觀察三王、台詞與綠線。開啟提示可看範圍、走位及倒數。'
 $('track').value=t;$('timer').textContent=fmt(checkpoint)+' → '+fmt(practice.end)
 $('go').textContent=run?'暫停':death?'重新練習':done||ready?'開始練習':'繼續'
 $('demo').textContent=auto?'退出示範':'示範'
 Array.from($('roles').children).forEach((b,i)=>{b.className=i===me?'on':'';b.style.color=i===me?'':colors[i]})
}
const mapHandle=document.createElement('div'),mapKey='fellruin-map-layout-v1'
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
 for(const p of spots)ring(c,...rot(p).map((n,i)=>n*k*(i?-1:1)),radius*unit*k,'#8dd7ff',1.2,'#081630aa')
 if($('help').checked&&t>=6.1)ring(c,...rot(goal(me)).map((n,i)=>n*k*(i?-1:1)),4,gold,2)
}
