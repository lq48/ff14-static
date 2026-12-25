const arenaTexture=practice.terrain || practice.art
// Map the supplied circular floor to the full 21 m radius.
mesh(new THREE.CylinderGeometry(300,296,14,192),0x292628,0,-7.3,0)
const floorMap=new THREE.TextureLoader().load(arenaTexture,()=>{revision++})
floorMap.colorSpace=THREE.SRGBColorSpace
floorMap.anisotropy=Math.min(8,gl.capabilities.getMaxAnisotropy())
if(!practice.terrain){
  floorMap.repeat.set(596/643,596/647)
  floorMap.offset.set(31/643,18/647)
}
const floor=new THREE.Mesh(new THREE.CircleGeometry(300,256),new THREE.MeshStandardMaterial({
 map:floorMap,color:0xc3cbd6,bumpMap:floorMap,bumpScale:.9,roughness:.78,metalness:.08,
 emissiveMap:floorMap,emissive:0x484244
}))
floor.rotation.x=-pi/2;scene.add(floor)
function rim(r1,r2,color,opacity,h){
 const hoop=new THREE.Mesh(new THREE.RingGeometry(r1,r2,256),new THREE.MeshBasicMaterial({
 color,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}))
 hoop.rotation.x=-pi/2;hoop.position.y=h;scene.add(hoop)
}
if(practice.terrain){
 // Pale boundary at 21 m with a violet halo outside the playable circle.
 rim(298.7,301.3,0xecf6ff,1,.12)
 for(let j=0;j<30;j++){
  rim(301.3+j,302.3+j,0x7884ff,.82*Math.exp(-j/10),.07)
  if(j<12)rim(297.7-j,298.7-j,0x938aff,.29*Math.exp(-j/4),.08)
 }
}else{
 rim(298.5,300.7,0xffce96,.97,.12)
 rim(300.7,302.5,0xff6436,.8,.09)
 for(let j=1;j<=14;j++){
  const opacity=.22*Math.exp(-j/4)
  rim(298.5-j,299.5-j,0xff7231,opacity,.08)
  rim(302.5+(j-1)*2,302.5+j*2,0xff5726,opacity,.05)
 }
}
// World-space waymarks stay fixed when the encounter rotates.
const markerLabels=[]
const waymarks=[{"name":"A","position":[0,114],"color":"#ff727b"},{"name":"1","position":[-129,63],"color":"#ff856f"},{"name":"2","position":[129,63],"color":"#ffd66e"},{"name":"3","position":[0,-144],"color":"#75baff"},{"name":"4","position":[0,0],"color":"#ef9fff"},{"name":"B","position":[258,90],"color":"#ffda64"},{"name":"C","position":[-111,-252],"color":"#68cdfd"}]
for(let {name,position:[x,y],color} of waymarks){
 const square=/[1-4]/.test(name),sides=square?4:40,r=square?20:15
 let pillar=mesh(new THREE.CylinderGeometry(r,r,44,sides,1,true),color,x,22,-y,scene,true)
 pillar.rotation.y=square?pi/4:0
 Object.assign(pillar.material,{transparent:true,opacity:.12,depthWrite:false,side:THREE.DoubleSide})
 for(let h of [1,4,38]){
  let band=mesh(new THREE.RingGeometry(r-1.3,r,sides),color,x,h,-y,scene,true)
  band.rotation.x=-pi/2;band.rotation.z=square?pi/4:0
  Object.assign(band.material,{transparent:true,opacity:h>10?.45:.85,depthWrite:false,side:THREE.DoubleSide})
 }
 const tag=document.createElement('canvas');tag.width=tag.height=128
 const pen=tag.getContext('2d')
 pen.textAlign='center';pen.textBaseline='middle';pen.font='900 100px Arial'
 pen.lineWidth=11;pen.strokeStyle='#121b30';pen.strokeText(name,64,69)
 pen.shadowBlur=11;pen.shadowColor=pen.fillStyle=color;pen.fillText(name,64,69)
 const map=new THREE.CanvasTexture(tag);map.colorSpace=THREE.SRGBColorSpace
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,opacity:.9}))
 sprite.scale.set(25,25,1);sprite.position.set(x,34,-y);scene.add(sprite);markerLabels.push({sprite,pillar})
}

