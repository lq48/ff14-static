// Positions in metres, north positive. Convert only at the shared scene boundary.
const ids=names.map((_,i)=>i),idx=r=>names.indexOf(r),O=[0,0],A=[0,8],S=[0,-9.35],E=[8,4],N=[0,4]
const steps=[[30.8,'台詞一'],[39.8,'一火'],[51.8,'二火'],[59.2,'台詞二'],[74,'三雷'],[82,'三火'],[92.7,'台詞三'],[102.4,'四火'],[122.1,'換坦']]
const half=n=>Math.round(n*2)/2
const fmt=seconds=>{
 const s=half(seconds)
 return [Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':')+(Number.isInteger(s)?'':'.5')
}
const add=(a,b)=>a.map((x,i)=>x+b[i]),disk=(r,a)=>[r*Math.sin(a),r*Math.cos(a)]
let data,r,checkpoint=30.8,circles,boss,jumpPos,modelBoss,phase1,phase2,stackTarget,sequence,party,swapped,impact,quiet=false,wipe=false,cleanse=null
const path=(i,s)=>{
 const p=route[i],k=p.findIndex(a=>a[0]>s)
 if(k<1)return p[k<0?p.length-1:0][1]
 const [t0,a]=p[k-1],[t1,b]=p[k]
 return mix(a,b,clamp((s-t0)/(t1-t0)))
}
const circleMarks={'3':S,'4':O,A,'2':E}
const whiteOrder=steel=>steel?['3','A','4']:['4','A','2']
function configureCircles(){
 r.orders=[['3','4'],whiteOrder(phase2===9915),whiteOrder(r.marker===3)]
 const labels=r.orders.flat()
 const locks=data.events.filter(e=>e.aid===9930||e.name.startsWith('小白圈生效'))
 locks.forEach((e,i)=>{
  const k=Math.floor(i/3),mark=labels[k],next=labels[k+1]
  e.name=e.name.split(' ·')[0]+' · '+mark
  if(i%3===0){
   const last=k===1||k===4||k===7
   e.action=(k===5?'首圈跟到 '+r.bait+'，以實際落點為準。':'在 '+mark+' 定位。')+
    (last?'離開大圈。':'往 '+next+' 放下一圈。')+(k===3||k===6?'6 秒死宣先回踩 '+labels[k-1]+'。':'')
  }
 })
 const at=t=>data.events.find(e=>e.t===t)
 const [,two,three]=r.orders[1]
 at(75.1).action=r.pair[2].map(name=>name+(name===r.doom[1][1]?' 先踩 '+two+' 再放雷。':name===r.doom[1][2]?' 先放雷再踩 '+three+'。':' 外放雷，避開踩圈動線。')).join(' ')
 at(80.3).action=r.doom[1][2]+' 等小圈生效再踩 '+three+'。'+r.fires[1]+' 不吃三火。'
 at(107.5).action='兩雷從外側繞回 '+r.orders[2][1]+'，避開第一個大圈。'
}
function schedule(){
 const steel=r.marker===3, [first,second,third]=r.orders[2].map(mark=>circleMarks[mark])
 const f=idx(r.fires[1]),ringCentre=add(first,r.shift)
 const oct=i=>add(N,disk(4.05,data.clockwiseFromNorth.indexOf(names[i])*pi/4))
 jumpPos=yd(oct(idx(r.jump)))
 route=ids.map(i=>{
  const frames=[],put=(at,v)=>frames.push([at,yd(v)]),stay=(a,b,v)=>{put(a,v);put(b,v)}
  const role=names[i],side=r.pair.map(p=>p.indexOf(role)),doom=r.doom.map(p=>p.indexOf(role))
  const jitter=disk(.48,i*pi/4),near=p=>add(p,jitter)
  put(30.8,near(O))
  stay(32.3,36.02,side[0]<0?near(O):[side[0]?3.8:-3.8,6])
  stay(39,39.83,near(S));stay(41.58,43.93,near(O))
  if(doom[0]===0){put(45.56,S);put(47.05,[-4,-6]);put(49.9,near(O))}
  else {put(45.4,near(A));put(doom[0]===1?47.1:48.68,near(A));put(doom[0]===1?48.6:50.25,near(O))}
  put(51.8,near(O))
  if(i===f)stay(53.4,61.03,A)
  else if(side[1]>=0){put(55.9,near(O));stay(57.3,61.03,[side[1]?7:-7,-2])}
  else put(61.03,near(O))
  stay(62.6,64.35,near(O))
  const away=i===f?[0,6.4]:near(O)
  if(phase2===9915){
   stay(66.1,68.12,near(S))
   // 鋼鐵 3 → A → 4。6 秒先跟到 A，再回 3 踩圈。
   stay(71.1,72.34,near(A))
   const sign=side[2]===1?1:-1
   if(doom[1]===0)put(75.14,S)
   stay(76.45,76.55,near(O))
   if(doom[1]===1)put(78.12,A)
   if(side[2]>=0)stay(79.8,80.32,[sign*7,doom[1]===1?8:0])
   else if(doom[1]!==1)stay(78,80.32,[0,-5.7])
   if(doom[1]===2)put(81.65,O)
   else if(side[2]>=0)put(81.65,[sign*3,0])
   else put(81.65,doom[1]===1?[0,3]:[0,-3])
  }else{
   put(68.12,near(O))
   stay(69.8,72.34,near(A))
   if(doom[1]===0){put(73.92,[0,-.3]);put(75,[4.5,0]);put(76.47,[7,3.9])}
   put(76.55,near(E))
   if(doom[1]===1)put(78.12,A)
   if(side[2]>=0){
    let dest=doom[1]===2?[9.5,-1.4]:doom[1]===1?[side[2]?7:-7,8.3]:
     side[2]&&r.doom[1][2]!==r.pair[2][0]?[8,-5]:[-7,-2]
    if(doom[1]===1&&side[2]===1&&r.doom[1][2]===r.pair[2][0])dest=[-7,7]
    stay(80,80.32,dest)
   }else if(doom[1]===2)stay(78,79.55,[4,-.5])
   else put(79.97,near(O))
   if(doom[1]===2)put(81.45,E)
  }
  put(83.26,away);put(83.36,away)
  stay(85.5,97.92,oct(i))
  const landing=oct(idx(r.jump))
  const inPos=dist(landing)>4.8?mix(landing,O,4.8/dist(landing)):O
  // 落地後直奔 3。最南的八方位置也要讓 3 號全員在鋼鐵外。
  stay(100.94,101.04,steel?near(S):near(inPos))
  const bait=add(ringCentre,disk(.62,i*pi/4))
  stay(103.25,104.72,bait)
  if(side[3]>=0){
   const sign=side[3]?1:-1
   put(106.15,add(first,[sign*7,0]))
   put(107.53,add(second,[sign*6.5,steel?-5:-2]))
  }
  stay(108.8,108.93,near(second))
  if(steel){
   if(doom[2]===0)put(111.73,ringCentre)
   stay(112.98,113.04,near(third))
   if(doom[2]===1)put(114.7,second)
   else stay(114.6,116.12,[0,-5.7])
  }else if(doom[2]===0){
   put(110.96,ringCentre)
   put(112.08,add(first,[-4,2]))
   put(114.45,add(second,[-4,1]))
  }else{
   stay(110.65,113.04,near(third))
   if(doom[2]===1)put(114.7,second)
   else stay(115.35,116.1,near(O))
  }
  if(doom[2]===2)put(117.83,third)
  put(120,near(O));put(131.3,near(O))
  return frames
 })
 circles=r.orders.flat().map(label=>circleMarks[label]).map((goal,k)=>{
  const {lock,hit,open}=wings[k]
  const owner=r.baits[k],slot=[0,1,0,1,2,0,1,2][k],round=k<2?0:k<5?1:2
  return {lock,hit,open,owner,goal:yd(goal),target:idx(r.doom[round][slot]),point:path(owner,lock),used:false}
 })
}
const dialogue={
 6492:'月光啊！照亮鐵血霸道！',
 6493:'月光啊！用你的炙熱燒盡敵人！',
 6494:'被炙熱灼燒過的軌跡，乃成鐵血霸道！',
 6495:'炙熱燃燒！給予我月亮的祝福！',
 6496:'我降臨於此，征戰鐵血霸道！',
 6497:'我降臨於此，對月長嘯！'
}
// Median first-hit to Chariot action interval in local replays (5, 4, 4 samples).
const steelDelay={6492:3.075,6494:3.069,6496:3.080}
let quotes
function configureQuotes(){
 const at=time=>data.events.find(e=>e.t===time)
 quotes=[
  [phase1===9915?6492:6493,30.9,36,39.1,phase1],
  [phase2===9915?6494:6495,59.2,64.3,67.4,phase2],
  [r.id,92.7,97.9,101,at(101).aid]
 ].map(([id,start,first,last,aid])=>{
  const second=at(last)
  second.aid=aid
  second.name=({9915:'鋼鐵',9916:'月環',9917:'熱離子光束'})[aid]
  if(aid===9915)second.t=first+steelDelay[id]
  return {id,start,first:at(first),second}
 })
}
// Local replay medians, measured from status, tether, cast or action respectively.
const cleanseRadius=1
let wings,fireTimes,thunderTimes
function calibrate(){
 const plus=(a,b)=>Math.round((a+b)*1000)/1000
 const actions=id=>data.events.filter(e=>e.aid===id)
 function impacts(id,match,delay){
  const statuses=data.statuses.filter(match)
  const starts=[...new Set(statuses.map(s=>s.start))].sort((a,b)=>a-b)
  return actions(id).map((e,i)=>{
   const old=e.t
   e.t=plus(starts[i],delay)
   for(const s of statuses)if(s.start===starts[i])s.end=e.t
   for(const s of data.statuses)if(s.sid===464||s.sid===465){
    if(s.start===old)s.start=e.t
    if(s.end===old)s.end=e.t
   }
   return e.t
  })
 }
 thunderTimes=impacts(9928,s=>s.sid===466,5.064)
 fireTimes=impacts(9925,s=>s.label==='火線',5.111)
 for(const e of actions(9929)){
  const start=plus(e.t,1.026)
  for(const s of data.statuses)if(s.sid===210&&s.start===e.t){
   s.start=start;s.expires=plus(s.expires,1.026)
  }
  e.t=start
 }
 const casts=actions(9930),spawns=data.events.filter(e=>e.name.startsWith('小白圈生效'))
 wings=casts.filter((_,i)=>i%2===0).map(({t:lock},i)=>{
  const hit=casts[2*i+1].t=plus(lock,2.990)
  const open=spawns[i].t=plus(hit,1.023)
  return {lock,hit,open}
 })
 data.events.sort((a,b)=>a.t-b.t)
}
function randomize(){
 data=generate(base,$('preset').value,names[me],$('branch').value)
 r=data.run;phase1=pick([9915,9917],1)[0];phase2=Number($('branch2').value)||pick([9915,9916],1)[0];stackTarget=pick(ids,1)[0]
 configureQuotes()
 configureCircles()
 calibrate()
 r.shift=disk(.45+Math.random()*.38,Math.random()*tau)
 r.baits=Array.from({length:8},()=>pick(ids,1)[0]);if(phase2===9915)r.baits[4]=pick(ids.filter(i=>i!==idx(r.doom[1][0])),1)[0]
 r.baits[5]=idx(r.bait);r.baits[7]=pick(ids.filter(i=>i!==idx(r.doom[2][0])),1)[0]
 reset(base.practice.modes[r.mode][2])
}
function reset(s,newAttempt=true){
 stopEffects();keys.clear();run=auto=false;ready=true;death=null;fall=0;flight=[0,0];errors=[];impact=[]
 if(newAttempt){sprintLeft=sprintCD=0}
 checkpoint=Math.min(practice.end,Math.max(practice.start,s));t=practice.start
 wipe=false;cleanse=null;swapped=false;boss=yd(N);schedule()
 actors.forEach(g=>{g.rotation.z=0;g.userData.prev=null})
 party=ids.map(()=>({hp:100,element:0,doom:null,thunder:0,line:0,until:0}))
 pos=ids.map(i=>path(i,t));sequence=0;quiet=true
 resolve()
 // Rebuild checkpoints by playing the same mechanics on the reference route.
 while(t<checkpoint-1e-7&&!death)advance(Math.min(.05,checkpoint-t),true)
 quiet=false;impact=[];$('log').textContent=death||'';revision++;update()
}
function recenter(){yaw=0;resetCamera()}
function swap(){
 if(!run||death||auto||me>1||t<122.1||t>=126.1)return
 swapped=true;revision++
}
function lose(msg,origin,metres){
 if(!death){fail(msg,origin,metres);party[me].hp=0}
}
function hit(i,amount){party[i].hp=Math.max(1,party[i].hp-amount)}
// The preview, impact and damage check share the same radii in metres.
const naelAreas={
 9915:{inner:0,outer:8.55,color:'#ff9159'},
 9916:{inner:6,outer:22,color:'#b6a4ff'}
}
function pulse(p,size,col,sfx=0,area=null){
 if(quiet)return
 impact.push({p,size,col,at:t,area})
 if(sfx>=0)sound(sfx,1,.46)
}
function resolve(){
 while(sequence<data.events.length&&data.events[sequence].t<=t+1e-7&&!death){
  const e=data.events[sequence++],a=e.t
  if(e.kind==='sample')continue
  if(e.tetherId)party[idx(r.fires[[36.7,51.8,78.2,99.3].indexOf(a)])].line=data.statuses.find(s=>s.start===a&&s.label==='火線').end
  if(e.aid===9927)for(let s of data.statuses.filter(s=>s.start===a&&s.sid===466))party[idx(s.role)].thunder=s.end
  if(e.aid===9929)for(let s of data.statuses.filter(s=>s.start===a&&s.sid===210))party[idx(s.role)].doom=s
  if(e.aid===9928){
   for(let i of ids.filter(j=>party[j].thunder===a)){
    pulse(pos[i],5,'#cb96ff',2)
    for(let j of ids)if(i!==j&&dist(pos[i],pos[j])<=5*unit){
     if(i===me||j===me)lose(names[i]+' 的雷波及 '+names[j]+'，需要離開 5 米。')
    }
    party[i].thunder=0
   }
  }
  if(e.aid===9926||e.aid===9925){
   const ice=e.aid===9926,owner=ice?idx(e.hits[0]):party.findIndex(p=>p.line===a)
   const targets=ice?[owner]:ids.filter(i=>dist(pos[i],pos[owner])<=4*unit)
   pulse(pos[owner],ice?1.1:4,ice?'#87dcff':'#ff8533',ice?-1:1)
   if(!ice)party[owner].line=0
   for(const i of targets){
    const p=party[i],kind=ice?465:464
    if(p.element===kind)lose(names[i]+' 重複吃到'+(ice?'冰':'火')+'，未抵銷元素。')
    p.element=p.element?0:kind;p.until=a+60;hit(i,ice?9:18)
   }
   if(!ice){
    const expected=e.hits.includes(names[me])
    if(expected!==targets.includes(me))lose(expected?'漏吃火球，請在火線目標 4 米內。':'這次應離開火球範圍。')
    if(owner===me&&targets.length!==e.hits.length)lose('火球命中 '+targets.length+' 人，團版需 '+e.hits.length+' 人。')
   }
  }
  if(e.aid===9909){hit(0,17);pulse(pos[0],1.4,'#ffb378',3)}
  if(a===97.9){
   const victim=idx(r.jump);boss=pos[victim].slice();hit(victim,12);pulse(boss,3,'#f48d79',4)
   for(const i of ids)if(i!==victim&&dist(pos[i],boss)<=3*unit&&(i===me||victim===me))lose('凶鳥衝落點撞到 '+names[i]+'，八方需相隔超過 3 米。',i===me?boss:null)
  }
  const spell=e.aid
  const area=naelAreas[spell]
  if(area){
   const d=dist(pos[me],boss)/unit
   pulse(boss,area.outer,area.color,4,area)
   if(d>=area.inner&&d<=area.outer){
    // Approximate displacement 2.6 s after impact (median of 19 replay hits).
    if(spell===9915)lose('鋼鐵命中，被擊飛。離奈爾約 '+half(d)+' 米，請退到離王至少 9 米。',boss,20.6)
    else lose('月環命中。離奈爾約 '+half(d)+' 米，請進到王心 '+area.inner+' 米內。')
   }
  }
  if(spell===9917){
   const center=pos[stackTarget]
   pulse(center,4,'#ffcd6c',1)
   if(ids.some(i=>dist(center,pos[i])>4*unit))lose('熱離子光束未八人分攤，請緊貼隊伍。')
   ids.forEach(i=>hit(i,26))
  }
  if(a===126.1){
   if(!swapped&&me<2&&!auto&&!quiet)lose('尖喙讀條期間未完成換坦。按 '+$('swap').dataset.key+' 交接仇恨。')
   swapped=true;hit(0,56);pulse(pos[0],2,'#ffaa76',3)
  }
 }
}

