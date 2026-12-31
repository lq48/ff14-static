// Flight team's P3-5 drill, relative to phase time 241.2.
const {ids,pads,startV,sides,plans,routePoint}=tenstrikeModel,O=[0,0]
const shakeFrames=[[[-83,-9],[-59,59],[59,59],[83,-9],[-75,-36],[-26,-79],[26,-79],[75,-36]],[[-266,-28],[-189,189],[189,189],[266,-28],[-24,-108],[-24,-156],[24,-156],[24,-108]],[[0,114],[0,114],[0,114],[0,114],[-174,18],[-182,-182],[182,-182],[174,18]]]
const steps=[[0,'讀條'],[8.3,'紫標'],[14.3,'補球'],[19.3,'大地一'],[25.5,'大地二'],[32,'集合']]
const events=[[8.3,'紫標'],[11.4,'首輪出球'],[14.3,'首輪接球'],[15.5,'二輪出球'],[18.3,'二輪接球'],[20.2,'大地點名'],[25.5,'大地搖動 ①'],[30.5,'大地搖動 ②'],[38.6,'十億火光'],...ids.map(i=>[12.3+i,'隕石流 '+(i+1)])].sort((a,b)=>a[0]-b[0])
const fmt=practiceSeconds,inside=(p,q,r)=>dist(p,q)<=r*unit,one=a=>pick(a,1)[0]
const perm=a=>a.length?a.flatMap(x=>perm(a.filter(y=>x!==y)).map(p=>[x,...p])):[[]]
let checkpoint,first,second,wave,meteors,bursts,mud,cones,pattern
let currentPlan
function matchingPlans(v,job){
 return plans.filter(p=>(v<0||p.v===v)&&(!job||[p.primary,p.reserve,p.outside][job-1].includes(me)))
}
function randomize(){
 const v=+$('pattern').value-1,job=+$('job').value
 let valid=matchingPlans(v,job)
 if(!valid.length){
  if(matchingPlans(-1,job).length)$('pattern').value=''
  else $('job').value=''
  valid=matchingPlans(+$('pattern').value-1,+$('job').value)
 }
 loadPlan(one(valid))
}
function loadPlan(plan){
 currentPlan=plan
 pattern=plan.v
 first=plan.primary
 second=plan.reserve
 const phase=plan.paths.map(row=>row[4][1])
 const forced=+$('wave').value,other=ids.filter(i=>i!==me)
 const yellow=forced===1?[me,...pick(other,3)]:pick(forced?other:ids,4)
 const arrange=(group,k)=>perm(group).map(order=>({order,cost:order.reduce((s,i,j)=>s+dist(phase[i],shakeFrames[0][j+k])**2,0)})).sort((a,b)=>a.cost-b.cost)[0].order
 wave=[...arrange(yellow,0),...arrange(ids.filter(i=>!yellow.includes(i)),4)]
 meteors=pick(other,7);meteors.splice(+$('meteor').value-1>=0?+$('meteor').value-1:one(ids),0,me)
 route=ids.map(i=>{
  const b=phase[i],[x,y,z]=shakeFrames.map(row=>row[wave.indexOf(i)])
  const gather=mix(b,O,Math.min(.55,76/dist(b)))
  const regroup=20.2+(25.45-20.2)*dist(gather,x)/(dist(gather,x)+dist(x,y))
  const mid=dist(gather,x)+dist(x,y)>449?mix(gather,y,.48):x
  return [...plan.paths[i],[20.2,gather],[mid===x?regroup:22.72,mid],[25.45,y],[25.5,y],[29.15,z],[30.5,z],[33.8,O],[39.2,O]]
 })
 reset(0);recenter()
}
for(const id of ['job','pattern','wave','meteor'])$(id).onchange=()=>{
 if(id==='pattern'&&!matchingPlans(+$(id).value-1,+$('job').value).length)$('job').value=''
 randomize();$(id).blur()
}
function path(i,s){return routePoint(route[i],s)}
function goal(i){
 if(t<8.3)return startV[i]
 if(t<14.3)return route[i][2][1]
 if(t<19.3)return route[i][4][1]
 if(t<20.2)return O
 if(t<25.5)return route[i][8][1]
 if(t<30.5)return route[i][10][1]
 return O
}
function reset(s,newAttempt=true){
 stopEffects();keys.clear();death=null;fall=0;flight=[0,0];errors=[];ready=true;auto=run=false
 if(newAttempt)sprintCD=sprintLeft=0
 t=checkpoint=s;bursts=[];mud=[];cones=[]
 for(const at of [25.5,30.5])if(s>=at)layMud(at,ids.map(i=>path(i,at)))
 actors.forEach(g=>{g.rotation.z=0;g.userData.prev=null})
 pos=ids.map(i=>path(i,s));$('log').textContent='';revision++;update()
}
function recenter(){
 yaw=t<8.31?0:Math.atan2(-pos[me][0],-pos[me][1]||.01)
 resetCamera()
}
function flash(p,r,col){bursts.push({p,r,col,at:t})}
function layMud(at,points){
 for(const i of wave.slice(at===25.5?0:4,at===25.5?4:8)){
  const p=points[i].slice();mud.push({p,active:at+1.4});cones.push({p,at})
 }
}
function ballPoint(k){
 const later=t>=15.5,f=clamp((t-(later?15.5:11.4))/(later?2.8:2.9))
 const aim=pos[first[k]]
 return mix(O,aim,Math.min(1,dist(pads[k])*f/Math.max(1,dist(aim))))
}
function resolve(at){
 if(at===8.3||at===20.2)sound(2,1.22,.4)
 if(at===11.4||at===15.5)sound(4,.78,.42)
 if(at===14.3||at===18.3){
  const team=at===14.3?first:second
  sound(1,.88,.62)
  for(const [k,i] of team.entries()){
   const q=pos[i],tag=(k+1)+' 號'
   flash(q,8,'#ac78fa')
   if(!inside(q,pads[k],2))return fail(tag+' 拘束器漏球。'+names[i]+' 要進藍圈接球。')
   if(team===second){
    const target=pos[first[k]]
    if(dist(target)<dist(q)||dist(ballPoint(k),q)>2.2*unit)return fail(tag+' 第二球偏離。紫標請沿原路直退，補位從側面進圈。')
   }
   const hit=ids.find(j=>j!==i&&inside(q,pos[j],8))
   if(hit!==undefined)return fail(names[hit]+' 被 '+tag+' 黑球波及。爆炸時離接球者 8 米以上。')
  }
 }
 const j=Math.round(at-12.3)
 if(j>=0&&j<8&&Math.abs(at-12.3-j)<.001){
  const i=meteors[j];flash(pos[i],4,'#ff9274');sound(4,1.32,.36)
  const hit=ids.find(k=>k!==i&&inside(pos[k],pos[i],4))
  if(hit!==undefined)return fail('第 '+(j+1)+' 次隕石流重疊。'+names[i]+' 和 '+names[hit]+' 要分開 4 米。')
 }
 if(at===25.5||at===30.5){
  layMud(at,pos);sound(1,.68,.78)
  const active=wave.slice(at===25.5?0:4,at===25.5?4:8)
  for(const i of active){
   const hit=ids.find(j=>j!==i&&inCone(pos[i],pos[j]))
   if(hit!==undefined)return fail(names[i]+' 的大地搖動掃到 '+names[hit]+'。與其他人拉開超過 45°。')
  }
 }
 if(at===38.6){flash(O,21,'#ffd585');sound(1,.8,.72)}
}
function tick(dt){
 const next=events.find(([a])=>a>t+1e-7),prev=t
 t=Math.min(practice.end,Math.round((t+dt)*1e7)/1e7,next?.[0]??Infinity)
 const elapsed=t-prev
 pos=ids.map(i=>auto||i!==me?path(i,t):walk(pos[i],elapsed))
 stepSprint(elapsed)
 if(dist(pos[me])>=299.999)return fail('碰到場地邊界。')
 if((t>11.4&&t<14.3)||(t>15.5&&t<18.3)){
  for(let k=0;k<3;k++){
   const q=ballPoint(k),receiver=(t<14.3?first:second)[k]
   if(pos.some((p,i)=>i!==receiver&&inside(p,q,1)))return fail('提前撞到 '+(k+1)+' 號黑球。從側面靠近，避開球路。')
  }
 }
 const victim=ids.find(i=>mud.some(f=>t>=f.active&&inside(pos[i],f.p,4)))
 if(victim!==undefined)return fail(names[victim]+' 踩進大地搖動的汙泥。扇形打完立刻離開，走內側。')
 if(next&&t===next[0])resolve(t)
 if(t>=practice.end){run=ready=false;keys.clear()}
 else if(!death&&dt-elapsed>1e-6)tick(dt-elapsed)
}
