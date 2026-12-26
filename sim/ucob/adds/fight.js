// P4. Positions use the guide's 300-unit arena. Seconds relative to adds returning.
const ids=names.map((_,i)=>i),O=[0,0],A=[0,114],north=[0,240],pads=waymarks.slice(1,4).map(m=>m.position)
const steps=[[0,'雙王回場'],[7,'地火 Ⅰ'],[17.5,'撞球 Ⅰ'],[27,'台詞 Ⅰ'],[39,'旋風 Ⅰ'],[56,'換坦 Ⅰ'],[69,'地火 Ⅱ'],[80.5,'撞球 Ⅱ'],[90,'台詞 Ⅱ'],[102,'旋風 Ⅱ'],[113,'換坦 Ⅱ'],[125,'核爆']]
const lines=['我自月而來降臨於此，踏過炙熱之地！','我自月而來攜鋼鐵降臨於此！','鋼鐵成為我降臨於此的燃燒之劍！','鋼鐵燃燒吧！成為我降臨於此的刀劍吧！']
const words=['月環','鋼鐵','凶鳥衝','熱離子光束'],sequences=[[0,2,3],[0,1,2],[1,2,3],[1,3,2]]
const windows=[[57.3,61.3,'交換雙王'],[114.1,118.1,'交換雙王']]
const stepsAt=s=>s>=63?63:0
const near=(p,q,r)=>dist(p,q)<=unit*r,round=n=>Math.round(n*1e6)/1e6
const interpolate=(a,b,s,x,y)=>mix(a,b,clamp((s-x)/(y-x)))
const idle=[[-62,159],[22,181],[-62,36],[0,12],[62,36],[-111,108],[111,108],[-37,-16]]
const spread4=[[-47,71],[47,71],O,[66,-78],[141,0],[-140,38],[140,77],[-72,-78]]
const stack4=[[-10,16],[10,16],O,[14,-10],[20,5],[-21,5],[-14,-10],[0,-20]]
const flank=[[-31,221],[31,221],[-231,-78],[135,-164],[230,-78],[-62,194],[62,194],[-128,-168]]
const wide=[[-75,160],[75,160],[-76,-27],[116,-159],[203,-42],[-211,81],[207,135],[-129,-156]]
let checkpoint=0,events,casts,tracks,quotes,targets,pools,wind,balls,flashes,swaps,dragged,dive,aimed
function makeTracks(){
 tracks=ids.map(()=>[])
 const add=(s,ps,rev=false)=>ids.forEach(i=>tracks[i].push([round(s),ps[rev&&i<2?1-i:i]]))
 add(0,[[-58,206],[56,206],[-62,36],[73,-127],[62,36],[-111,108],[111,108],[-73,-127]])
 const opening=[[-92,152],[0,194],...idle.slice(2)]
 add(4,opening);add(7.5,opening)
 for(const d of [0,63]){
  const rev=d>0,q=sequences[quotes[+rev]],at=(s,ps)=>add(s+d,ps,rev)
  if(rev)at(7.5,idle)
  for(let j=0;j<5;j++){
   const a=1.12-.30*j
   const p=(j||rev?idle:opening).slice()
   p[3]=[Math.sin(a)*279,-Math.cos(a)*279]
   at(11.5+j*1.2,p)
  }
  at(17.6,idle.map((p,i)=>i===3?[-102,-227]:p))
  at(19,idle.map((p,i)=>i===3?[-42,-125]:i===7?[-68,-85]:p))
  const ball=[[-32,198],[32,198],[-253,3],[116,-148],[253,3],pads[0],pads[1],[-74,-132]]
  at(22.3,ball);at(23.55,ball)
  at(25.15,[[-63,249],[63,249],[-240,-86],[184,-153],[240,-86],[-187,89],[187,89],pads[2]])
  at(26.65,[[-63,249],[63,249],[-240,-86],[184,-153],[240,-86],[-187,89],[187,89],pads[2]])
  q.forEach((key,j)=>{
   const p=key===0?flank:key===1?spread4.map((pt,i)=>[2,3,4,7].includes(i)?flank[i]:pt):key===2?spread4:stack4
   at(j?32.25+3.1*j:30,p);at(32.5+3.1*j,p)
  })
  at(41,spread4);at(42.8,wide);at(44.1,wide);at(47.5,stack4)
  at(rev?49:53.1,stack4);at(rev?51.1:55.5,idle);at(rev?51.11:57.3,idle)
  add(rev?118.1:61.3,idle,!rev)
  if(rev){add(122,stack4);add(130.2,stack4)}else add(65.4,idle,true)
 }
}
function path(i,s){
 const list=tracks[i],j=list.findIndex(x=>x[0]>=s)
 if(j<=0)return list[j<0?list.length-1:0][1]
 const [a,p]=list[j-1],[b,q]=list[j]
 return interpolate(p,q,s,a,b)
}
function plan(){
 events=[];casts=[]
 const hit=(at,type,name,k)=>events.push({at:round(at),type,name,k})
 const cast=(end,len,name)=>casts.push([round(end-len),end,name])
 for(const d of [0,63]){
  const start=d?65.4:8.2
  for(let j=0;j<5;j++){
   hit(start+j*.8,'claw',j?'巴哈姆特之爪 '+(j+1):'垂直下落 ＋ 巴哈姆特之爪',j)
   hit(d+11.5+j*1.2,'fire','液體地獄 '+(j+1)+'/5',j)
  }
  cast(d+20.5,3,'魔力煉成');hit(d+20.5,'hatch','魔力煉成')
  for(const s of [25,42.3]){
   cast(round(d+s-.3),2,'旋風')
   // Roll separately per cast. Replays reuse the targets but capture fresh positions.
   hit(d+s-1.1,'snapshot','旋風鎖位',pick(ids,4));hit(d+s,'wind','旋風生成')
  }
  hit(d+27.4,'speech','奈爾台詞')
  sequences[quotes[+!!d]].forEach((k,j)=>hit(d+32.5+j*3.1,'quote',words[k],k))
  const m=d?130.2:53.1
  cast(m,5,'百萬核爆');hit(m,'mega','百萬核爆')
 }
 windows.forEach(([a,b,n],i)=>{cast(b,4,'死刑 ＋ 凶鳥尖喙');hit(b,'swap',n,i)})
 events.sort((a,b)=>a.at-b.at)
}
function randomize(){
 const choice=(id,n)=>+$(id).value<0?Math.floor(Math.random()*n):+$(id).value
 const q=choice('quote',4)
 quotes=[q,(q<2?2:0)+choice('lastHit',2)];targets=[pick(ids,2),pick(ids,2)]
 makeTracks();plan();reset(checkpoint);recenter()
}
for(const id of ['quote','lastHit'])$(id).onchange=()=>{randomize();$(id).blur()}
function recenter(){yaw=dist(pos[me])>80?Math.atan2(-pos[me][0],-pos[me][1]):0;resetCamera()}
function reset(s){
 stopEffects();keys.clear();death=null;fall=0;flight=[0,0];errors=[];ready=true;auto=run=false
 sprintCD=sprintLeft=0;checkpoint=s;swaps=[];pools=[];balls=[];flashes=[];wind=[];dive=null;dragged=north;aimed=[]
 actors.forEach(g=>{g.rotation.z=0;g.userData.prev=null})
 // Reconstruct live puddles, snapshots and homing balls when seeking.
 t=s>=63?63:0;pos=ids.map(i=>path(i,t))
 for(const e of events){
  if(e.at<=t||e.at>s)continue
  advanceReplay(e.at);resolve(e,true)
 }
 advanceReplay(s);$('log').textContent='';revision++;update()
}
function advanceReplay(s){
 while(t<s){
  const dt=Math.min(s-t,balls.length ? .012 : s-t)
  t=Math.min(s,t+dt);pos=ids.map(i=>path(i,t));moveBalls(dt,true)
 }
}
function swap(){
 const i=windows.findIndex(([a,b])=>t>=a&&t<b)
 if(i<0||me>1||!run||auto||death)return
 swaps[i]=true;revision++;sound(2,1.2,.5)
}
function burst(p,r,c,inner=0){flashes.push({p,r,c,inner,at:t})}
function boss(i){
 const d=stepsAt(t),s=t-d
 if(i===1)return [0,394]
 const home=i?[ -45,124]:A
 if(t<4)return interpolate(i?[-60,114]:[36,114],i?[-63,114]:A,t,0,4)
 if(i&&t<12.7)return interpolate([-63,114],home,t,11.5,12.7)
 if(s<20.5)return home
 const end=i?dragged:[53,225]
 if(s<27.4)return interpolate(home,i?north:end,s,20.5,26)
 const p=i&&dive?interpolate(end,dive.p,t,dive.at,dive.at+.26):end
 return interpolate(p,home,s,43,48)
}
function moveBalls(dt,replay){
 for(const b of balls){
  // Guide demonstration: upper pads at 23.4, south at 25.6. Estimated launch lag and speed.
  const travel=clamp((t-b.at-(b.i===7?0:.42))/dt)*dt
  const target=pos[b.i],r=dist(target,b.p)
  b.p=mix(b.p,target,clamp(travel*50.4/(r||.001)))
  const j=pos.findIndex(p=>near(p,b.p,1))
  if(j<0)continue
  b.done=true;burst(b.p,8,'#cd8bff')
  if(replay)continue
  sound(0,.8,.5)
  if(j!==b.i)return fail(names[j]+' 誤撞 '+names[b.i]+' 的黑球，避開球路。')
  if(!near(pos[j],pads[j-5],2))return fail(names[j]+' 在拘束器外撞球。'+(j===7?'先帶走旋風，再進 3。':'站進 '+(j-4)+' 號中心接球。'))
  const clip=ids.find(i=>i!==j&&near(pos[i],b.p,8))
  if(clip!==undefined)return fail(names[clip]+' 被 '+names[j]+' 的黑球波及，離爆點超過 8 米。')
 }
 balls=balls.filter(b=>!b.done)
 if(!replay&&balls.some(b=>t>b.at+7))fail('黑球未在拘束器處理。')
}
function resolve({type,k},replay=false){
 const second=t>=63,n=+second
 const lose=(...a)=>{if(!replay)fail(...a)}
 if(!replay&&type!=='snapshot')sound(type==='wind'?0:type==='speech'?2:1,type==='claw'?1.3:.9,.38)
 if(type==='claw'){
  const p=pos[n] // Nael targets MT first, ST after the first swap
  burst(p,1.35,'#ff5f7e')
  if(!k){
   dive=null;dragged=north
   const who=second?0:1,b=pos[who],a=Math.atan2(b[0],b[1]-114)
   flashes.push({p:A,r:12,c:'#ff894f',at:t,angle:a})
   const j=ids.find(i=>i!==who&&near(pos[i],A,12)&&Math.cos(Math.atan2(pos[i][0],pos[i][1]-114)-a)>=.5)
   if(j!==undefined)lose('垂直下落掃到 '+names[j]+'。'+names[who]+' 將雙塔正面朝北。')
  }
 }
 if(type==='fire'){
  const j=ids.reduce((a,b)=>dist(pos[a],A)>dist(pos[b],A)?a:b)
  pools.push({at:t,p:pos[j]})
  if(j!==3)lose(names[j]+' 搶到地火。H2 往東南外圈，其他人靠內。')
 }
 if(type==='hatch')balls=[5,6,7].map(i=>({i,p:A,at:t}))
 if(type==='snapshot')aimed=k.map(i=>pos[i])
 if(type==='wind')wind=aimed.map(p=>({p,at:t}))
 if(type==='speech'){
  const tank=pos[n]
  dragged=dist(tank,north)<70?north:mix(north,tank,.85)
 }
 if(type==='quote'){
  const p=dragged
  if(k<2){
   burst(p,k?8.55:22,'#ff723e',k?0:6)
   const i=ids.find(i=>k?near(pos[i],p,8.55):!near(pos[i],p,6)&&near(pos[i],p,22))
   if(i!==undefined)lose(names[i]+(k?' 吃到鋼鐵，離奈爾超過 8.55 米。':' 吃到月環，進 6 米內或退到 22 米外。'),k?p:null)
  }else{
   const j=targets[n][k-2],target=pos[j]
   if(k===2){
    dive={p:target,at:t};burst(target,3,'#ff5666')
    const i=ids.find(i=>i!==j&&near(pos[i],target,3))
    if(i!==undefined)lose(names[j]+' 的凶鳥衝波及 '+names[i]+'，散開保持 3 米以上。',target)
   }else{
    burst(target,4,'#ffca65')
    const count=pos.filter(p=>near(p,target,4)).length
    if(count<8)lose('熱離子光束只有 '+count+' 人分攤。八人在 4 號貼緊。')
   }
  }
 }
 if(type==='swap'){
  if(!replay&&!auto&&me<2&&!swaps[k])lose('死刑與尖喙讀條內沒有換坦。')
  swaps[k]=true
  for(const p of pos.slice(0,2))burst(p,2,'#ff5666')
 }
 if(type==='mega')burst(O,21,'#ffda99')
}
function tick(dt){
 const next=events.find(e=>e.at>t+1e-8),prev=t
 t=Math.min(practice.end,round(t+dt),next?.at??Infinity)
 const elapsed=t-prev
 pos=ids.map(i=>auto||i!==me?path(i,t):walk(pos[i],elapsed));stepSprint(elapsed)
 if(dist(pos[me])>=299.999)return fail('碰到場地邊界。沿牆移動時留一步。')
 moveBalls(elapsed,false)
 if(death)return
 if(next&&t===next.at)resolve(next)
 if(death)return
 for(const {p,at} of pools)if(t>=at+1.3&&t<at+11){
  const i=pos.findIndex(q=>near(p,q,6))
  if(i>=0)return fail(names[i]+' 踩到液體地獄。落火後持續移動，避開已生效的火圈。')
 }
 for(const {p,at} of wind)if(t<at+2.5){
  const i=pos.findIndex(q=>near(p,q,1.25))
  if(i>=0)return fail(names[i]+' 踩進旋風。讀條後半保持移動，不要折返。',p)
 }
 if(t>=practice.end){run=ready=false;keys.clear()}
 else if(dt-elapsed>1e-6)tick(dt-elapsed)
}
