// Shared by the guide, eight-player preview and 3D drill. North is +Y.
const tenstrikeModel = (() => {
const names=['MT','ST','H1','H2','H3','D1','D2','D3']
const ids=names.map((_,i)=>i),pads=[[-129,63],[129,63],[0,-132]]
const startV=[[-110,-56],[-74,-112],[-148,0],[-36,-168],[36,-168],[148,0],[110,-56],[74,-112]]
const sides=[[2,0,1,3],[5,6,7,4]]
// Pad order is NW, NE, S. Both the route viewer and the playable drill
// use these coordinates and the same two sets of handoff times.
const retreats=[[-246,120],[246,120],[0,-271]]
function ballPlan(hit){
 const primary=[],reserve=[],outside=[],waiting=[],spots=[]
 sides.forEach((row,k)=>{
  const sign=k?1:-1,marked=row.filter(i=>hit.includes(i)),free=row.filter(i=>!hit.includes(i))
  if(marked.length)primary[k]=marked[0]
  if(marked.length===3)primary[1-k]=marked[1]
  if(marked.length>=2)primary[2]=marked.at(-1)
  reserve[k]=free.shift()
  // A reserve coming all the way from the bottom of the V stops short.
  waiting[k]=row.indexOf(reserve[k])===3?[sign*52,161]:[sign*89,224]
  if(marked.length===0||marked.length===2){
   reserve[2]=free.pop()
   waiting[2]=[sign*163,-202]
  }
  free.forEach((id,j)=>{outside.push(id);spots[id]=j?[sign*214,-140]:[sign*251,8]})
 })
 const paths=ids.map(i=>{
  const p=primary.indexOf(i),r=reserve.indexOf(i)
  const a=p>=0?pads[p]:r>=0?waiting[r]:spots[i]
  const b=p>=0?retreats[p]:r>=0?pads[r]:a
  return [[0,startV[i]],[8.3,startV[i]],[12.29,a],[14.3,a],[17.6,b],[19.3,b]]
 })
 return {hit,primary,reserve,outside,paths,v:[3,1,0,2][hit.filter(i=>sides[0].includes(i)).length]}
}
const plans=[]
for(let a=0;a<6;a++)for(let b=a+1;b<7;b++)for(let c=b+1;c<8;c++)plans.push(ballPlan([a,b,c]))

function routePoint(row,s){
 const k=row.findIndex(([at])=>at>s)
 if(k<0)return row.at(-1)[1]
 if(k===0)return row[0][1]
 const [a,p]=row[k-1],[b,q]=row[k]
 return p.map((v,i)=>v+(q[i]-v)*(s-a)/(b-a))
}

function fromNames(value){
 const picked=(value||'').split(',')
 return picked.length===3 ? plans.find(p=>p.hit.every(i=>picked.includes(names[i]))) : undefined
}
return {names,ids,pads,startV,sides,retreats,plans,routePoint,fromNames}
})()
