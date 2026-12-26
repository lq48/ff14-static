const fireEdge=yd([-18,12]),dragons=[trio[0],trio[1],buildBoss(0),buildBoss(1),buildBoss(0)]
const hues=['#ff8746','#82ddff','#bb7bff','#ff5286','#faf4ba']
const drakes=dragons.map((g,i)=>{
 const p=rot(fireEdge,i*tau/5)
 g.position.set(p[0],0,-p[1]);g.rotation.y=Math.atan2(-p[0],p[1]);g.scale.setScalar(.71)
 g.traverse(o=>{if(o.isMesh&&o.material.emissive){o.material.emissive.set(hues[i]);o.material.emissiveIntensity=.18}})
 return g
})
const tether=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),new THREE.LineBasicMaterial({color:0xffa329}))
tether.frustumCulled=false;scene.add(tether)
const aim=mesh(new THREE.OctahedronGeometry(4),gold,0,0,0,scene,true)
const forecast=()=>{
 const next=route[me].find(f=>f[0]>t)
 if(!next)return path(me,t)
 const [at,target]=next
 return at-t<2.4||dist(path(me,t),target)>.6*unit?target:path(me,t)
}
// Pooled projectiles follow their target through the final approach.
const bolts=Array.from({length:6},(_,j)=>{
 const m=mesh(orb,j%2?0xffa337:0xbcf2ff,0,0,0,scene,true)
 m.material.transparent=true;m.material.opacity=1-Math.floor(j/2)*.29
 return m
})
function missiles(){
 const ice=data.events.find(e=>e.aid===9926&&e.t>t&&e.t-t<.72)
 const fire=party.findIndex(p=>p.line>t&&p.line-t<.7)
 bolts.forEach((m,j)=>{
  const hot=j%2,i=hot?fire:ice?idx(ice.hits[0]):-1
  m.visible=i>=0
  if(!m.visible)return
  const v=clamp(1-((hot?party[i].line:ice.t)-t)/.72-Math.floor(j/2)*.045)
  const g=drakes[hot?0:1].position
  const [x,y]=mix([g.x,-g.z],pos[i],v)
  m.position.set(x,45-32*v+30*Math.sin(pi*v),-y)
  m.scale.setScalar((hot?10:5)*(1-.24*Math.floor(j/2)))
 })
}
function draw(){
 ctx.clearRect(0,0,W,H)
 pos.forEach((p,i)=>{
  let [x,y]=rot(i===me?body():p),g=actors[i],data=g.userData,prev=data.prev||[x,y],d=dist(prev,[x,y])
  if(d>.001){g.rotation.y=Math.atan2(prev[0]-x,y-prev[1]);data.step+=d*.15}
  data.limbs.forEach((l,j)=>l.rotation.x=d>.001?Math.sin(data.step)*.54*[1,-1,-1,1][j]:0)
  data.prev=[x,y];let f=Math.min(1,fall/1.15),air=i===me&&dist(flight)>0
  g.position.set(x,air?4*90*f*(1-f):0,-y)
  if(death&&(wipe||i===me)){g.rotation.z=Math.min(1,fall*3)*pi/2;g.position.y+=5*Math.min(1,fall*3)}
  g.visible=i===me||dist(pos[me],p)>17
 })
 const help=$('help').checked,flightTime=clamp((t-97.32)/.58),air=Math.sin(pi*flightTime)
 modelBoss=t<97.9?mix(yd(N),jumpPos,flightTime*flightTime):boss
 const knight=trio[2]
 knight.position.set(modelBoss[0],0,-modelBoss[1]);knight.rotation.y=t<97.32?pi:Math.atan2(-modelBoss[0],modelBoss[1])
 knight.userData.core.position.y=30+Math.sin(t*4)*1.1+air*85
 knight.userData.core.rotation.x=air*.74
 knight.userData.wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*(.2*Math.sin(t*4)+air))
 drakes.forEach(({userData:d},i)=>{
  d.core.position.y=54+5*Math.sin(t*2+i)
  d.wings.forEach((w,j)=>w.rotation.z=(j?1:-1)*.34*Math.sin(t*3+i))
 })
 missiles()
 const linked=party.findIndex(p=>p.line)
 tether.visible=linked>=0
 if(linked>=0){
  const a=tether.geometry.attributes.position
  a.setXYZ(0,fireEdge[0],40,-fireEdge[1]);a.setXYZ(1,pos[linked][0],21,-pos[linked][1]);a.needsUpdate=true
 }
 aim.position.set(body()[0],43+Math.sin(t*5),-body()[1]);aim.visible=!death;aim.rotation.y=t*2
 follow();overlay.rotation.y=-ang
 const head=actors[me].position.clone();head.y+=22;head.project(cam)
 const centre=new THREE.Vector3(modelBoss[0],35+air*85,-modelBoss[1]).project(cam)
 const obscure=!overhead&&centre.z<head.z&&Math.hypot((centre.x-head.x)*W/2,(centre.y-head.y)*H/2)<H*.24
 if(knight.userData.fade!==obscure){
  knight.userData.fade=obscure
  knight.userData.core.traverse(o=>{
   if(!o.isMesh)return
   o.material.transparent=obscure;o.material.opacity=obscure?.28:1
   o.material.depthWrite=!obscure;o.material.needsUpdate=true
  })
 }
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
 function drawArea(p,{inner,outer,color},hit=false){
  const alpha=hit?'7d':'44'
  if(!inner){zone(p,outer*unit,color,alpha,hit?4:2);return}
  // Stroke only the annulus. Neither the flash nor its fade crosses the safe centre.
  ring(c,...p,(inner+outer)*unit/2,color+alpha,(outer-inner)*unit)
  const edge=hit?'#f4efff':color,w=hit?3:2
  ring(c,...p,inner*unit+w/2,edge,w)
  ring(c,...p,outer*unit-w/2,edge,w)
 }
 function line(a,b,col,w=3){c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
 c.save();c.beginPath();c.arc(0,0,300,0,tau);c.clip()
 zone(modelBoss,unit*2.55,'#fa7468','12',2)
 for(const k of circles)if(!k.used&&t>=k.lock){
  if(t<k.hit){
   zone(k.point,unit*4,'#f8faff','50',3)
   ring(c,...k.point,unit*4*clamp((k.hit-t)/(k.hit-k.lock)),'#cceaff',2)
  }else if(t>=k.open){
   zone(k.point,unit*cleanseRadius,'#aaffed','e4',3);ring(c,...k.point,unit*(1.25+.15*Math.sin(t*9)),'#b6fff2',2)
  }
 }
 if(linked>=0){
  if(help)zone(pos[linked],unit*4,'#ff9e56')
 }
 if(help){
  for(let i of ids)if(party[i].thunder)zone(pos[i],5*unit,'#cda8ff')
  for(const {start,first,second} of quotes){
   if(t>=start&&t<second.t){
    const spell=t<first.t?first.aid:second.aid
    if(naelAreas[spell])drawArea(boss,naelAreas[spell])
    if(spell===9917)zone(pos[stackTarget],4*unit,'#85e3f5')
   }
  }
  if(t>=92.7&&t<97.9)for(let p of pos)ring(c,...p,unit*3,'#ffa998',1.6)
  const goal=forecast()
  if(dist(pos[me],goal)>unit*.6&&!death){c.setLineDash([6,5]);line(pos[me],goal,'#ffe08f');c.setLineDash([]);zone(goal,unit*.85,'#ffde8b','64')}
 }
 if(cleanse&&t-cleanse.at<1.1){
  const u=(t-cleanse.at)/1.1
  c.save();c.globalAlpha=1-u
  zone(cleanse.point,unit*(1.1+u*1.7),'#88ffda','48',3)
  ring(c,...cleanse.point,unit*(.45+u*1.65),'#ffffff',2);c.restore()
 }
 impact=impact.filter(h=>t-h.at<.65)
 for(const h of impact){
  const v=clamp((t-h.at)/.65);c.globalAlpha=1-v
  if(h.area)drawArea(h.p,h.area,true)
  else zone(h.p,unit*h.size*(.68+.32*v),h.col,'7d',4)
  c.globalAlpha=1
 }
 c.restore();zone(body(),12,gold,'19',2);c.restore()
 marks.needsUpdate=true;gl.render(scene,cam)
 if(help){
  if(!obscure)label(modelBoss,'奈爾','#ffc7ad',0,15,70+air*85)
  for(let i=0;i<8;i++)label(rot([0,316],i*pi/4),['N','NE','E','SE','S','SW','W','NW'][i]+' '+45*i+'°',gold,0,12)
 }
 for(const i of [...ids.filter(i=>i!==me),me]){
  if(i===me&&death||i!==me&&dist(pos[i],pos[me])<18)continue
  if(i!==me&&ids.some(j=>j<i&&dist(pos[j],pos[i])<18))continue
  label(pos[i],names[i],i===me?gold:colors[i],0,13,i===me?56:42)
 }
 cleanseEffect()
 mapHandle.hidden=!mapOn
 if(mapOn)drawMap()
 positionStatuses()
}
const statusInfo={
 雷:[215597,'雷點名'],死:[215503,'死亡宣告'],火:[215595,'火屬性受傷加重'],冰:[215596,'冰屬性受傷加重']
}
for(const [id] of Object.values(statusInfo)){
 document.documentElement.style.setProperty('--art'+id,'url("'+statusArt[id]+'")')
}
const ownBar=$('own')
ownBar.className='floating'
function positionStatuses(){
 const n=ownBar.childElementCount
 ownBar.hidden=!n||!!death
 if(ownBar.hidden)return
 const p=pos[me],[x,y]=screen(p,36)
 const right=add(p,rot([unit,0],overhead?0:yaw))
 const offset=Math.min(55,Math.max(16,(screen(right,36)[0]-x)*.9))
 const left=Math.round(x+offset+n*31+4<W?x+offset:x-offset-n*31)
 const top=Math.round(Math.max(4,y-43-(overhead?10:3)))
 ownBar.style.transform='translate('+left+'px,'+top+'px)'
}
function cleanseEffect(){
 if(!cleanse||death)return
 const u=(t-cleanse.at)/1.1
 if(u<0||u>=1)return
 const {point,role}=cleanse
 ctx.save()
 ctx.globalAlpha=Math.min(1,(1-u)*2)
 ctx.shadowColor='#61ffe4';ctx.shadowBlur=9
 for(let j=0;j<16;j++){
  const q=add(point,disk(unit*(.25+u*1.45),j*tau/16+u))
  const [x,y]=screen(q,(8+j%5*10)*u+4)
  const scale=1.4+Math.sin(u*pi)*2.4
  ctx.beginPath();ctx.moveTo(x-scale,y);ctx.lineTo(x+scale,y)
  ctx.moveTo(x,y-2*scale);ctx.lineTo(x,y+2*scale)
  ctx.strokeStyle=j%2?'#aeffed':'white';ctx.lineWidth=1.8;ctx.stroke()
 }
 ctx.shadowBlur=0
 label(point,'✦ '+names[role]+'　死宣解除','#99ffe5',-12-18*u,15,62)
 ctx.restore()
}
function badge(text,color,left){
 const n=left==null?'':left-t<=9.9?countdownText(left-t):Math.min(60,Math.ceil(left-t-1e-6))
 const icon=statusInfo[text]
 if(icon&&statusArt[icon[0]]){
  const label=icon[1]+' '+n+' 秒'
  return '<span class="fx icon '+(n<=3?'hot':'')+'" style="--icon:var(--art'+icon[0]+')" title="'+label+'" role="img" aria-label="'+label+'"><strong>'+n+'</strong></span>'
 }
 return '<span class="fx '+(n!==''&&n<=3?'hot':'')+'" style="--tone:'+color+'">'+text+'<strong>'+n+'</strong></span>'
}
function status(i){
 let p=party[i],s=''
 if(p.thunder)s+=badge('雷','#a454d6',p.thunder)
 if(p.doom)s+=badge('死','#bf3961',p.doom.expires)
 if(p.element)s+=p.element===464?badge('火','#e0582d',p.until):badge('冰','#338cde',p.until)
 if(i===0&&t>=126.1)s+=badge('刺↓','#bd4552')
 return s
}
function coach(){
 const role=names[me],light=r.pair.map(p=>p.indexOf(role)),doom=r.doom.map(ds=>ds.indexOf(role)),f=r.fires[1]===role
 const [a,b,c]=r.orders[1],[first,second,third]=r.orders[2]
 const side=k=>light[k]===0?'左':'右'
 if(t<36)return light[0]<0?'站在 4 號，讓兩雷在王上方分開。':'你的雷在王'+side(0)+'上，留在月環內，離人群和另一雷超過 5 米。'
 if(t<39.8)return '全員往 3 號疊緊，第一個大白圈出現就回 4。'
 if(t<43.9)return '在 4 號集合吃一火，等腳下第二個大白圈出現。'
 if(t<49.8)return doom[0]===0?'回 3 踩小圈，繞開 4 的大圈。':doom[0]===1?'先去 A，4 號大圈炸完回踩小圈。':'先到 A 等兩個死宣清掉，再回 4。'
 if(t<51.8)return '五連擊期間留意下一條火線。'
 if(t<thunderTimes[1])return f?'你帶二火，去 A 單吃。'+(party[me].thunder?'你也有雷，等雷炸再回。':'記住三火留在外面。'):party[me].thunder?'往'+side(1)+'側放雷，不要靠近 A 或人群。':'留 4，避開 A 的二火和兩雷。'
 if(t<64.3)return '八人回 4 疊緊分攤，包含二火單吃者。'
 if(t<quotes[1].second.t)return phase2===9915?'往 3 退到鋼鐵外，留在 3 誘導首圈。':'月環貼王，留在 4 誘導首圈。'
 if(t<68.1)return '留在 '+a+' 放第一圈。順序 '+r.orders[1].join(' → ')+'。'
 if(t<72.3)return '一起去 '+b+' 放第二圈，6 秒死宣也先跟。'
 if(t<76.5){
  if(doom[1]===0)return party[me].doom?'回踩 '+a+' 的小白圈。':phase2===9915?'從側面繞過 4 的大圈，避開 A。':'繞過 A 的大圈，追去 2。'
  return '去 '+c+' 放第三圈，留意死宣和雷。'
 }
 if(party[me].doom&&doom[1]===1)return '先回 '+b+' 解死宣，'+(party[me].thunder?'再往外放雷。':'再避開人群。')
 if(t<thunderTimes[2]&&party[me].thunder)return '先往外放雷，留出 '+b+' 和 '+c+' 的通道。'+(doom[1]===2?'雷炸後立刻踩 '+c+'。':'')
 if(t<fireTimes[2]){
  if(party[me].doom)return '等 '+c+' 的小圈生效再踩。'+(f?'你不吃三火。':'然後回 4。')
  if(phase2===9915&&t<78.2)return '離開 A 的大圈，先讓 10 秒死宣踩 4。'
  return f?'你單吃過二火，三火留外。':'七人在 4 吃三火。'
 }
 if(t<97.9)return '以奈爾起跳前的位置為中心，八方往 '+['北','東北','東','東南','南','西南','西','西北'][data.clockwiseFromNorth.indexOf(role)]+'。與鄰位超過 3 米，等王落地再動。'
 if(t<quotes[2].second.t)return r.marker===3?'全員直接跑到 3 號，留在那裡吃四火。':'貼近奈爾的新落點，月環結束後回 4 號。'
 if(t<fireTimes[3])return '往 '+first+' 號靠攏。八人吃四火，中雷也要等火球命中才走。'
 if(t<104.7)return '等首圈在 '+first+' 號附近定位再離隊。'
 if(t<thunderTimes[3]&&party[me].thunder)return '往'+side(3)+'側外放雷，避開大圈，雷炸後從外側繞回 '+second+'。'
 if(t<108.9)return '記住實際首圈位置，去 '+second+' 放第二圈。'
 if(party[me].doom&&doom[2]===0)return '回頭踩第一個小圈。找實際位置，別只看場標。'
 if(r.marker===3&&doom[2]===0&&t<113)return '踩完 3，從側面繞開 4 的大圈，跟隊往 A。'
 if(t<113)return '前往 '+third+' 放第三圈。'
 if(party[me].doom)return doom[2]===1?'踩 '+second+' 的小圈。':'等第三圈爆炸，再踩 '+third+' 的小圈。'
 if(r.marker===3&&t<114.7)return '先離開 A，讓 10 秒死宣踩完 4 號再回中。'
 return '回 4 集合。'+(me<2&&!swapped?'尖喙讀條中按 '+$('swap').dataset.key+' 換坦。':'等待坦克交接。')
}

