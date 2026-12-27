const unit=300/practice.radius,$=id=>document.getElementById(id),names=practice.roles,pi=Math.PI,tau=2*pi,rad=300
const colors=['#81b6ff','#81b6ff','#66edbd','#66edbd','#66edbd','#ff9288','#ff9288','#ff9288'],gold='#ffda91'
const cameraLimit=20*unit,defaultPitch=.67,thirdPersonFov=44.7
function setMode(value){
 overhead=value
 cam.fov=overhead?52:thirdPersonFov
 cam.updateProjectionMatrix()
 $('mode').textContent=value?'第三人稱':'切換俯視'
}
function resetCamera(){
 pitch=defaultPitch
 wanted=cameraLimit
 setMode(false)
}
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(thirdPersonFov,1,.6,4000),gl=new THREE.WebGLRenderer({alpha:true,antialias:true})
const view=$('view'),hud=$('hud'),ctx=hud.getContext('2d')
view.prepend(gl.domElement)
function mesh(g,c,x,y,z,parent=scene,flat=false){
 let m=new THREE.Mesh(g,flat?new THREE.MeshBasicMaterial({color:c}):new THREE.MeshStandardMaterial({color:c,roughness:.55}));m.position.set(x,y,z);parent.add(m);return m}
scene.add(new THREE.HemisphereLight(0xddeeff,0x6582ab,2))
let light=new THREE.DirectionalLight(0xffefcc,2.6);light.position.set(-200,500,240);scene.add(light)
function ring(c,x,y,r,col,w=1,fill=''){c.beginPath();c.arc(x,y,r,0,tau);if(fill){c.fillStyle=fill;c.fill()}c.lineWidth=w;c.strokeStyle=col;c.stroke()}
const decal=document.createElement('canvas'),ink=decal.getContext('2d')
decal.width=decal.height=1024
const marks=new THREE.CanvasTexture(decal)
marks.colorSpace=THREE.SRGBColorSpace;marks.generateMipmaps=false;marks.minFilter=THREE.LinearFilter
const overlay=new THREE.Mesh(new THREE.PlaneGeometry(660,660),new THREE.MeshBasicMaterial({map:marks,transparent:true,depthWrite:false}))
overlay.rotation.order='YXZ';overlay.rotation.x=-pi/2;overlay.position.y=.2;scene.add(overlay)
const orb=new THREE.SphereGeometry(1,16,12)
let actors=names.map((n,i)=>{
 const g=new THREE.Group();scene.add(g)
 const dye=colors[i],dark=0x242041,trim=0xffcb6c
 const hair=[0x733f32,0xdfba85,0xebe0ce,0x573956,0xca8262,0x45466b,0xf5c372,0x9f4855][i]
 const skin=[0xffd1ab,0xf8bb93,0xd38a61,0xffd1af][i%4]
 function ball(col,x,y,z,w,h,d,parent=g,flat=false){
   let obj=mesh(orb,col,x,y,z,parent,flat);obj.scale.set(w,h,d);return obj
 }
 let limbs=[]
 for(let side of [-1,1]){
  for(let arm of [false,true]){
   let limb=new THREE.Group();g.add(limb);limbs.push(limb);limb.position.set(side*(arm?5.1:2.25),arm?15:7,0)
   if(arm){
    ball(dye,side*.7,-1.5,0,2.5,3,2.6,limb)
    ball(skin,side*1.1,-4.4,-.7,1.8,2,1.9,limb)
   }else{
    ball(dark,0,-2,0,1.8,3,1.8,limb)
    ball(0x452f35,0,-5,-.75,2.1,2,3,limb)
   }
  }
 }
 mesh(new THREE.CylinderGeometry(4.6,6.3,9,16),dye,0,11,0,g)
 mesh(new THREE.CylinderGeometry(6.2,6.4,1,16),trim,0,7,0,g)
 ball(dark,0,16,0,6.1,1.8,5.6)
 // Round face, tapered ears, layered hair and a two-leaf hairpin.
 ball(skin,0,23,0,8.05,7.5,7.25)
 ball(hair,0,24.9,2,8.65,8.2,7.55)
 ball(hair,0,29,-.75,8.35,4.85,7.3)
 for(let side of [-1,1]){
  const ear=mesh(new THREE.ConeGeometry(2.55,7,12),skin,side*9,23.3,0,g)
  ear.rotation.z=-side*1.08;ear.scale.z=.54
  ball(0xe68d7b,side*8.7,23,-1.05,1.9,.78,.36).rotation.z=side*.45
  ball(hair,side*6.55,25,-3.7,1.95,4.1,2.25).rotation.z=side*.22
  ball(0x2d1e36,side*3.07,22.85,-6.71,1.13,1.74,.6,g,true)
  ball(0xffffff,side*3.07-.22,23.46,-7.26,.41,.5,.21,g,true)
  ball(0xf78d8b,side*4.55,21.05,-5.75,1.24,.51,.43,g,true)
  ball(hair,side*3.9,28,-5.58,2.62,2.95,1.93).rotation.z=-side*.45
 }
 ball(hair,.45,28.25,-6.24,2.9,3.35,1.81).rotation.z=-.55
 ball(0x9f5253,0,20.7,-6.94,.87,.38,.26,g,true)
 for(let side of [-1,1])ball(dye,side*1.44,34.65,.35,1.36,2.96,1.06).rotation.z=-side*.88
 ball(trim,0,33.6,0,1.36,1.36,1.36)
 ball(dye,0,12.4,4.4,5.2,5.25,2.05)
 mesh(new THREE.OctahedronGeometry(2.15),trim,0,12.5,6.45,g)
 g.userData={limbs,step:0};return g
})
let W,H,ang=0,t=practice.start,me=Math.max(0,names.indexOf(query.get('role'))),run=false,auto=false,pos,tw,po,spread,links,owners,old={},errors=[],keys=new Set()
let yaw=0,pitch=defaultPitch,zoom=cameraLimit,wanted=cameraLimit,overhead=false,drag=null,ready=true
function resize(){W=view.clientWidth;H=view.clientHeight;let d=Math.min(devicePixelRatio,2);gl.setPixelRatio(d);gl.setSize(W,H,false);hud.width=W*d;hud.height=H*d;ctx.setTransform(d,0,0,d,0,0);cam.aspect=W/H;cam.updateProjectionMatrix()}
function body(){
 const f=Math.min(1,fall/1.15)
 return pos[me].map((n,i)=>n+flight[i]*f)
}
function follow(){
 const [x,y]=rot(body()),r=zoom*Math.cos(pitch)
 if(overhead){
  cam.position.set(0,405/Math.tan(26*pi/180)/Math.min(cam.aspect,1),.01);cam.lookAt(0,0,0)
 }else{
  cam.position.set(x-r*Math.sin(yaw),19+zoom*Math.sin(pitch),-y+r*Math.cos(yaw))
  cam.lookAt(x,19,-y);cam.rotateX(.105)
 }
 cam.updateMatrixWorld()
}
const rot=([x,y],a=ang)=>[x*Math.cos(a)+y*Math.sin(a),y*Math.cos(a)-x*Math.sin(a)],dist=(a,b=[0,0])=>Math.hypot(a[0]-b[0],a[1]-b[1]),mix=(a,b,f)=>a.map((x,i)=>x+(b[i]-x)*f)
const yd=([x,y])=>[x*unit,y*unit],clamp=x=>Math.min(1,Math.max(0,x))
let death=null,fall=0,direction=0,flight=[0,0],route=[],revision=0
function pick(a,n){a=a.slice();return Array.from({length:n},()=>a.splice(Math.floor(Math.random()*a.length),1)[0])}
// Isolated PCM samples from the Sound effects reel. Only trigger on resolution.
let ac,master,clips=[]
const playing=new Set()
function loadEffects(context){
 ac=context;master=ac.createGain();master.connect(ac.destination)
 clips=soundClips.map(data=>{
  const raw=Uint8Array.from(atob(data),a=>a.charCodeAt(0))
  const pcm=new DataView(raw.buffer,44),buf=ac.createBuffer(1,pcm.byteLength/2,24000)
  const channel=buf.getChannelData(0)
  for(let j=0;j<channel.length;j++)channel[j]=pcm.getInt16(2*j,true)/32768
  return buf
 })
 volume()
}
function unlockSound(){
 if(!$('sfx').checked)return
 try{
  if(!ac)loadEffects(new AudioContext())
  if(ac.state==='suspended')ac.resume().catch(()=>{$('level').textContent='未啟用'})
 }catch{$('sfx').checked=false;$('level').textContent='不可用'}
}
function stopEffects(){
 for(let src of playing)src.stop()
 playing.clear()
}
function volume(){
 const enabled=$('sfx').checked
 const v=enabled?Number($('vol').value)/100:0
 $('vol').disabled=!enabled;$('level').textContent=enabled?$('vol').value+'%':'靜音'
 if(master)master.gain.value=v
 if(!v)stopEffects()
}
$('sfx').onchange=()=>{volume();if(run)unlockSound()}
$('vol').oninput=volume
volume()
function sound(index,rate,gain){
 if(!ac||!master?.gain.value||!clips[index])return
 const src=ac.createBufferSource(),level=ac.createGain()
 src.buffer=clips[index];src.playbackRate.value=rate;level.gain.value=gain
 src.connect(level);level.connect(master);playing.add(src)
 src.onended=()=>{playing.delete(src);src.disconnect();level.disconnect()}
 src.start()
}
let sprintLeft=0,sprintCD=0
function sprint(){
 if(!death&&!auto&&(run||ready)&&!sprintCD){sprintLeft=10;sprintCD=60;revision++;update()}
}
$('sprint').onclick=sprint
function stepSprint(dt){
 sprintCD=Math.max(0,sprintCD-dt)
 if(sprintCD<1e-8)sprintCD=0
 sprintLeft=Math.max(0,sprintLeft-dt)
 if(sprintLeft<1e-8)sprintLeft=0
}
function fail(msg,origin,metres=50){
 if(death)return
 sprintLeft=0;death=msg;errors.push(msg);run=ready=false;keys.clear()
 flight=[0,0]
 if(origin){
  let p=pos[me],v=p.map((n,j)=>n-origin[j]);if(dist(v)<.01)v=dist(p)?p:[0,1]
  flight=v.map(n=>n/dist(v)*metres*unit)
 }
 $('log').textContent=msg
}
function walk(p,dt){
 if(death)return p
 const v=rot([+keys.has('d')-keys.has('a'),+keys.has('w')-keys.has('s')],(overhead?0:yaw)-ang)
 const distance=dt*6+Math.min(sprintLeft,dt)*1.8
 const a=v.map((z,i)=>p[i]+z*distance*unit/(dist(v)||1))
 return dist(a)>300?mix([0,0],a,300/dist(a)):a
}
function inCone(a,b){return dist(a)<.01||dist(b)<.01||a[0]*b[0]+a[1]*b[1]>=Math.SQRT1_2*dist(a)*dist(b)}
function screen(p,height=0){
 let [x,y]=rot(p),v=new THREE.Vector3(x,height,-y).project(cam)
 return v.z>1||v.z< -1?[-999,-999]:[(v.x+1)*W/2,(1-v.y)*H/2]
}
function label(p,s,c,dy=0,size=14,height=0){let [x,y]=screen(p,height);ctx.font='bold '+size+'px "Microsoft JhengHei",sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=4;ctx.strokeStyle='#07101e';ctx.strokeText(s,x,y+dy);ctx.fillStyle=c;ctx.fillText(s,x,y+dy)}
let mapOn=true
function drawMap(){
 const fallback=Math.min(73,Math.max(39,W*.087),H*.13)
 const {x,y,r}=practice.mapLayout?.()||{x:W-fallback-25,y:H-fallback-(W<550?64:55),r:fallback}
 const c=ctx,k=r/300
 c.save();c.translate(x,y)
 ring(c,0,0,r+16,'#8fa7c2',1,'#071222ed')
 ring(c,0,0,r,'#ae9165',1.5,'#1b2f47')
 ring(c,0,0,r*.5,'#44617c',1)
 c.textAlign='center';c.textBaseline='middle';c.font='bold 12px Arial'
 if($('help').checked)for(let i=0;i<4;i++){
  let a=i*pi/2,x=Math.sin(a),y=-Math.cos(a)
  c.beginPath();c.moveTo(0,0);c.lineTo(x*r,y*r);c.strokeStyle='#395574';c.lineWidth=1;c.stroke()
  c.fillStyle=i?'#e2edff':gold;c.fillText(['N','E','S','W'][i],x*(r+8),y*(r+8))
 }
 let [px,py]=rot(body())
 c.save();c.beginPath();c.arc(0,0,r,0,tau);c.clip()
 c.translate(px*k,-py*k);c.rotate(overhead?0:yaw)
 c.beginPath();c.moveTo(0,0);c.arc(0,0,r*2,-pi*.69,-pi*.31);c.fillStyle='#ffdc7e21';c.fill()
 c.restore()
 for(let i of ids){
  if(i===me||practice.hideTeammates)continue
  let [x,y]=rot(pos[i]);ring(c,x*k,-y*k,2.6,'#06111c',1,colors[i])
 }
 for(const {name,color,position:[x,y]} of waymarks){
  c.save();c.translate(x*k,-y*k)
  const a=r<55?5:6.2
  if(/[1-4]/.test(name)){c.fillStyle='#111c30';c.fillRect(-a,-a,a*2,a*2);c.strokeStyle=color;c.strokeRect(-a,-a,2*a,2*a)}
  else ring(c,0,0,a+.5,color,1,'#111c30')
  c.font='bold '+(r<55?9:11)+'px Arial';c.fillStyle=color;c.fillText(name,0,.7);c.restore()
 }
 if(dist(body())<310){
  practice.drawMarkers?.(c,k)
  c.translate(px*k,-py*k);c.rotate(overhead?0:yaw)
  c.fillStyle=gold;c.strokeStyle='#1b1722';c.lineWidth=1.2;c.beginPath();c.moveTo(0,-9);c.lineTo(5.5,6);c.lineTo(0,3);c.lineTo(-5.5,6);c.closePath();c.fill();c.stroke()
 }
 c.restore()
}
// 僅供顯示，判定、進度條和回放都保留原值。倒數未結束時避免提前顯示 0。
const practiceHalf = n => Math.round(n * 2) / 2
const practiceSeconds = n => n.toFixed(1) + ' 秒'
const countdownText = n => (n>0 ? Math.max(1,Math.ceil(n*10-1e-8))/10 : 0).toFixed(1)
const practiceRemaining = n => countdownText(n) + ' 秒'
function updateSprint(){
 const canSprint=!auto&&!death&&(run||ready)
 $('sprint').disabled=!canSprint||sprintCD>0
 $('sprint').style.setProperty('--remaining',sprintLeft*10+'%')
 $('sprintState').textContent=auto?'示範中':sprintLeft?'疾跑 '+practiceRemaining(sprintLeft)+' · 冷卻 '+practiceRemaining(sprintCD):sprintCD?'冷卻 '+practiceRemaining(sprintCD):!canSprint?'未啟用':'跑速 +30% · 10 秒'
 $('sprint').classList.toggle('cooling',sprintCD>0&&!sprintLeft)
}

