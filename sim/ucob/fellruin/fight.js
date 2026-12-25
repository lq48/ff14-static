// Local coordinates rotate with Nael's initial neurolink. Waymarks stay in world space.
const ids=names.map((_,i)=>i),O=[0,0],pads=[[0,-144],[-129,63],[129,63]]
const small=[[-40,0],[40,0],[0,-144],[0,-73],[74,-198],[-74,-73],[74,-73],[-74,-198]]
const wide=[[-177,124],[177,124],[0,-134],[0,15],[165,-216],[-168,-53],[168,-53],[-165,-216]]
const steps=[[0,'讀條'],[6.1,'找王'],[8.4,'看台詞'],[13.55,'接線'],[16.65,'踩圈'],[20.55,'大分散']]
const disk=(i,r=9)=>rot([0,r],i*pi/4),add=(a,b)=>[a[0]+b[0],a[1]+b[1]]
const toward=(a,b,length)=>mix(a,b,Math.min(1,length/Math.max(.01,dist(a,b))))
const one=xs=>pick(xs,1)[0],fmt=x=>x.toFixed(1)+' s'
let first,jump,home,baha,twin,side,spots,meteors,landing,checkpoint,bursts,events,targets,catchAt
const diveAt=()=>first?13.5:16.6,moonAt=()=>first?16.6:13.5
const center=()=>t>=diveAt()?landing:home
const assigned=i=>i<2?spots[1+i]:home
const inside=(a,b,m)=>dist(a,b)<=unit*m
const radius=3.4
for(const n of names)$('victim').add(new Option('凶鳥衝 · '+n,n))
for(const k of ['order','origin','side','victim','stream'])$(k).onchange=()=>{randomize();$(k).blur()}
function randomize(){
 first=$('order').value==='any'?Math.random()<.5:$('order').value==='dive'
 jump=names.indexOf($('victim').value);if(jump<0)jump=one(ids)
 side=+$('side').value||one([-1,1])
 const index=+$('origin').value||one([1,2,3])
 ang=Math.atan2(-pads[index%3][0],-pads[index%3][1])
 spots=ids.slice(0,3).map(i=>rot(pads[(index+i)%3],-ang))
 home=spots[0];baha=spots[side===1?2:1];twin=spots[side===1?1:2]
 links=pick(ids.slice(2),2)
 meteors=pick(ids,4)
 if($('stream').value==='me'&&!meteors.includes(me))meteors[0]=me
 events=[[13.5,first?'凶鳥衝':'月流電圈'],[16.6,first?'月流電圈':'凶鳥衝'],[20.1,'乙太失控'],[20.5,'風暴之翼'],[23.8,'隕石流'],[28.8,'十億火光']]
 reset(0);recenter()
}
function schedule(){
 const stack=first?landing:home
 const meet=toward(stack,baha,Math.min(49,dist(stack,baha)*.35))
 const regroup=mix(baha,O,.52)
 catchAt=first?16.24:14
 route=ids.map(i=>{
  const tank=i<2,spreadPos=small[i],pad=assigned(i)
  const h=add(home,disk(i)),g=add(stack,disk(i))
  const front=add(meet,[i?8:-8,0])
  const r=[[0,disk(i,22)],[6.1,disk(i,22)],[8.35,h]]
  if(first){
   r.push([13.2,spreadPos],[13.5,spreadPos])
   const gather=tank?toward(front,toward(stack,pad,68),30):g
   r.push([tank?catchAt:16.24,tank?front:g],[16.6,gather])
  }else{
   r.push([12.9,tank?front:h],[13.5,tank?front:h])
   if(tank)r.push([catchAt,front],[16.6,toward(front,pad,217)])
   else r.push([15.7,spreadPos],[16.6,spreadPos])
  }
  const end=tank?toward(pad,r.at(-1)[1],25):h
  r.push([19.97,end],[20.52,end],[23.48,wide[i]],[23.83,wide[i]],[28.45,add(regroup,disk(i))],[29.4,add(regroup,disk(i))])
  return r
 })
}
function path(i,s){
 const r=route[i],j=r.findIndex(f=>f[0]>s)
 if(j<1)return r[j===0?0:r.length-1][1]
 const [a,p]=r[j-1],[b,q]=r[j]
 return mix(p,q,(s-a)/(b-a))
}
function reset(s,newAttempt=true){
 stopEffects();keys.clear();death=null;fall=0;flight=[0,0];errors=[];ready=true;auto=run=false
 if(newAttempt)sprintCD=sprintLeft=0
 t=checkpoint=s;bursts=[];landing=first?small[jump]:home;schedule()
 landing=path(jump,diveAt()).slice()
 owners=s>=catchAt?[0,1]:links.slice()
 actors.forEach(g=>{g.rotation.z=0;g.userData.prev=null})
 pos=ids.map(i=>path(i,s));$('log').textContent='';revision++;update()
}
function recenter(){yaw=t>=6.1?ang:0;pitch=.62;wanted=295;setMode(false)}
function contact(p,a,b){
 const v=[b[0]-a[0],b[1]-a[1]]
 const k=((p[0]-a[0])*v[0]+(p[1]-a[1])*v[1])/(v[0]*v[0]+v[1]*v[1]||1)
 return k>.01&&k<1.03&&inside(p,mix(a,b,k),1.2)
}
function flash(p,r,col,inner=0){bursts.push({p:p.slice(),r,col,inner,at:t})}
function resolveFell(at){
 const p=pos[me]
 if(at===diveAt()){
  landing=pos[jump].slice()
  if(first)schedule()
  flash(landing,3,'#ff9879');sound(4,1,.55)
  for(const i of ids)if(i!==jump&&(i===me||me===jump)&&inside(pos[i],landing,3))
   return fail('凶鳥衝命中 '+names[jump]+'，波及 '+names[i]+'。小分散需超過 3 米。',i===me?landing:null)
 }else if(at===moonAt()){
  const c=center(),d=dist(c,p)/unit
  flash(c,22,'#b6a4ff',6);sound(4,1,.5)
  if(d>=6&&d<=22)fail('月環命中。距離奈爾 '+d.toFixed(1)+' 米，請貼近'+(first?names[jump]+' 的落點。':'她最初的位置。'))
 }else if(at===20.1){
  sound(1,.86,.65)
  if(!inside(p,assigned(me),radius))fail(spots.some(s=>inside(p,s,radius))?'踩錯團版拘束器。以奈爾起點為下方，MT 左上、ST 右上、其餘六人下方。':'乙太失控命中。判定時要站在藍黑拘束器內。')
 }else if(at===20.5){
  sound(2,1,.55)
  for(const i of owners)flash(pos[i],5,'#68ffb1')
  if(me<2&&!owners.includes(me))return fail('風暴之翼漏接。穿過巴哈和隊友之間的綠線，確認線尾接到自己。')
  for(const i of owners)for(const j of ids)if(i!==j&&(i===me||j===me)&&inside(pos[i],pos[j],5))return fail('風暴之翼波及 '+names[j]+'，需離帶線坦超過 5 米。',j===me?pos[i]:null)
 }else if(at===23.8){
  sound(3,1,.6)
  for(const i of meteors)flash(pos[i],4,'#ff9667')
  for(const i of meteors)for(const j of ids)if(i!==j&&(i===me||j===me)&&inside(pos[i],pos[j],4))return fail(names[i]+' 的隕石流波及 '+names[j]+'。離隊友超過 4 米再集合。')
 }else if(at===28.8){
  sound(1,.78,.65)
  if(!inside(p,mix(baha,O,.52),5))fail('十億火光前未回團。隕石流落下後，往巴哈面前集合。')
 }
}
function tick(dt){
 const prev=t
 const next=events.find(([a])=>a>t+1e-7)
 t=Math.min(practice.end,Math.round((t+dt)*1e7)/1e7,next?.[0]??Infinity)
 const elapsed=t-prev
 pos=ids.map(i=>auto||i!==me?path(i,t):walk(pos[i],elapsed))
 stepSprint(elapsed)
 if(!auto&&dist(pos[me])>=299.99)return fail('碰到場地邊界。')
 if(t>=13.55&&t<=20.5){
  for(let i=0;i<2;i++)if(owners[i]!==i){
   if(i!==me&&!auto){if(t>=catchAt)owners[i]=i}
   else if(contact(pos[i],baha,pos[links[i]]))owners[i]=i
  }
 }
 if(next&&t===next[0])resolveFell(t)
 if(t>=practice.end){run=ready=false;keys.clear()}
 else if(!death&&dt-elapsed>1e-6)tick(dt-elapsed)
}
