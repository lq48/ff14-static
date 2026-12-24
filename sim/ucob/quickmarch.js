// Seconds from the P3 clock. UCOBStates.P3QuickmarchTrio starts at 33.
const ids=names.map((_,i)=>i),steps=[[33,'讀條'],[40.3,'找王'],[44,'俯衝'],[48,'大圈'],[51.5,'接線'],[54,'扇形']]
const dives=[[-7.2,4,63.96],[0,6,64.2],[7.2,4,62.55]]
const heal=[2,3,4],dd=[5,6,7],tanks=[0,1]
function setupPaths(){
 const anchor=[[-.8,.65],[-.8,-.65],[-1.8,1.7],[-1.8,-1.7],[1.8,-1.7],[1.8,1.7],[.8,.65],[.8,-.65]]
 const start=[[0,6],[-3,-4],[-2,-6],[-1,-7],[3,-6],[0,-4],[2,-4],[1,-7]]
 const inner=[[-4,3.8],[-4,-3.8],[0,9],[-9.4,-1.5],[0,-9],[9,3],[10,0],[9,-3]]
 const bait=[[-7,0],[0,-7],[3,17],[-17,0],[3,-17],[11,0],[11,0],[11,0]]
 const exits=[[-7,0],[0,-7],[8,8],[0,7],[9,-7],[11,0],[11,0],[11,0]]
 route=ids.map(i=>{
  let x=i<4?-1:1,y=[0,2,5,6].includes(i)?1:-1,edge=[2,3,4,5].includes(i)
  // Face the bosses. Each pair peels away from the horizontal centre line.
  let safe=edge?[17*x,11.2*y]:[20.15*x,3.15*y]
  let out=edge?[12.6*x,14.1*y]:[16.6*x,5.85*y]
  const ctrl=edge?[15.4*x,15*y]:[20.15*x,6.65*y]
  const turn=Array.from({length:18},(_,j)=>{
    let u=(j+1)/18
    return [46+1.55*u,mix(mix(safe,ctrl,u),mix(ctrl,out,u),u)]
  })
  let spreadAt=edge?[8.3*x,13.2*y]:[12.8*x,6*y]
  let cross=i<2?inner[links[i]].map(n=>n*.29):bait[i]
  let r=[[33,rot(start[i],-direction)],[37,rot(anchor[i],-direction)],[40.3,rot(anchor[i],-direction)],[44.6,safe],[46,safe],...turn,[48.5,out],[49.5,spreadAt],[51.5,inner[i]],[51.8,inner[i]]]
  if(i<2)r.push([53.15,cross],[55.8,bait[i]])
  else r.push([53.5,bait[i]],[55.8,bait[i]])
  if(i===3)r.push([57.6,[-8.95,6.7]])
  r.push([59.1,exits[i]],[59.5,exits[i]])
  return r.map(([s,p])=>[s,yd(p)])
 })
}
function path(i,s){let r=route[i],j=r.findIndex(f=>f[0]>s);if(j<1)return r.at(-1)[1];let [u,a]=r[j-1],[v,b]=r[j];return mix(a,b,(s-u)/(v-u))}
function randomize(){
 direction=(+$('north').value<0?Math.floor(Math.random()*8):+$('north').value)*pi/4
 tw=pick(ids,4);po=pick(ids,4);spread=[...pick(heal,2),...pick(dd,2)]
 links=[pick([2,3,5],1)[0],pick([4,6,7],1)[0]]
 setupPaths();reset(33)
}
const audioHits=[
 [45.4,0,.72,.34],[49.5,1,1.08,.83],[51.5,2,.87,.96],
 [53.5,3,1.06,1],[55.8,4,.76,1],[59.1,0,1.19,.28],[59.1,2,1.3,.73]
]
function reset(s,newAttempt=true){
 if(newAttempt){sprintLeft=0;sprintCD=0}
 stopEffects()
 revision++;death=null;fall=0;ang=direction;run=auto=false;t=s;keys.clear();ready=s===33
 if(ready)yaw=me===0?pi:0
 actors.forEach((g,i)=>{g.userData.prev=null;g.rotation.set(0,s<40.3?(i===0?pi:0):-ang,0)})
 errors=[];pos=ids.map(i=>path(i,t))
 old={tw:ids.map(i=>path(i,46)),po:ids.map(i=>path(i,48.5)),mud:ids.map(i=>path(i,55.8))}
 owners=links.map((x,i)=>s>=53.15?i:x);$('log').textContent='';update()
}
function tick(dt){
 if(death)return
 let prev=t;t=Math.min(59.5,t+dt);let hit=s=>prev<s&&t>=s
 for(const [time,index,rate,gain] of audioHits)if(hit(time))sound(index,rate,gain)
 pos=ids.map(i=>i!==me||auto?path(i,t):walk(pos[i],t-prev))
 stepSprint(t-prev)
 let p=pos[me],near=(list,pts,r)=>list.some(i=>dist(pts[i],p)<=r*unit)
 if(hit(45.4)&&dives.some(([x,w,len])=>Math.abs(p[0]/unit-x)<=w&&p[1]/unit>=21-len))return fail('被俯衝命中。往兩側離開三條直線。')
 if(hit(46))old.tw=pos
 if(t>=46.7&&t<52.5){
  let i=tw.find(i=>dist(p,old.tw[i])<=1.25*unit)
  if(i!==undefined){sound(0,1.42,.46);sound(1,.78,.85);return fail('觸發旋風。三王浮起後移動，避免原路折返。',old.tw[i])}
 }
 if(hit(48.5))old.po=pos
 if(hit(49.5)&&ids.some(i=>i!==me&&dist(pos[i],p)<=5*unit&&(spread.includes(i)||spread.includes(me))))return fail('分散傷害重疊。和隊友拉開 5 碼以上。')
 if(hit(51.5)&&near(po,old.po,6))return fail('踩到百萬火光。離開半徑 6 碼的橘圈。')
 if(t>=51.8&&t<59.1)for(let i=0;i<2;i++){
  if(me!==i||auto){if(t>=53.15)owners[i]=i;continue}
  let q=pos[links[i]],f=(p[0]*q[0]+p[1]*q[1])/(dist(q)**2||1)
  if(f>.03&&f<=1.05&&dist(p,mix([0,0],q,f))<=unit)owners[i]=i
 }
 if(hit(53.5)){
  if(me>=5&&dd.some(i=>dist(p,pos[i])>5*unit))return fail('白環分攤缺人。三名 DD 要在彼此 5 碼內。')
  if(me<5&&near(dd,pos,5))return fail('誤入白環分攤。遠離三名 DD。')
 }
 if(hit(55.8)){
  old.mud=pos
  if(me>=2&&heal.some(i=>i!==me&&inCone(pos[i],p)))return fail('被其他補師的大地搖動扇形掃到。')
  if(heal.includes(me)&&[...heal,...dd].some(i=>i!==me&&inCone(p,pos[i])))return fail('你的扇形掃到隊友。調整引導方向。')
 }
 if(t>=57.2&&near(heal,old.mud,4))return fail('踩到大地搖動汙泥。扇形結算後離開 4 碼。')
 if(hit(59.1)){
  if(me<2&&owners[me]!==me)return fail('風暴之翼漏接。穿過巴哈與連線目標之間。')
  let i=owners.find(i=>i!==me&&dist(p,pos[i])<=5*unit)
  if(i!==undefined)return fail('風暴之翼擊退。遠離帶線目標 5 碼。',pos[i])
  if(me<2&&ids.some(i=>i!==me&&dist(p,pos[i])<=5*unit))return fail('風暴之翼波及隊友。拉開 5 碼以上。')
 }
 if(t>=59.5){run=false;sprintLeft=0}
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
 const bosses=trio.map((g,i)=>{
  const {core,wings,head,tail,shadow}=g.userData
  const side=i-1,king=i===1
  const ease=x=>{let a=clamp(x);return a*a*(3-2*a)}
  const take=clamp((t-38.1)/1.06),rush=clamp((t-45.92)/.74)
  const float=ease((t-45.24)/.54),fold=ease((t-45.73)/.29)
  const launch=t<40.3,edge=t>=40.3&&t<50.7
  const landing=launch?0:edge?1-ease((t-40.3)/.54):1-ease((t-50.7)/.62)
  const lift=launch?take*take*335:edge?float*37-29*ease(rush/.42)+190*Math.pow(rush,5):0
  const p=launch?rot(yd([side*6.4,-side*2]),-ang):edge?yd([dives[i][0],(side?19.7:21)-rush*54]):[0,0]
  const phase=t*(king?3.55:4.85)+i*.87
  const h=lift+landing*83+(king?39:27)+Math.sin(phase)*2.5
  const [x,y]=rot(p)
  g.visible=(t<39.16&&(king||t>=36.9))||(edge&&t<46.66)||(king&&t>=50.7)
  g.position.set(x,0,-y);g.rotation.y=launch?pi:edge?-ang:pi-ang
  core.position.y=h
  const dive=edge?fold:0
  core.rotation.x=(launch?-take*.59:edge?-.22*float+dive*(i===0?.42:1.13)-ease((rush-.55)/.45)*1.12:0)+Math.sin(phase)*.035
  head.rotation.x=-core.rotation.x*.65
  wings.forEach((w,j)=>{
   const sign=j?1:-1
   w.rotation.order='YXZ'
   w.rotation.z=sign*((king?.14:.05)+Math.sin(phase)*.24+(launch?.58*Math.sin(take*6):.6*float)-dive*.76)
   w.rotation.y=sign*(.13+.16*Math.cos(phase)+dive*.88)
  })
  tail.forEach((q,j)=>{q.rotation.y=.13*Math.sin(phase*.6-j*.7);q.rotation.x=.06*Math.cos(phase*.6-j*.7)})
  shadow.material.opacity=.47*clamp(1-(h-29)/120)
  return {p,h}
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

 if(t>=41.4&&t<46.15&&($('help').checked||t>=45.4))for(let [x,w] of dives){
  c.fillStyle=t<45.4?'#ff764033':'#ff634a99';c.fillRect((x-w)*unit,-300,2*w*unit,600)
  line([(x-w)*unit,-300],[(x-w)*unit,300],'#ff9569a8',1)
 }
 const help=$('help').checked
 if(help&&t>=46&&t<46.7)for(let i of tw)zone(old.tw[i],1.25*unit,'#62ffc8','38')
 if(t>=46.7&&t<52.5)for(let i of tw){
  let p=old.tw[i];zone(p,1.25*unit,'#67ffba','8a')
  for(let j=0;j<3;j++){c.beginPath();c.arc(...p,(.4+j*.32)*unit,t*9+j,t*9+j+4.1);c.strokeStyle='#d6fff2';c.lineWidth=2;c.stroke()}
 }
 if(t>=48.5&&t<51.5)for(let i of po)zone(old.po[i],6*unit,'#ff984d')
 if(t>=(help?48.5:49.5)&&t<49.95)for(let i of spread)zone(pos[i],5*unit,'#ed98ff')
 if(t>=48.4&&t<53.8)for(let i of dd)zone(pos[i],(help&&t>=51.5)||t>=53.5?5*unit:23,'#fffad9','0c',3)
 if(t>=50.7)zone([0,0],31,'#f39875')
 if(t>=51.8&&t<59.2)owners.forEach(i=>line([0,0],pos[i],'#66ffa2',4))
 if(t>=50.7&&t<56.15&&($('help').checked||t>=55.8))for(let i of heal){
 let [x,y]=t<55.8?pos[i]:old.mud[i],a=Math.atan2(y,x);c.beginPath();c.moveTo(0,0);c.arc(0,0,300,a-pi/4,a+pi/4);c.closePath();c.fillStyle=t<55.8?'#ff996624':'#ff99668a';c.fill();c.strokeStyle='#ffb788';c.lineWidth=1;c.stroke()}
 if(t>=(help?55.8:57.2))for(let i of heal)zone(old.mud[i],4*unit,'#be82fc',t<57.2?'45':'90')
 if(t>=(help?55.8:59.1)&&t<59.3)owners.forEach(i=>zone(pos[i],5*unit,'#6ef8ad'))
 c.restore()
 if(help&&t>=40.3&&t<45.4)for(let {p} of bosses)zone(p,22,'#ff9974','55')
 if($('help').checked&&!death&&t<59.5){
 let end=[37,40.3,46,48.5,49.5,51.5,53.5,55.8,59.5].find(s=>s>t)
 if(me===3&&t>=55.8&&t<57.6)end=57.6
 if(t>=46&&t<47.55)end=Math.min(t+.45,47.55)
 let next=path(me,end)
 if(t>=40.3&&t<48.5){
  for(let i of overhead?[...ids.filter(i=>i!==me),me]:[me]){
   const col=i===me?gold:i>=4?'#ff827c':i>=2?'#62ebba':'#80baff'
   const pts=route[i].filter(([a])=>a>=40.3&&a<=47.55).map(f=>f[1])
   if(t>=46)pts.splice(0,2)
   c.save();c.globalAlpha=i===me?.96:.73;c.beginPath();c.moveTo(...pts[0])
   for(let p of pts.slice(1))c.lineTo(...p)
   c.lineWidth=i===me?3.6:2.6;c.strokeStyle=col;c.stroke()
   let p=pts.at(-1),q=pts.at(-4);c.translate(...p);c.rotate(Math.atan2(p[1]-q[1],p[0]-q[0]))
   c.beginPath();c.moveTo(5,0);c.lineTo(-10,7);c.lineTo(-8,0);c.lineTo(-10,-7);c.closePath();c.fillStyle=col;c.fill();c.restore()
  }
 }
 if(me<2&&t>=51.8)next=owners[me]!==me?mix([0,0],pos[links[me]],.29):path(me,55.8)
 c.setLineDash([7,6]);if(t<40.3||t>=48.5||dist(pos[me],path(me,t))>25)line(pos[me],next,gold);c.setLineDash([]);zone(next,17,gold,'22',3);zone(next,10,gold,'18')
 }
 if(help){
  c.save();c.rotate(ang)
  for(let i=0;i<72;i++){
   const major=i%9===0
   c.fillStyle=major?'#ffdb93':'#d7ecffab'
   c.fillRect(major?-1.5:-.65,major?282:291,major?3:1.3,major?15:6)
   c.rotate(tau/72)
  }
  c.restore()
 }
 zone(body(),15,gold,'11',3);c.restore()
 marks.needsUpdate=true;gl.render(scene,cam)
 if(help){
  for(let i=0;i<8;i++){
   const dir=['N','NE','E','SE','S','SW','W','NW'][i]
   label(rot([0,317],i*pi/4-ang),dir+' '+i*45+'°',i%2?'#c5d6e7':gold,0,i%2?11:13)
  }
 }
 if(help)bosses.forEach(({p,h},i)=>{if(trio[i].visible&&(t<45.92||t>=50.7))label(p,['雙塔','巴哈','奈爾'][i],i===1?gold:'#ffb59d',-8,13,h+[28,55,37][i])})
 if(t>=50.7&&t<55.8)for(let i of heal)label(pos[i],'▼','#ffa556',-35,20,37)
 for(let i of [...ids.filter(i=>i!==me),me]){
 let stacked=i>=5&&t>53.15,offset=stacked?(i-6)*18:0
 if(i===me&&death||i!==me&&dist(pos[i],pos[me])<7&&t<40.3)continue
 label(pos[i],(i===me?'◆ ':'')+names[i],i===me?gold:colors[i],-12+offset,i===me?16:13,39)}
 if(mapOn)drawMap()
}
const events=[
 [45.4,'三王俯衝'],[46,'旋風鎖定'],[46.7,'旋風生效'],[48.5,'橘圈鎖定'],[49.5,'分散傷害'],
 [51.5,'橘圈爆炸'],[53.5,'白環分攤'],[55.8,'大地搖動'],[57.2,'汙泥生效'],[59.1,'風暴之翼']
]
function update(){
 updateSprint()
 const help=$('help').checked
 const turnDir=[0,2,5,6].includes(me)?'往上':'往下'
 const bend=turnDir+'畫弧，再向'+(me<4?'右':'左')+'彎回來'
 const upcoming=events.filter(([a])=>a>t&&a-t<=5.1).slice(0,2)
 $('warnings').innerHTML=help&&!death?upcoming.map(([a,title],i)=>{let str=title+'　'+(Math.ceil((a-t)*10)/10).toFixed(1)+' 秒';return i?'<small>'+str+'</small>':str}).join(''):''

 let n=names[me],dest=['西側接翼','南側接翼','北偏東放扇形','正西放扇形','南偏東放扇形','東側分攤','東側分攤','東側分攤'][me]

 let [until,name,hint]=[
 [37,'進軍的三重奏','巴哈讀條 4 秒。全員往場中央集合，準備找王。'],
 [39.1,'三王起飛','留在場中，準備轉動鏡頭。'],
 [40.3,'尋找巴哈','看外圈，找出三王中間的巴哈。'],
 [45.4,'四四散開','面向巴哈，左雙塔、右奈爾。你站'+['左二','左三','左一','左四','右四','右一','右二','右三'][me]+'，先貼場邊。俯衝後'+bend+'。'],
 [46,'準備躲旋風','貼邊等旋風鎖定，接著'+bend+'。'],
 [48.5,'躲開旋風',bend+'，避開原站位。等橘圈出現再往內。'],
 [49.5,'大圈放外','離開橘圈，與隊友保持 5 碼以上距離。'],
 [51.8,'靠中群補','避開橘圈再靠中。'+(me<2?'準備穿過綠線。':'準備到'+dest+'。')],
 [53.5,'雙坦接線與白環',me<2?(owners[me]===me?'已接到線，準備移到'+dest+'。':'穿過巴哈與 '+names[links[me]]+' 的綠線。'):'三名 DD 疊在東側。你要到'+dest+'。'],
 [55.8,'大地搖動',dest+'。補師等 90° 扇形判定後立刻離開汙泥。'],
 [59.1,'風暴之翼',me===3?'從 MT 北邊繞向東側，離開雙坦範圍。':me<2?(owners[me]===me?dest+'，遠離隊友。':'尚未接線，立刻穿過綠線。'):'離開汙泥，遠離雙坦 5 碼以上。'],
 [59.5,'結算','風暴之翼已結算。'],
 [60,'演練結束',auto?'示範完成。按開始練習，換你操作。':'本段未偵測到失誤。']].find(a=>a[0]>t)
 let casting=t<37||help&&t>=41.4&&t<45.4,remain=(t<37?37:45.4)-t
 $('cast').hidden=!casting||!!death
 $('spell').textContent=(t<37?'進軍的三重奏':'三王俯衝')+'　'+remain.toFixed(1)+' s'
 $('fill').style.width=100*clamp(1-remain/4)+'%'
 $('death').hidden=!death
 $('who').textContent=(auto?'示範':'操作')+'　'+n;$('clock').textContent='0:'+t.toFixed(1);$('cue').textContent=t<59.5?'本階段剩 '+(until-t).toFixed(1)+' 秒':'完成';$('title').textContent=name;$('hint').textContent=hint;$('track').value=t;$('timer').textContent='0:33 → 0:59.5';$('go').textContent=run?'暫停':t>=59.5?'開始練習':auto?'繼續示範':t===33?'開始練習':'繼續';$('demo').textContent=auto?'退出示範':'示範'
 if(!help&&t<59.5){
  $('cue').textContent='實戰模式'
  $('title').textContent='進軍的三重奏'
  $('hint').textContent=ready?'觀察三王與隊友動作。開啟提示模式可看迴轉路線、範圍和判定倒數。':'觀察場邊三王與隊友動作。場標固定在原位，不會跟著巴哈旋轉。'
 }
 if(death){$('title').textContent='練習失敗';$('cue').textContent='死亡　·　'+name;$('hint').textContent='移動已鎖定。按 R 重試同一組，或按重抽更換點名。';$('go').textContent='重新練習'}
 Array.from($('roles').children).forEach((b,i)=>{b.className=i===me?'on':'';b.style.color=i===me?'':colors[i]})
}
;['北','東北','東','東南','南','西南','西','西北'].forEach((n,i)=>$('north').add(new Option('巴哈 · '+n,i)))
$('north').onchange=randomize
function recenter(){yaw=t<40.3?(me===0?pi:0):ang;pitch=.48;wanted=235;setMode(false)}