// Low-poly articulated silhouettes. Each rigid piece is batched by joint.
const joint=(parent,x=0,y=0,z=0)=>{
 const g=new THREE.Group();parent.add(g);g.position.set(x,y,z);return g
}
function buildBoss(i){
 const king=i===1,knight=i===2,root=joint(scene),core=joint(root),wings=[],tail=[]
 const scale=king?1.25:knight?.86:.92
 core.scale.setScalar(scale)
 const iron=[0x572d50,0x263551,0x7789a8][i],hide=[0x31162d,0x131d30,0x2c2043][i]
 const edge=[0xff8873,0xe6be76,0xddeafa][i],glow=[0xff47ab,0x5febff,0xff535e][i]
 const skin=[0x9b3656,0x355896,0x793052][i]
 const V=p=>new THREE.Vector3(...p),Y=V([0,1,0])
 function rock(g,c,p,size){let a=mesh(new THREE.DodecahedronGeometry(1),c,...p,g);a.scale.set(...size);return a}
 function bar(g,c,a,b,w,r=0){
  const d=V(b).sub(V(a)),m=mesh(new THREE.CylinderGeometry(r,w,d.length(),6),c,...mix(a,b,.5),g)
  m.quaternion.setFromUnitVectors(Y,d.normalize());return m
 }
 function sheet(g,col,a,b,c){
  const geo=new THREE.BufferGeometry().setFromPoints([V(a),V(b),V(c)])
  geo.computeVertexNormals();mesh(geo,col,0,0,0,g)
 }
 for(let side of [-1,1]){
  let wing=joint(core,side*(knight?6:10),knight?12:6,-3);wings.push(wing)
  const P=(x,y,z)=>[side*x,y,z]
  let shoulder=P(0,0,0),elbow=king?P(17,26,-6):knight?P(14,15,-5):P(16,12,-3)
  let wrist=king?P(31,43,-12):knight?P(34,21,-12):P(35,13,-9)
  bar(wing,iron,shoulder,elbow,4,3);bar(wing,edge,elbow,wrist,3.2,1.3)
  bar(wing,edge,wrist,king?P(34,55,-17):P(40,23,-17),2.6)
  let tips=(king?[[62,-2,-21],[44,-10,-27],[26,-14,-27],[8,-17,-23]]:
    knight?[[54,11,-19],[41,-2,-20],[27,-9,-25],[9,-15,-22]]:
    [[60,-5,-20],[42,-12,-27],[23,-15,-25],[6,-12,-21]]).map(v=>P(...v))
  for(let j=0;j<tips.length;j++){
   let q=tips[j]
   bar(wing,j===0?edge:iron,wrist,q,j===0?2.4:1.45)
   if(j){
    let a=tips[j-1],scallop=mix(mix(a,q,.5),wrist,.22)
    sheet(wing,skin,wrist,a,scallop);sheet(wing,j===1?iron:skin,wrist,scallop,q)
   }
  }
  sheet(wing,iron,wrist,elbow,tips[3]);sheet(wing,skin,shoulder,elbow,tips[3])
  if(king)for(let j=0;j<3;j++)bar(wing,edge,P(13+j*5,20+j*6,-6),P(10+j*6,35+j*8,-12),2.1)
 }
 const head=joint(core,0,knight?22:king?19:4,knight?0:king?13:23)
 if(knight){
  rock(core,iron,[0,8,0],[7,11,5]);rock(core,hide,[0,-2,0],[8,7,6])
  rock(head,edge,[0,0,0],[5.7,7,5.4]);rock(head,hide,[0,-1,4],[5,3,2])
  bar(head,0xe33c51,[0,4,0],[0,13,-9],3,2)
  bar(head,0xc72343,[0,13,-9],[0,0,-21],3)
  for(let s of [-1,1]){
   bar(head,edge,[s*4,2,0],[s*10,13,-7],2.4)
   rock(head,glow,[s*2,-1,6],[1.6,.65,.6])
   rock(core,edge,[s*8,12,0],[6,4,5]);bar(core,iron,[s*8,11,0],[s*12,1,4],3,2)
   bar(core,edge,[s*12,1,4],[s*14,0,10],2,2.6)
   bar(core,iron,[s*3,-3,0],[s*6,-22,s*3],3.1,2)
   rock(core,hide,[s*6,-22,1+s*3],[2.8,2,5])
   bar(core,0xca334e,[s*3,3,-2],[s*10,-23,-13],4.2)
  }
  bar(core,0xeec786,[-24,-26,7],[-5,32,10],1.1,1.1)
  bar(core,edge,[-5,32,10],[0,48,11],3.6)
  rock(core,glow,[-6,30,10],[3,4,2])
 }else{
  rock(core,iron,[0,0,0],king?[15,21,13]:[15,13,23])
  bar(core,iron,[0,3,4],head.position.toArray(),11,7)
  rock(head,hide,[0,0,0],[9,8,11]);rock(head,iron,[0,-2,9],[6.8,4.8,8])
  rock(head,glow,[0,-4,14],[5,.85,2.2])
  for(let s of [-1,1]){
   rock(head,glow,[s*5.9,1,7],[2.1,1.25,2.3])
   bar(head,edge,[s*5,3,0],[s*(king?14:10),king?19:10,-10],3.2)
   bar(head,iron,[s*6,0,0],[s*15,4,-6],3)
   bar(head,edge,[s*4,-2,13],[s*4,-8,14],1.3)
   rock(core,iron,[s*11,-6,-5],[7,10,8])
   bar(core,hide,[s*11,-7,-5],[s*12,-21,-6],5,3)
   rock(core,iron,[s*12,-21,-3],[4,3,7])
   bar(core,iron,[s*10,8,5],[s*20,-2,9],5,3.5)
   bar(core,hide,[s*20,-2,9],[s*18,-13,14],3.6,2.3)
   for(let j=-1;j<=1;j++)bar(core,edge,[s*18+j*1.8,-12,14],[s*17+j*2,-17,19],1.2)
   for(let j=0;j<4;j++)bar(core,king?edge:glow,[s*7,9,8-j*5],[s*(12+j),king?17:24-j,-j*6],2.6)
  }
  if(king)for(let j=0;j<4;j++)rock(core,j===0?glow:edge,[0,9-j*5,12],[8-j,3,3])
  let prev=core
  for(let j=0;j<6;j++){
   const q=joint(prev,0,j?0:-5,j?-9:-10);tail.push(q)
   bar(q,iron,[0,0,0],[0,0,-10],6-j,5-j)
   bar(q,j===5?edge:skin,[0,2,0],[0,7,-6],2.4)
   prev=q
  }
 }
 // One draw call per moving joint; retain flat-shaded facets.
 function pack(g){
  let points=[],colors=[]
  for(let m of [...g.children]){
   if(!m.isMesh)continue
   m.updateMatrix()
   let geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry
   geo.applyMatrix4(m.matrix)
   let attr=geo.getAttribute('position')
   for(let j=0;j<attr.count;j++){
    points.push(attr.getX(j),attr.getY(j),attr.getZ(j))
    colors.push(...m.material.color.toArray())
   }
   g.remove(m);m.geometry.dispose();geo.dispose();m.material.dispose()
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.72,emissive:0x0b0810})
  g.add(new THREE.Mesh(geo,mat))
 }
 for(let g of [core,head,...tail,...wings])pack(g)
 const shadow=mesh(new THREE.CircleGeometry(1,36),0x030618,0,.35,0,root,true)
 shadow.rotation.x=-pi/2;shadow.scale.set(king?32:22,king?20:14,1)
 Object.assign(shadow.material,{transparent:true,depthWrite:false})
 root.userData={core,wings,head,tail,shadow}
 return root
}
const trio=[0,1,2].map(buildBoss)