function advance(dt,reference){
 const prev=t;t=Math.min(practice.end,Math.round((t+dt)*1e8)/1e8)
 for(let i of ids){
  pos[i]=reference||i!==me?path(i,t):walk(pos[i],dt)
  party[i].hp=Math.min(100,party[i].hp+dt*8)
 }
 if((reference||me>1)&&t>=123.35)swapped=true
 for(const c of circles){
  if(prev<c.lock&&t>=c.lock){
   c.point=pos[c.owner].slice()
   {
    const arrival=[45.56,48.6,phase2===9915?75.14:73.92,78.12,phase2===9915?81.65:81.45,r.marker===3?111.73:110.96,114.7,117.83][circles.indexOf(c)]
    const frame=route[c.target].find(f=>f[0]===arrival)
    if(frame)frame[1]=c.point
   }
  }
  if(prev<c.hit&&t>=c.hit){
   pulse(c.point,4,'#ebf7ff',2)
   if(dist(pos[me],c.point)<=4*unit)lose('被大白圈命中。定位後先離開，等爆炸後再踩小圈。')
  }
 }
 resolve()
 for(const c of circles){
  if(c.used||t<c.open||death)continue
  const near=i=>dist(pos[i],c.point)<=unit*cleanseRadius
  const wrong=ids.find(i=>i!==c.target&&near(i))
  if(wrong!==undefined){
   c.used=wipe=true
   lose(names[wrong]+' 誤踩了 '+names[c.target]+' 的小白圈。')
   party.forEach(p=>p.hp=0)
   break
  }
  if(near(c.target)&&party[c.target].doom){
   c.used=true
   party[c.target].doom=null
   if(!quiet)cleanse={at:t,point:c.point,role:c.target}
  }
 }
 for(const p of party)if(p.doom&&t>=p.doom.expires)lose(p.doom.role+' 死亡宣告到期，沒有及時踩到小白圈。')
 if(!reference&&dist(pos[me])>=299.99)lose('碰到場地邊界。')
 if(t>=practice.end){run=ready=false;keys.clear()}
}
function tick(dt){
 // Sample movement at impact, even when a frame straddles the event.
 const next=data.events[sequence]
 if(next&&next.t>t&&next.t<t+dt){
  const before=next.t-t
  advance(before,auto);stepSprint(before)
  if(death)return
  dt-=before
 }
 advance(dt,auto);stepSprint(dt)
}