let partyStamp=''
function update(){
 updateSprint()
 const help=$('help').checked,done=t>=practice.end,show=help||auto,casting=t>=122.1&&t<126.1
 const speech=quotes.find(q=>t>=q.start&&t<q.first.t)
 $('speech').textContent=speech&&!death&&(!ready||show)?'「'+dialogue[speech.id]+'」':''
 const badges=ids.map(status)
 const rows=ids.map(i=>'<div class="row '+(me===i?'mine':'')+'"><div class="member"><b style="color:'+colors[i]+'">'+(i===(swapped?1:0)?'◆':'')+names[i]+'</b><em>'+Math.ceil(party[i].hp)+'%</em><i><span style="width:'+Math.ceil(party[i].hp)+'%"></span></i></div>'+badges[i]+'</div>').join('')
 if(rows!==partyStamp){
  $('partyRows').innerHTML=rows;partyStamp=rows
  if(ownBar.lastBadges!==badges[me]){ownBar.innerHTML=badges[me];ownBar.lastBadges=badges[me]}
 }
 $('cast').hidden=!casting||!!death
 $('spell').textContent='凶鳥尖喙　'+practiceRemaining(126.1-t)
 $('fill').style.width=100*clamp((t-122.1)/4)+'%'
 $('death').hidden=!death
 $('death').firstElementChild.textContent=death?(wipe?'滅團　·　':'死亡　·　')+death+'　 R 重來':''
 $('who').textContent=(auto?'示範':'操作')+'　'+names[me]
 $('clock').textContent=fmt(t)
 $('cue').textContent=done?'演練完成':death?(wipe?'全隊覆滅':'練習失敗'):auto?'自動示範':help?'提示模式':'實戰模式'
 const next=data.events.find(e=>e.t>t&&[9915,9916,9917,9918,9925,9928,9910].includes(e.aid))
 $('warnings').textContent=show&&!death&&next&&next.t-t<=5.2?next.name+'　'+practiceRemaining(next.t-t):''
 const phase=t<59.2?0:t<92.7?1:2
 $('title').textContent=done?(auto?'示範完成':'練習成功'):t>=122.1?'尖喙　·　換坦':'台詞'+'一二三'[phase]+(show?'　·　'+['雙雷與月環','分攤與三火','凶鳥衝'][phase]:'')
 $('hint').textContent=death?'按 R 重試同一組，或重抽更換點名。':done?'已完成換坦，停在台詞四之前。':show?coach():ready?'按開始或空白鍵。觀察台詞、橙色火線與小隊倒數。開提示可看範圍和走位。':'看台詞與小隊狀態。雷依小隊順序分左右，死宣依初始秒數踩圈。'
 $('swapRow').hidden=me>1
 $('swap').disabled=!casting||!run||auto||swapped
 $('swap').className=casting&&!swapped?'on':''
 $('swap').textContent=swapped?'已換坦　·　ST 接王':$('swap').dataset.key+'　'+(me===0?'交仇':'挑釁')+'　·　尖喙讀條時'
 $('track').value=t;$('timer').textContent=fmt(checkpoint)+' → '+fmt(practice.end)
 $('go').textContent=run?'暫停':death?'重新練習':done||ready?'開始練習':auto?'繼續示範':'繼續'
 $('demo').textContent=auto?'退出示範':'示範'
 Array.from($('roles').children).forEach((b,i)=>{b.className=i===me?'on':'';b.style.color=i===me?'':colors[i]})
}
for(const [id,[name]] of Object.entries(base.practice.modes))$('preset').add(new Option(name,id))
$('preset').onchange=$('branch2').onchange=$('branch').onchange=()=>{randomize();document.activeElement.blur()}
$('retry').onclick=()=>reset(checkpoint)
$('swap').onclick=swap
$('speed').onchange=()=>document.activeElement.blur()


