// P3-6. Time zero is 298.4 in the team's positioning drill.
// Nael, five drakes in dive order, Bahamut, Twintania. North is positive Y.
const formations=[[[195,-195],[199,199],[-199,199],[-281,0],[-199,-199],[0,-281],[276,0],[0,276]],[[-276,0],[199,199],[281,0],[199,-199],[0,-281],[-199,-199],[-195,195],[0,276]],[[-276,0],[199,199],[-199,199],[-199,-199],[0,-281],[199,-199],[276,0],[0,276]],[[195,-195],[199,199],[281,0],[0,-281],[-199,-199],[-281,0],[-195,195],[0,276]]]
const O=[0,0],ids=names.map((_,i)=>i),one=a=>pick(a,1)[0],degree=pi/180
const angle=p=>Math.atan2(p[0],p[1]),polar=(a,r)=>rot([0,r],a)
const fmt=practiceSeconds,inside=(p,q,m)=>dist(p,q)<=unit*m
const steps=[[0,'讀條'],[7.3,'找三王'],[12.4,'起跑'],[19.4,'五龍'],[29.4,'巴哈'],[35.5,'四塔']]
const call=[12.4,12.4,14.4,16.4,18.4,20.4,29.4,38.7]
const locks=[12.4,19.4,21.4,23.4,25.4,27.4,29.4,38.7]
const hits=[16.4,23.4,25.4,27.4,29.4,31.4,33.7,42.7]
const titles=['奈爾','第一龍','第二龍','第三龍','第四龍','第五龍','巴哈','雙塔尼亞']
const widths=[4,10,10,10,10,10,6,4]
const events=[[7.3,'三王現身'],[12.4,'第一組頭標'],[29.4,'巴哈紅標'],[35.5,'四塔'],[36.4,'白環點名'],[38.7,'雙塔綠標'],[41.5,'白環'],[43.5,'四塔判定'],[44,'旋風'],...hits.map((x,i)=>[x,titles[i]+'俯衝']),...locks.slice(1,6).map((x,i)=>[x,titles[i+1]+'鎖向'])].sort((a,b)=>a[0]-b[0])
const towers=[[-96,96],[96,96],[96,-96],[-96,-96]]
const slots=[[-122,122],[122,122],[122,-122],[-122,-122],[0,207],[207,0],[0,-207],[-207,0]]
const baitPoint=[-92,263],slotNames=['左上塔','右上塔','右下塔','左下塔','正前空位','右側空位','正後空位','左側空位']
let layout,turn,startDir,sources,order,spots,white,stack,twisters,whirls,bursts,lanes,checkpoint,lbAt
const choose=(id,n)=>+$(id).value<0?Math.floor(Math.random()*n):+$(id).value
for(const id of ['layout','order','twin','stack'])$(id).onchange=()=>{randomize();$(id).blur()}
function randomize(){
 layout=choose('layout',4);ang=choose('twin',4)*pi/2
 sources=formations[layout]
 turn=layout%2?1:-1
 startDir=angle(sources[6])+pi+(layout>=2?turn*pi/4:0)
 const others=ids.filter(i=>i!==me)
 order=pick(others,7);order.splice(choose('order',8),0,me)
 const w=+$('stack').value
 white=w===0?[me,...pick(others,3)]:pick(w===1?others:ids,4)
 stack=one(white);twisters=pick(ids,4)
 // Four random towers, three open positions, and a reserved lane for Twin.
 const bait=order[7]
 spots=pick(ids.filter(i=>i!==bait),7)
 spots.splice(4,0,bait)
 reset(0);recenter()
}
function path(i,s){
 if(s<=12.4)return O
 const outer=291
 const runTo=at=>polar(startDir+turn*unit*(6*Math.min(10.5,at-16.4)+7.8*Math.max(0,at-26.9))/outer,outer)
 if(s<16.4)return polar(startDir,outer*clamp((s-12.4)/3.6))
 if(s<29.4)return runTo(s)
 if(s<33.7)return mix(runTo(29.4),O,clamp((s-29.4)/3.4))
 const k=spots.indexOf(i),p=slots[k],bait=i===order[7]
 if(s<38.7)return mix(O,bait?baitPoint:p,clamp((s-(bait?33.7:35.5))/(bait?4.5:2.8)))
 if(s<42.7)return bait?mix(baitPoint,p,clamp((s-38.7)/2.7)):p
 const mid=k<4?towers[k]:polar(angle(p),238)
 if(s<43.5)return mix(p,mid,(s-42.7)/.8)
 return mix(mid,polar(angle(p),k<4?99:273),clamp((s-43.5)/.55))
}
function aim(k,p){
 const a=sources[k],target=dist(a,p)<.01?O:p
 const dir=angle([target[0]-a[0],target[1]-a[1]])
 return {a,dir,b:mix(a,target,unit*(k===6?64.2:widths[k]===10?52:63.96)/dist(a,target))}
}
function inLane(p,k){
 const {a,b,dir}=lanes[k], [x,y]=rot([p[0]-a[0],p[1]-a[1]],-dir)
 return y>=0&&y<=dist(a,b)&&Math.abs(x)<=unit*widths[k]
}
function reset(s,newAttempt=true){
 stopEffects();keys.clear();death=null;fall=0;flight=[0,0];errors=[];ready=true;auto=run=false
 if(newAttempt)sprintCD=sprintLeft=0
 t=checkpoint=s;bursts=[]
 lanes=locks.map((a,k)=>s>=a?aim(k,path(order[k],a)):null)
 whirls=s>=42.7?twisters.map(i=>path(i,42.7)):[]
 lbAt=s>35.5||s===35.5&&me!==0?35.5:null
 actors.forEach(g=>{g.rotation.z=0;g.userData.prev=null})
 pos=ids.map(i=>path(i,s));$('log').textContent='';revision++;update()
}
function recenter(){
 yaw=t<12.4?0:t<16.4?ang+startDir:t<29.4?ang+angle(pos[me])+turn*(pi/2+.12):t<33.7?ang+angle(pos[me])+pi:ang
 resetCamera()
}
function useLB(){
 if(run&&!auto&&!death&&me===0&&lbAt===null&&t>=29.4&&t<41.5){
  lbAt=t;revision++;sound(2,.75,.55)
 }
}
function flash(p,r,col){bursts.push({p,r,col,at:t})}
function resolve(at){
 if(call.includes(at)||at===36.4)sound(2,at===29.4?.8:1.26,.48)
 const lock=locks.indexOf(at)
 if(lock>=0)lanes[lock]=aim(lock,pos[order[lock]])
 if(at===35.5&&(auto||me!==0)){lbAt=t;sound(2,.75,.55)}
 if(at===41.5){
  sound(1,.7,.7);flash(pos[stack],5,'#ffefce')
  if(lbAt===null||at-lbAt<.9||at-lbAt>8)return fail('白環未受坦 LB3 保護。MT 在四塔出現時施放，其他人保持分散。')
  const clipped=ids.find(i=>i!==stack&&inside(pos[i],pos[stack],5))
  if(clipped!==undefined)return fail(names[stack]+' 的白環波及 '+names[clipped]+'。請離開白環落點 5 米。')
 }
 const k=hits.indexOf(at)
 if(k>=0){
  sound(4,k===6?.65:1.12,.62)
  if(k===7)whirls=twisters.map(i=>pos[i].slice())
  if(inLane(pos[me],k))return fail('被'+titles[k]+'俯衝命中。'+(k===0?'頭標一出就直跑，等奈爾通過再轉。':k===6?'紅標一出就切回場中。':k===7?'綠標出現後立刻離開衝線。':'沿外圈持續移動，注意綠標消失時的鎖向。'))
  if(order[k]===me&&ids.some(i=>inLane(pos[i],k)))return fail(titles[k]+'的引導掃到隊友。'+(k===7?'去雙塔左側場邊，沿切線誘導。':'與隊友同步引導，留意鎖定時間。'))
 }
 if(at===43.5){
  sound(2,.98,.65)
  for(const [j,p] of towers.entries()){
   flash(p,3,'#88ffe1')
   const n=pos.filter(q=>inside(q,p,3)).length
   if(n!==1)return fail(slotNames[j]+(n?'有兩人。':'漏踩。')+'塔消失前保持在塔心 3 米內。')
  }
 }
 if(at===44)sound(0,1.22,.6)
}
function tick(dt){
 if(t===35.5&&auto&&lbAt===null)lbAt=35.5
 const next=events.find(([a])=>a>t+1e-7),prev=t
 t=Math.min(practice.end,Math.round((t+dt)*1e7)/1e7,next?.[0]??Infinity)
 const elapsed=t-prev
 pos=ids.map(i=>auto||i!==me?path(i,t):walk(pos[i],elapsed))
 stepSprint(elapsed)
 if(dist(pos[me])>=299.999)return fail('碰到場地邊界。貼邊跑時略往場內調整。')
 if(next&&t===next[0])resolve(t)
 if(death)return
 if(t>=44){
  const q=whirls.find(q=>inside(pos[me],q,1.25))
  if(q)return fail('踩進旋風。雙塔飛起就往前移動，穿過塔心後不要回頭。',q)
 }
 if(t>=practice.end){run=ready=false;keys.clear()}
 else if(dt-elapsed>1e-6)tick(dt-elapsed)
}
