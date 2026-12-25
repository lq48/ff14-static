// Relative north follows Nael. World-space waymarks never rotate.
const ids=names.map((_,i)=>i),O=[0,0],north=[0,294],east=[294,0],sw=[-209,-209]
const towers=[[-140,94],[-140,-92],[140,94],[140,-92]],slotNames=['左上','左下','右上','右下']
const steps=[[0,'讀條'],[7.3,'找王'],[11.5,'轉彎'],[15.3,'白環'],[18.4,'進塔'],[20.4,'撤離']]
const fires=[8.4,9.6,10.8,12,13.1],stars=[18.5,20.1,21.8,23.4]
const fireStarts=fires.map(at=>Math.round((at+1.3)*10)/10)
const events=[[8.5,'俯衝鎖定'],[11.4,'熱離子光束'],[12.4,'百萬火光衝'],[15.3,'白環點名'],[20.4,'白環分攤'],[22.3,'四塔判定'],[29,'十億火光'],...fires.map((x,i)=>[x,'落火 '+(i+1)]),...fireStarts.map((x,i)=>[x,'火圈生效 '+(i+1)]),...stars.map((x,i)=>[x,'超新星 '+(i+1)])].sort((a,b)=>a[0]-b[0])
const fmt=x=>x.toFixed(1)+' s',one=a=>pick(a,1)[0],left=i=>i>=2&&i<=4,inside=(a,b,m)=>dist(a,b)<=m*unit
let checkpoint,white,soak,novaTargets,beam,fireTargets,fields,bursts,exitSide
const slot=i=>soak.indexOf(i)
const inDive=p=>Math.abs(p[0]-p[1])/Math.SQRT2<=unit*6
for(const [k,choices] of Object.entries({tank:[0,1],heal:[2,3,4],dd:[5,6,7]})){
 for(const i of choices)$(k).add(new Option(({tank:'白環 ',heal:'白環 ',dd:'踩塔 '})[k]+names[i],i))
}
for(const k of ['tank','heal','dd','origin','nova'])$(k).onchange=()=>{randomize();$(k).blur()}
function randomize(){
 const read=(k,a)=>$(k).value===''?one(a):+$(k).value
 ang=read('origin',ids)*pi/4
 const tank=read('tank',[0,1]),heal=read('heal',[2,3,4]),dd=read('dd',[5,6,7])
 soak=[...[2,3,4].filter(i=>i!==heal),dd,1-tank]
 white=ids.filter(i=>!soak.includes(i))
 const a=read('nova',[0,1,2,3]),b=one([0,1,2,3].filter(i=>i!==a))
 novaTargets=[soak[a],soak[b],one(white),one(soak)]
 exitSide=slot(novaTargets[3])===3?-1:1
 beam=one(ids);fireTargets=fires.map(()=>one(ids))
 route=ids.map(i=>{
  const side=left(i)?-1:1,s=slot(i)
  const r=[[0,rot([0,86],i*pi/4)],[5.8,O],[8.55,O],[11.72,[0,265]],[12.48,[side*61,258]],[13.25,[side*111,219]],[15.3,[side*105,130]]]
  if(s<0)r.push([17.8,[side*103,-74]],[19.28,[0,-124]],[20.4,[0,-124]],[21.64,[0,-223]],[23.16,[exitSide*119,-200]],[25.35,[exitSide*110,-23]],[26.9,O])
  else{
   const wait=[side*226,s%2?-100:114]
   r.push([18.4,wait],[18.54,wait],[19.65,towers[s]],[22.3,towers[s]])
   if(s%2)r.push([24.48,O])
   else r.push([23.8,[side*102,-12]],[25.2,O])
  }
  return [...r,[29.6,O]]
 })
 reset(0);recenter()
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
 t=checkpoint=s;bursts=[]
 // Keep the five puddles on the northbound run. Stagger their position snapshots.
 fields=[...fires.map((at,i)=>({at,lock:[8.35,9.02,9.72,10.41,11.07][i],target:fireTargets[i],r:6,end:at+13.3,activeAt:fireStarts[i]})),
 ...stars.map((at,i)=>({at,lock:[18.35,18.48,20.4,22.26][i],target:novaTargets[i],r:5,end:30,star:true,activeAt:at+(i===0?1.07:.16)}))]
 for(const f of fields)if(f.lock<=s)f.p=path(f.target,f.lock).slice()
 actors.forEach(g=>{g.rotation.z=0;g.userData.prev=null})
 pos=ids.map(i=>path(i,s));$('log').textContent='';revision++;update()
}
function recenter(){
 const p=rot(pos[me])
 yaw=dist(p)>unit?Math.atan2(-p[0],-p[1]):0
 pitch=.65;wanted=335;setMode(false)
}
function flash(p,r,col){bursts.push({p,r,col,at:t})}
function resolveBlackfire(at){
 const p=pos[me]
 if(at===8.5&&dist(p)>unit)return fail('俯衝誘導偏離場中。先在 4 號集合，等第一灘火再跑。')
 if(at===11.4){
  flash(pos[beam],4,'#ffed91');sound(1,1,.55)
  if(ids.some(i=>!inside(pos[i],pos[beam],4)))return fail('熱離子光束沒分到八人。跟隊伍直跑，別提早轉彎或疾跑。')
 }
 if(at===12.4&&inDive(p))return fail('撞上巴哈俯衝。往奈爾跑到底再轉彎。',sw)
 if(at===15.3)sound(3,1,.38)
 if(at===20.4){
  flash(pos[white[0]],5,'#fff1c4');sound(1,1,.65)
  if(white.some(i=>!inside(pos[i],pos[white[0]],5)))return fail('白環分攤缺人。繞過場中第一灘火，跟白環組集合。')
  if(soak.some(i=>inside(pos[i],pos[white[0]],5)))return fail('無白環者誤入分攤，請到分配的塔。')
 }
 if(at===22.3){
  sound(2,1,.6)
  towers.forEach(q=>flash(q,3,'#7dfff2'))
  for(let j=0;j<4;j++){
   const here=ids.filter(i=>inside(pos[i],towers[j],3))
   if(here.length!==1||here[0]!==soak[j])return fail(slot(me)<0?'白環組誤踩塔。':slotNames[j]+'塔應由 '+names[soak[j]]+' 單獨踩到判定。你負責'+slotNames[slot(me)]+'。')
  }
 }
 if(at===29){
  sound(1,.85,.6);flash(O,21,'#ffbe7e')
  if(!inside(p,O,5))fail('十億火光前未回團。避開黑圈回到場中 5 米內。')
 }
 if(fires.includes(at)||stars.includes(at))sound(4,stars.includes(at)?.74:1.2,.24)
}
function tick(dt){
 const next=events.find(([a])=>a>t+1e-7),prev=t
 t=Math.min(practice.end,Math.round((t+dt)*1e7)/1e7,next?.[0]??Infinity)
 const elapsed=t-prev
 pos=ids.map(i=>auto||i!==me?path(i,t):walk(pos[i],elapsed))
 stepSprint(elapsed)
 if(!auto&&dist(pos[me])>=299.99)return fail('碰到場地邊界。')
 for(const f of fields){
  if(!f.p&&t>=f.lock)f.p=pos[f.target].slice()
  if(t>=f.activeAt&&t<f.end&&inside(pos[me],f.p,f.r))return fail(f.star?'踏入超新星。等落點出現再進塔，撤離時繞開紫黑圈。':'液體地獄造成灼傷。每灘火落地 1.3 秒後生效，請離開半徑 6 米的火圈。')
 }
 if(next&&t===next[0])resolveBlackfire(t)
 if(t>=practice.end){run=ready=false;keys.clear()}
 else if(!death&&dt-elapsed>1e-6)tick(dt-elapsed)
}