// Keep pointer capture on the persistent panel, not the changing status rows.
const panel=$('party'),panelKey='nael-party-layout-v1'
let dock={right:false,y:0},moving=null
try{
 const saved=JSON.parse(localStorage.getItem(panelKey))
 if(saved&&Number.isFinite(saved.y))dock={right:!!saved.right,y:clamp(saved.y)}
}catch{}
function panelBounds(){
 const box=panel.getBoundingClientRect()
 return {x:Math.max(8,W-box.width-12),y:Math.max(76,H-box.height-12)}
}
function dockParty(save=false){
 revision++
 const b=panelBounds()
 panel.style.left=(dock.right?b.x:12)+'px'
 panel.style.top=(76+dock.y*(b.y-76))+'px'
 if(save)try{localStorage.setItem(panelKey,JSON.stringify(dock))}catch{}
}
panel.onpointerdown=e=>{
 if(e.button!==0||moving)return
 e.preventDefault()
 const b=panel.getBoundingClientRect()
 moving={id:e.pointerId,dx:e.clientX-b.left,dy:e.clientY-b.top}
 panel.setPointerCapture(e.pointerId);panel.classList.add('moving')
}
panel.onpointermove=e=>{
 if(!moving||moving.id!==e.pointerId)return
 const b=panelBounds(),v=view.getBoundingClientRect()
 const x=Math.min(b.x,Math.max(8,e.clientX-v.left-moving.dx))
 const y=Math.min(b.y,Math.max(76,e.clientY-v.top-moving.dy))
 panel.style.left=x+'px';panel.style.top=y+'px'
 dock={right:x>(b.x+12)/2,y:(y-76)/Math.max(1,b.y-76)}
}
panel.onlostpointercapture=()=>{
 moving=null;panel.classList.remove('moving');dockParty(true)
}
panel.onkeydown=e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
  e.preventDefault();dock.right=e.key==='ArrowRight';dockParty(true)
 }
}
new ResizeObserver(()=>{if(!moving)dockParty()}).observe(panel)
new ResizeObserver(()=>{if(!moving)dockParty()}).observe(view)

