function goal(i){
 if(t<7.3||t>=29.4&&t<33.7)return O
 if(t<16.4)return polar(startDir,291)
 if(t<29.4)return path(i,Math.min(t+1.15,29.4))
 if(t<38.7)return path(i,38.7)
 if(t<42.7)return path(i,42.7)
 return path(i,Math.min(44.7,t+.65))
}
const beams=towers.map(()=>{
 const g=new THREE.Group();scene.add(g)
 for(const [r,h,a] of [[41,41,.1],[9,85,.26],[3,106,.9]]){
  const m=mesh(new THREE.CylinderGeometry(r*.83,r,h,36,1,true),0xffdd97,0,h/2,0,g,true)
  Object.assign(m.material,{transparent:true,opacity:a,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide})
 }
 return g
})
const vortex=ids.slice(0,4).map(()=>{
 const g=new THREE.Group();scene.add(g)
 for(let j=0;j<6;j++){
  const m=mesh(new THREE.TorusGeometry(5+j*2.2,1.2,6,25),j%2?0x55ffac:0xcaffdd,0,4+j*5,0,g,true)
  m.rotation.x=pi/2+.26;m.rotation.y=.14*j
 }
 return g
})
const drakes=[0x54dbac,0x71b9ff,0xf39e64,0xb591fe,0x8fdfed].map((color,i)=>{
 const g=buildBoss(0)
 g.scale.setScalar(.66+.035*i)
 g.userData.core.traverse(o=>{if(o.isMesh){o.material.emissive.set(color);o.material.emissiveIntensity=.34}})
 return g
})
const flock=[trio[2],...drakes,trio[1],trio[0]]
const ringColor=k=>k===0?'#ffd461':k===6?'#ff424f':k===7?'#4cbaff':'#9be7de'
function renderDragon(g,k){
 const {core,wings,head,tail,shadow}=g.userData
 const pre=k===6&&t<7.3
 const show=pre?t<6.1:t>=(k>0&&k<6?4:7.3)&&t<hits[k]+.55
 g.visible=show
 if(!show)return null
 const phase=t*4.7+k,dive=clamp((t-hits[k]+.38)/.89)
 const ray=lanes[k],p=pre?O:ray?mix(ray.a,ray.b,dive):sources[k]
 const [x,y]=rot(p)
 const up=pre?clamp((t-4)/2.1)**2:1-clamp((t-(k>0&&k<6?4:7.3))/.55)
 const h=(k===6?46:32)+Math.sin(phase)*3+up*280-14*Math.sin(dive*pi)+clamp((dive-.73)/.27)*125
 g.position.set(x,0,-y);g.rotation.y=pre?pi:ray?pi-ang-ray.dir:-ang-angle(sources[k])
 core.position.y=h;core.rotation.x=.05*Math.sin(phase)+.22*Math.sin(tau*dive)
 head.rotation.x=-core.rotation.x*.7
 wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*(.1+.29*Math.sin(phase)+up*.5))
 tail.forEach((w,j)=>w.rotation.y=.18*Math.sin(phase*.67-j*.82))
 shadow.material.opacity=.39*clamp(1-(h-35)/115)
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
 const bosses=flock.map(renderDragon)
 beams.forEach((g,i)=>{
  g.visible=t>=35.5&&t<43.5
  const [x,y]=rot(towers[i]);g.position.set(x,0,-y)
  g.scale.y=1+.12*Math.sin(t*6+i)
 })
 vortex.forEach((g,i)=>{
  g.visible=t>=44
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
 for(const [k,p] of sources.entries()){
  if(t>=(k>0&&k<6?4:7.3)&&t<hits[k]-.32){
   const col=ringColor(k)
   zone(p,k>0&&k<6?15:29,col,'4c',4)
   if(k===6||k===7||k===0)ring(c,...p,34+Math.sin(t*4)*2,col,2)
  }
  const active=t>=hits[k]&&t<hits[k]+.38
  if(lanes[k]&&(active||help&&t<hits[k])){
   const {a,b}=lanes[k],tint=active?'#fffaeac9':k===6?'#ed3d5245':'#ffab4b38'
   line(a,b,tint,widths[k]*unit*2)
   for(const s of [-1,1]){
    const off=polar(lanes[k].dir+pi/2,s*widths[k]*unit)
    line([a[0]+off[0],a[1]+off[1]],[b[0]+off[0],b[1]+off[1]],active?'#ffffff':'#ffad61',1.6)
   }
  }
 }
 if(t>=35.5&&t<43.5)towers.forEach((p,i)=>{
  const count=pos.filter(q=>inside(q,p,3)).length
  const col=count===1?'#6dffde':count?'#ff6262':'#ffbd68'
  zone(p,3*unit,col,'39',3);ring(c,...p,3*unit-6,col,1)
  if(help&&spots[i]===me)ring(c,...p,47,gold,3)
 })
 if(t>=44)for(const p of whirls)zone(p,unit*1.25,'#6affe7','85')
 if(help&&t>=42.7&&t<44)for(const p of whirls)ring(c,...p,unit*1.25,'#79ffd9',2)
 if(t>=36.4&&t<41.5)for(const i of white)ring(c,...pos[i],18,'#ffffff',2.5)
 if(lbAt!==null&&t>=lbAt+.9&&t<lbAt+8)for(const p of pos)ring(c,...p,14,'#76dbff',2)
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
  bosses.forEach((b,k)=>{if(b)label(overhead?polar(angle(b.p),Math.max(0,dist(b.p)-52)):b.p,titles[k],ringColor(k),0,14,b.h+54)})
 }
 for(const i of [...ids.filter(j=>j!==me),me]){
  if(i===me&&death||i!==me&&(dist(pos[i],pos[me])<15||ids.some(j=>j<i&&dist(pos[i],pos[j])<12)))continue
  label(pos[i],(i===me?'◆ ':'')+names[i],i===me?gold:colors[i],-12,14,39)
 }
 const tags=ids.filter(k=>t>=call[k]&&t<(k>0&&k<6?locks[k]:hits[k]))
 const others=tags.filter(k=>order[k]!==me)
 others.forEach((k,j)=>{
  const i=order[k]
  if(dist(pos[i],pos[me])>12)drawTag(i,k)
  else drawTag(i,k,[-42,42,-78,78,-114][j])
 })
 for(const k of tags)if(order[k]===me)drawTag(me,k)
 if(t>=36.4&&t<41.5)for(const i of white)drawTag(i,8,i===order[7]&&t>=38.7?33:0)
 if(help&&t>=35.5&&t<43.5)for(const [j,p] of towers.entries())if(dist(pos[spots[j]],p)>52)label(p,names[spots[j]],gold,-4,15,58)
 mapHandle.hidden=!mapOn
 if(mapOn)drawMap()
}
function update(){
 updateSprint()
 const help=auto||$('help').checked,done=t>=practice.end
 const k=order.indexOf(me),slot=spots.indexOf(me),last=k===7
 const direction=turn>0?'順時針':'逆時針'
 const compass=['北','東北','東','東南','南','西南','西','西北'][((Math.round((startDir+ang)*4/pi)%8)+8)%8]
 const toward=last?'回雙塔前方空位，不踩塔。':'面向雙塔，去'+slotNames[slot]+'。'
 const spread=slot<4?'站在塔的外緣，等雙塔起飛。':'留在空位，避開其他人。'
 const list=[
 [7.3,'4 號集合','先找五龍之間的三個空位，轉動鏡頭找三王。'],
 [12.4,'找紅環與金環',(layout%2?'巴哈對角，順時針。':'巴哈對邊，逆時針。')+(layout>=2?'奈爾在正對面，多偏一格。':'跑巴哈正對面。')+'準備往'+compass+'。'],
 [16.4,'直跑到'+compass+'側','頭標出現就直跑。奈爾穿過後，沿場邊'+direction+'跑。'],
 [26.9,direction+'沿場邊跑','綠標消失才鎖定五龍方向。'+(k<6&&t>=call[k]?'你已被'+titles[k]+'點名。':'記住自己是否被點過。')],
 [29.4,'開疾跑','沿場邊繼續'+direction+'跑，巴哈紅標一出就回中。'],
 [33.7,'紅標出現，切回 4 號',last?'你還沒被點，準備去雙塔左側誘導。':'你已被點過，回中後找藍環。'],
 [35.5,'準備四塔',last?'往雙塔左側場邊走，沿切線引導。':'看雙塔位置，等四塔。'],
 [38.7,'坦 LB3 與分散',(me===0&&lbAt===null?'按 '+$('lb').dataset.key+' 開坦 LB3。':'')+(last?'到雙塔左側貼邊，綠標出現再離開。':toward+spread)],
 [41.5,'離開雙塔衝線',toward+'白環不集合。'+spread],
 [42.7,'等雙塔飛起',names[stack]+' 的白環已結算。'+spread+'起飛再動。'],
 [43.5,'移動躲旋風',slot<4?'由塔緣往塔心走，塔消失再穿過。':'往外走，離開剛才的位置。'],
 [45,'避開旋風','繼續移動，別折返。準備接雙王。']]
 const [until,title,note]=list.find(x=>x[0]>t),next=events.find(x=>x[0]>t)
 $('warnings').textContent=help&&next&&!death?next[1]+'　'+practiceRemaining(next[0]-t):''
 const cast=t<4?[4,4,'群龍的八重奏']:null
 $('cast').hidden=!cast||!!death
 if(cast){
  $('spell').textContent=cast[2]+'　'+practiceRemaining(cast[0]-t)
  $('fill').style.width=100*clamp(1-(cast[0]-t)/cast[1])+'%'
 }
 $('death').hidden=!death
 $('who').textContent=(auto?'示範':'操作')+'　'+names[me]
 $('clock').textContent=fmt(t)
 $('cue').textContent=death?'死亡':done?'完成':help?'本段剩 '+practiceRemaining(until-t):'實戰模式'
 $('title').textContent=death?'練習失敗':done?auto?'示範完成':'練習成功':help?title:'群龍的八重奏'
 const active=lbAt!==null&&t>=lbAt+.9&&t<lbAt+8
 $('lb').disabled=me!==0||auto||!run||t<29.4||t>=41.5||lbAt!==null
 $('lb').classList.toggle('active',active)
 $('lb').textContent=active?'坦 LB3 · '+practiceRemaining(lbAt+8-t):lbAt!==null?(t<lbAt+.9?'坦 LB3 · 施放中':'坦 LB3 · 結束'):me===0&&!auto?'坦 LB3　'+$('lb').dataset.key:'坦 LB3 · MT 自動'
 $('hint').textContent=death?'按 R 保留站位與點名重試。':done?'群龍結束，準備接雙王。':help?note:t<12.4?'4 號重疊找三王，留意第一組頭標。':t<33.7?'記住自己的頭標。每人只被點一次俯衝。':t<35.5?'面向雙塔，準備分塔。':t<43.5?(last?'引導雙塔 · 免踩塔':('分塔報位 · '+slotNames[slot]+'（面向雙塔）'))+'\n坦 LB3，白環不集合。':'保持移動，避開旋風。'
 $('track').value=t;$('timer').textContent=fmt(checkpoint)+' → '+fmt(practice.end)
 $('go').textContent=run?'暫停':death?'重新練習':done||ready?'開始練習':'繼續'
 $('demo').textContent=auto?'退出示範':'示範'
 Array.from($('roles').children).forEach((b,i)=>{b.className=i===me?'on':'';b.style.color=i===me?'':colors[i]})
}
const mapHandle=document.createElement('div'),mapKey='grand-octet-map-layout-v1'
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
 if(t>=35.5&&t<43.5)for(const p of towers)ring(c,...rot(p).map((n,i)=>n*k*(i?-1:1)),3*unit*k,'#ffdc92',1.2,'#ffbd5333')
 if($('help').checked||auto)for(const [i,p] of sources.entries())if(t>=7.3&&t<hits[i])ring(c,...rot(p).map((n,j)=>n*k*(j?-1:1)),3,ringColor(i),2)
 if($('help').checked)ring(c,...rot(goal(me)).map((n,i)=>n*k*(i?-1:1)),4,gold,2)
}
