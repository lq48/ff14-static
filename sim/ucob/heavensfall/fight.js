// Role order MT ST H1 H2 H3 D1 D2 D3. Coordinates from the team's P3-4 positioning drill.
// Slots run clockwise from Nael. H1 counts Nael's own slot if occupied.
const towerRanks=[6,5,0,7,1,2,3,4]
function drawTowers(origin,condition){
 const slots=Array.from({length:16},(_,i)=>i)
 const selected=condition==='有塔'?[0,...pick(slots.slice(1),7)]:
                pick(condition==='沒塔'?slots.slice(1):slots,8)
 selected.sort((a,b)=>a-b)
 return towerRanks.map(rank=>polar(origin+selected[rank]*22.5,265))
}
const spreads={"中間":[[-264,61],[-264,-61],[56,265],[-56,265],[264,61],[264,-61],[56,-265],[-56,-265]],"左邊":[[-264,61],[-264,-61],[-148,227],[-227,148],[264,61],[264,-61],[227,-148],[148,-227]],"右邊":[[-264,61],[-264,-61],[227,148],[148,227],[264,61],[264,-61],[-148,-227],[-227,-148]]}
const ids=names.map((_,i)=>i),O=[0,0],degree=pi/180
const steps=[[0,'讀條'],[7.3,'找王'],[12.5,'旋風'],[14.5,'數塔'],[18.6,'擊退'],[22.55,'黃扇']]
const fanTimes=[27.1,29.1,29.6,30.1,30.6,31.1,31.6,32.1]
const events=[[8.5,'俯衝鎖定'],[12.5,'雙俯衝'],[13,'旋風鎖定'],[13.8,'旋風生效'],[14.5,'八塔出現'],[15.5,'大圈鎖定'],[18.5,'百萬火光'],[20.1,'天崩地裂'],[20.65,'落地'],[22.5,'八塔判定'],[25.7,'超新星 ①'],[27.3,'超新星 ②'],[28.9,'超新星 ③'],[35,'火球分攤'],[39.8,'十億火光'],...fanTimes.map((x,i)=>[x,'黃扇 '+(i+1)])].sort((a,b)=>a[0]-b[0])
const one=a=>pick(a,1)[0],fmt=practiceSeconds,inside=(p,q,m)=>dist(p,q)<=unit*m
const angle=p=>Math.atan2(p[0],p[1])/degree,polar=(a,r)=>rot([0,r],a*degree)
const atRadius=(p,r)=>polar(angle(p),r),gap=(a,b)=>((a-b+990)%180)-90
const fanDir=i=>turn*(-15+i*22.5)
const inLane=(p,i)=>Math.abs(rot(p,-angles[i]*degree)[0])<=(i?6:4)*unit
const inPillar=p=>Math.max(Math.abs(p[0]),Math.abs(p[1]))<=unit*5
const order=['逆時針第 2','逆時針第 3','順時針第 1','逆時針第 1','順時針第 2','順時針第 3','順時針第 4','逆時針第 4']
let novaTargets,checkpoint,nael,under,turn,angles,towers,windIds,poolIds,whirls,pools,fields,bursts,push,ball
for(const k of ['nael','tower','turn','origin','wind','nova'])$(k).onchange=()=>{randomize();$(k).blur()}
function randomize(){
 ang=($('origin').value===''?one(ids):+$('origin').value)*pi/4
 nael=$('nael').value||one(['左邊','中間','右邊'])
 turn=+$('turn').value||one([-1,1])
 angles=nael==='中間'?[45,-45,0]:nael==='左邊'?[45,0,-45]:[0,-45,45]
 spread=spreads[nael];towers=drawTowers(angles[2],$('tower').value)
 under=dist(towers[2],polar(angles[2],265))<.01?'有塔':'沒塔'
 const others=ids.filter(i=>i!==me)
 windIds=$('wind').value==='me'?[me,...pick(others,3)]:$('wind').value==='off'?pick(others,4):pick(ids,4)
 poolIds=pick(ids,4);ball=one(ids)
 const forced=$('nova').value
 novaTargets=forced?pick(others,3):pick(ids,3)
 if(forced&&forced!=='off')novaTargets[Number(forced)-1]=me
 reset(0);recenter()
}
function buildRoute(i){
 const edge=spread[i],bait=atRadius(edge,220),tower=towers[i],a=angle(tower)
 const prep=polar(a,9*unit),inward=polar(a,114)
 // A cluster across the arena can require a longer run than the usual 2.95 s.
 const arrival=Math.max(18.45,15.5+dist(bait,inward)/(6*unit))
 const r=[[0,O],[8.5,O],[12.12,edge],[13,edge],[13.74,bait],[15.5,bait],
 [arrival,inward],[Math.max(19.5,arrival+.2),prep],[20.1,prep],[20.65,polar(a,20*unit)],[21.33,tower],[22.55,tower],[25.7,grid[node(tower)]]]
 return r
}
// A shared, time-indexed route map. Rebuild only when a new impact is observed.
// Points are 0.4 s apart. Each edge respects the unsprinted 6 m/s speed cap.
const novaTimes=[25.7,27.3,28.9]
const frameTime=k=>(257+4*k)/10
const grid=Array.from({length:11*72},(_,i)=>polar(i%72*5,26*Math.floor(i/72)))
const node=p=>Math.round(dist(p)/26)*72+(Math.round(angle(p)/5)+72)%72
const edges=grid.map((p,i)=>{
 const row=Math.floor(i/72),list=[]
 for(let j=Math.max(0,row-1);j<=Math.min(10,row+1);j++){
  for(let d=-3;d<=3;d++){
   const n=j*72+(i%72+d+72)%72,q=grid[n],length=dist(p,q)
   if(length>6*unit*.4)continue
   list.push({n,length,mid:mix(p,q,.5)})
  }
 }
 return list
})
const fanSteps=new Map(fanTimes.map((at,j)=>{
 const k=Math.ceil((Math.round(at*10)-257)/4)-1
 return [k,{j,fraction:Math.round((at-frameTime(k))*10)/4}]
}))
const fanEdges=new Map()
function legalEdges(k){
 const fan=fanSteps.get(k)
 if(!fan)return edges
 const key=turn*k
 if(!fanEdges.has(key)){
  const a=fanDir(fan.j)
  fanEdges.set(key,edges.map((list,i)=>list.filter(e=>
   Math.abs(gap(angle(mix(grid[i],grid[e.n],fan.fraction)),a))>11.65)))
 }
 return fanEdges.get(key)
}
function planAfterNova(index){
 const start=index*4,choices=[]
 // At 34.9 all eight should be in the centre. Keep bait positions near
 // the rim until the third drop, except where dodging requires movement.
 let cost=new Float64Array(grid.length).fill(Infinity)
 cost.fill(0,0,72)
 const newest=fields.at(-1)
 const blocked=grid.map(p=>fields.some(f=>f!==newest&&dist(p,f.p)<74))
 const fresh=grid.map(p=>dist(p,newest.p)<74)
 for(let k=22;k>=start;k--){
  const step=legalEdges(k),nextCost=new Float64Array(grid.length).fill(Infinity)
  const moves=choices[k]=new Int16Array(grid.length).fill(-1)
  const desired=k<=8?264:k<=16?Math.max(120,264-(k-8)*20):Math.max(0,120-(k-16)*24)
  const minRow=k<=16?4:0
  for(let i=minRow*72;i<grid.length;i++){
   if(blocked[i]||k>start+3&&fresh[i])continue
   const radius=Math.floor(i/72)*26
   if(radius>(23-k)*26)continue
   for(const e of step[i]){
    if(!Number.isFinite(cost[e.n]))continue
    // First active instant is halfway through this step. All later segments
    // have 74-unit endpoint clearance, enough for a chord of length <=34.3.
    if(k===start+3&&inside(e.mid,newest.p,5.18))continue
    const value=cost[e.n]+e.length*.042
    if(value<nextCost[i]){nextCost[i]=value;moves[i]=e.n}
   }
   nextCost[i]+=Math.abs(radius-desired)*.08
  }
  cost=nextCost
 }
 for(const i of ids){
  const r=route[i].filter(([at])=>at<=newest.at)
  let n=node(r.at(-1)[1])
  for(let k=start;k<23;k++){
   const dest=choices[k][n]
   if(dest<0)break
   n=dest;r.push([frameTime(k+1),grid[n]])
  }
  // Keep the last viable route if an off-pattern player drop blocks every escape.
  if(r.at(-1)[0]===34.9)route[i]=[...r,[40.4,O]]
 }
}
function dropNova(index,positions){
 const target=novaTargets[index],at=novaTimes[index]
 fields.push({target,at,active:[27.1,28.7,30.3][index],p:positions[target].slice()})
 planAfterNova(index)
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
 t=checkpoint=s;bursts=[];fields=[];route=ids.map(buildRoute)
 novaTimes.forEach((at,j)=>{if(s>=at)dropNova(j,ids.map(i=>path(i,at)))})
 whirls=s>=13?windIds.map(i=>path(i,13)):[];pools=s>=15.5?poolIds.map(i=>path(i,15.5)):[]
 push=s>=20.1&&s<20.65?path(me,20.1):null
 actors.forEach(g=>{g.rotation.z=0;g.userData.prev=null})
 pos=ids.map(i=>path(i,s));$('log').textContent='';revision++;update()
}
function recenter(){
 const p=rot(pos[me]);yaw=dist(p)>unit?Math.atan2(-p[0],-p[1]):0
 resetCamera()
}
function flash(p,r,col){bursts.push({p,r,col,at:t})}
function resolve(at){
 const p=pos[me]
 if(at===8.5&&dist(p)>unit)return fail('俯衝誘導偏離場中。先在 4 號集合，看到紅綠頭標再走。')
 if(at===12.5){
  sound(1,1,.58)
  for(const i of [1,0])if(inLane(p,i))return fail('撞上'+(i?'巴哈':'雙塔尼亞')+'俯衝。奈爾不會衝。',polar(angles[i],300))
 }
 if(at===13)whirls=windIds.map(i=>pos[i].slice())
 if(at===15.5)pools=poolIds.map(i=>pos[i].slice())
 if(at===18.5){
  sound(4,1,.6)
  for(const q of pools)flash(q,6,'#ff8149')
  if(pools.some(q=>inside(p,q,6)))return fail('百萬火光命中。看到大圈再往內走，離開半徑 6 米。')
 }
 if(at===20.1){
  sound(1,.7,.85);flash(O,21,'#96dfff')
  if(inPillar(p))return fail('被中央巨柱壓中。擊退前站到離中心約 9 米。')
  push=p.slice()
 }
 if(at===20.65)push=null
 if(at===22.5){
  sound(2,.96,.6);towers.forEach(q=>flash(q,3,'#76ffda'))
  if(!inside(p,towers[me],3))return fail('沒有踩到自己的塔。從奈爾'+order[me]+'座，需在塔心 3 米內。')
 }
 const star=novaTimes.indexOf(at)
 if(star>=0){dropNova(star,pos);sound(4,.74,.42)}
 const j=fanTimes.indexOf(at)
 if(j>=0){
  sound(4,1.25,.33)
  if(Math.abs(gap(angle(p),fanDir(j)))<=11.25)return fail('被第 '+(j+1)+' 對黃扇擊中。看第一片爆炸再跨，或沿轉向移動。')
 }
 if(at===35){
  flash(pos[ball],4,'#ff793c');sound(1,1,.7)
  if(pos.some(q=>!inside(q,pos[ball],4)))return fail('火球分攤少人。等中央藍色方形消失後，回到 4 號集合。')
 }
 if(at===39.8){flash(O,21,'#ffc482');sound(1,.8,.6)}
}
function tick(dt){
 const next=events.find(([a])=>a>t+1e-7),prev=t
 t=Math.min(practice.end,Math.round((t+dt)*1e7)/1e7,next?.[0]??Infinity)
 const elapsed=t-prev
 pos=ids.map(i=>auto||i!==me?path(i,t):push?atRadius(push,dist(push)+11*unit*clamp((t-20.1)/.55)):walk(pos[i],elapsed))
 stepSprint(elapsed)
 const p=pos[me]
 if(dist(p)>=299.999)return fail(push?'被推出場外。擊退距離 11 米，起點要離中心不到 10 米。':'碰到場地邊界。')
 if(t>=13.8&&t<19.6){
  const q=whirls.find(q=>inside(p,q,1.25))
  if(q){sound(0,1.42,.46);return fail('踩到旋風。王浮起時往內走一步，別走回落點。',q)}
 }
 if(t>=20.1&&t<31.2&&inPillar(p))return fail('踏入中央巨柱。等藍色方形消失再回中。')
 if(fields.some(f=>t>=f.active&&inside(p,f.p,5)))return fail('踏入超新星。沿黑洞內側繞開。')
 if(next&&t===next[0])resolve(t)
 if(t>=practice.end){run=ready=false;keys.clear()}
 else if(!death&&dt-elapsed>1e-6)tick(dt-elapsed)
}