// The map is painted on the HUD. Only its circular hit area intercepts camera drags.
const mapHandle=document.createElement('div'),mapKey='nael-map-layout-v1'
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
 let x=margin+w*(mapPosition?.x??(dock.right?0:1))
 const y=margin+34+h*(mapPosition?.y??(1-(W<550?42:33)/h))
 // Keep a saved position when possible, moving clear of the party after docking.
 if(!mapDrag&&!moving&&mapPosition){
  const px=panel.offsetLeft,py=panel.offsetTop,box=panel.getBoundingClientRect()
  if(y+margin>py&&y-margin<py+box.height&&x+margin>px&&x-margin<px+box.width)
   x=dock.right?margin:margin+w
 }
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
  ring(c,modelBoss[0]*k,-modelBoss[1]*k,4,'#431c24',1,'#ff8475')
  if($('help').checked){
   for(const spot of circles)if(t>=spot.lock&&!spot.used&&(t<spot.hit||t>=spot.open)){
    const big=t<spot.hit
    ring(c,spot.point[0]*k,-spot.point[1]*k,unit*k*(big?4:cleanseRadius),big?'#fff':'#7bffe0',1.5,big?'#e5faff38':'#89ffdb93')
   }
   const dest=forecast()
   ring(c,dest[0]*k,-dest[1]*k,5,gold,1.6)
  }
}
