// Flight team's P3-5 drill, relative to phase time 241.2.
const ids=names.map((_,i)=>i),O=[0,0],pads=[[-129,63],[129,63],[0,-132]]
const startV=[[-110,-56],[-74,-112],[-148,0],[-36,-168],[36,-168],[148,0],[110,-56],[74,-112]]
const formations=[[[[-94,246],[0,-132],[-129,63],[-230,-128],[166,-204],[94,246],[129,63],[250,-81]],[[-129,63],[0,-280],[-252,123],[-230,-128],[0,-132],[129,63],[252,123],[250,-81]]],[[[-129,63],[-257,-55],[-94,246],[-166,-204],[0,-132],[129,63],[94,246],[230,-128]],[[-252,123],[-257,-55],[-129,63],[0,-132],[0,-280],[252,123],[129,63],[230,-128]]],[[[-94,246],[129,63],[-129,63],[0,-132],[166,-204],[94,246],[269,33],[254,-68]],[[-129,63],[252,123],[-252,123],[0,-280],[0,-132],[129,63],[269,33],[254,-68]]],[[[-269,33],[-254,-68],[-94,246],[-166,-204],[0,-132],[129,63],[94,246],[-129,63]],[[-269,33],[-254,-68],[-129,63],[0,-132],[0,-280],[252,123],[129,63],[-252,123]]]]
const shakeFrames=[[[-83,-9],[-59,59],[59,59],[83,-9],[-75,-36],[-26,-79],[26,-79],[75,-36]],[[-266,-28],[-189,189],[189,189],[266,-28],[-24,-108],[-24,-156],[24,-156],[24,-108]],[[0,114],[0,114],[0,114],[0,114],[-174,18],[-182,-182],[182,-182],[174,18]]]
const sides=[[2,0,1,3],[5,6,7,4]]
const steps=[[0,'讀條'],[8.3,'紫標'],[14.3,'補球'],[19.3,'大地一'],[25.5,'大地二'],[32,'集合']]
const events=[[8.3,'紫標'],[11.4,'首輪出球'],[14.3,'首輪接球'],[15.5,'二輪出球'],[18.3,'二輪接球'],[20.2,'大地點名'],[25.5,'大地搖動 ①'],[30.5,'大地搖動 ②'],[38.6,'十億火光'],...ids.map(i=>[12.3+i,'隕石流 '+(i+1)])].sort((a,b)=>a[0]-b[0])
const fmt=x=>x.toFixed(1)+' s',inside=(p,q,r)=>dist(p,q)<=r*unit,one=a=>pick(a,1)[0]
const pad=p=>pads.findIndex(q=>inside(p,q,2))
const perm=a=>a.length?a.flatMap(x=>perm(a.filter(y=>x!==y)).map(p=>[x,...p])):[[]]
let checkpoint,first,second,wave,meteors,bursts,mud,cones,pattern
const plans=[]
for(let a=0;a<6;a++)for(let b=a+1;b<7;b++)for(let c=b+1;c<8;c++){
 const hit=[a,b,c], [l,r]=sides.map(s=>s.filter(i=>hit.includes(i)))
 const v=[3,1,0,2][l.length],f=formations[v]
 const chosen=[l[0]??r[1],r[0]??l[1],(l.length>=2?l:r).at(-1)]
 const slots=ids.filter(i=>pad(f[0][i])<0)
 const free=ids.filter(i=>!hit.includes(i))
 // Prefer the closest free teammates for each standby position.
 const choices=perm(free).map(order=>{
  const map=ids.map(i=>pad(f[0][i])>=0?chosen[pad(f[0][i])]:order[slots.indexOf(i)])
  const cost=slots.reduce((n,i)=>n+dist(startV[map[i]],f[0][i])**2+Math.max(0,dist(startV[map[i]],f[0][i])-319)**3,0)
  return {map,cost}
 }).sort((x,y)=>x.cost-y.cost)
 plans.push({hit,v,choices})
}
function randomize(){
 const v=+$('pattern').value-1,job=+$('job').value
 const valid=plans.filter(p=>(v<0||p.v===v)&&(!job||p.hit.includes(me)===(job===1)))
 if(!valid.length){$('pattern').value='';return randomize()}
 const plan=one(valid);pattern=plan.v
 const f=formations[pattern]
 const usable=plan.choices.filter(({map})=>job<2||(pad(f[1][map.indexOf(me)])>=0)===(job===2))
 const longest=({map})=>Math.max(...map.map((i,k)=>dist(startV[i],f[0][k])))
 const {map}=usable.find(c=>longest(c)<326)||usable.sort((a,b)=>longest(a)-longest(b))[0]
 const phase=f.map(row=>ids.map(i=>row[map.indexOf(i)]))
 // The outer waiting position has no fixed marker. Keep it within walking range.
 phase[0]=phase[0].map((p,i)=>dist(p,startV[i])>335?mix(startV[i],p,335/dist(p,startV[i])):p)
 ;[first,second]=phase.map(row=>pads.map((_,k)=>row.findIndex(p=>pad(p)===k)))
 const forced=+$('wave').value,other=ids.filter(i=>i!==me)
 const yellow=forced===1?[me,...pick(other,3)]:pick(forced?other:ids,4)
 const arrange=(group,k)=>perm(group).map(order=>({order,cost:order.reduce((s,i,j)=>s+dist(phase[1][i],shakeFrames[0][j+k])**2,0)})).sort((a,b)=>a.cost-b.cost)[0].order
 wave=[...arrange(yellow,0),...arrange(ids.filter(i=>!yellow.includes(i)),4)]
 meteors=pick(other,7);meteors.splice(+$('meteor').value-1>=0?+$('meteor').value-1:one(ids),0,me)
 route=ids.map(i=>{
  const [a,b]=phase.map(row=>row[i]),[x,y,z]=shakeFrames.map(row=>row[wave.indexOf(i)])
  const gather=mix(b,O,Math.min(.55,76/dist(b)))
  const regroup=20.2+(25.45-20.2)*dist(gather,x)/(dist(gather,x)+dist(x,y))
  const mid=dist(gather,x)+dist(x,y)>449?mix(gather,y,.48):x
  return [[0,startV[i]],[8.3,startV[i]],[12.22,a],[14.3,a],[17.6,b],[19.3,b],[20.2,gather],[mid===x?regroup:22.72,mid],[25.45,y],[25.5,y],[29.15,z],[30.5,z],[33.8,O],[39.2,O]]
 })
 reset(0);recenter()
}
for(const id of ['job','pattern','wave','meteor'])$(id).onchange=()=>{
 if(id==='pattern'&&+$('job').value===1&&+$('pattern').value===(sides[0].includes(me)?4:3))$('job').value=''
 randomize();$(id).blur()
}
function path(i,s){
 const row=route[i],k=row.findIndex(([at])=>at>s)
 if(k<0)return O
 const [a,p]=row[k-1],[b,q]=row[k]
 return mix(p,q,clamp((s-a)/(b-a)))
}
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
