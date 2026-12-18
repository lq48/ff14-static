// 飛地動態站位的繪圖與動線核心，不包含示範攻略或帳號資料。
const world=([x,y])=>[x,-y],bound=(n,a,b)=>Math.min(b,Math.max(a,n));
const deg=Math.PI/180, TAU=Math.PI*2, clamp=x=>Math.max(0,Math.min(1,x)), ease=x=>x*x*(3-2*x);
const ring=(c,x,y,r,fill,stroke,w=1)=>{c.beginPath();c.arc(x,y,r,0,TAU);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}};
function line(c,x,y,X,Y,col,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=w;c.strokeStyle=col;c.stroke()}
function text(c,t,x,y,size,col,stroke=0){c.font='bold '+size+'px "Segoe UI",system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';if(stroke){c.lineWidth=stroke;c.strokeStyle='#0e201f';c.strokeText(t,x,y)}c.fillStyle=col;c.fillText(t,x,y)}
function shape(c,d,fill,stroke,width=1){const p=new Path2D(d);if(fill){c.fillStyle=fill;c.fill(p)}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(p)}}
function glow(c,col,blur){c.shadowColor=col;c.shadowBlur=blur}
function grad(c,r,colors){const g=c.createRadialGradient(0,0,0,0,0,r);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
function renderBusters(c,s,pts,q,editor,thumb,inspect){
 const steady=thumb;
 const marked=[];
 for(const [j,o] of s.layers.entries()){
  if(o.hide||o.type!=='buster')continue;
  const [x,y]=pts[o.a],t=q-o.hitAt/100;
  const charge=steady?0:clamp((t+.18)/.18)*(1-clamp(t/.06));
  const flare=steady?0:Math.sin(Math.PI*clamp(t/.14));
  const baseR=thumb?32:28;
  const r=baseR+(steady?0:3*(1-q))+charge*3-flare*2;
  marked.push(o.a);
  c.save();c.translate(x,y);
  if(flare>0){
   c.save();c.globalAlpha=flare;
   ring(c,0,0,r+5+clamp(t/.14)*16,null,'#ff563d',2.8);
   for(let z=0;z<8;z++){c.rotate(TAU/8);line(c,r+5,0,r+9+flare*7,0,'#ffaf88',2.4)}c.restore()
  }
  c.rotate(steady?0:q*1.85);
  const w=thumb?12:r*.31;
  glow(c,'#ff2d1e',thumb?0:4+charge*4+flare*5);
  ring(c,0,0,r-w/2,null,'#230d14',w+2.8);
  glow(c,'transparent',0);
  const count=thumb?10:19,d=TAU/count;
  for(let i=0;i<count;i++){
   const z=i*d,offset=d*.52;
   c.beginPath();c.arc(0,0,r,z,z+d*.73);c.arc(0,0,r-w,z+d*.73+offset,z+offset,true);c.closePath();
   c.fillStyle=flare>.5?'#ffb39b':charge>.48?'#ff5941':'#ff2c27';c.fill()
  }
  if(!thumb){
   ring(c,0,0,r+.2,null,'#ff6c5b98',1);
  }
  c.restore()
 }

}
const badgeTypes=['stack','burst','tag'];
const isBadge=o=>badgeTypes.includes(o?.type);
const isTarget=o=>isBadge(o)||o?.type==='buster';
const isArea=o=>o?.type==='stack'||o?.type==='burst';
function testArea(o,pts){
 const center=pts[o.a],inside=isRay(o)?Object.keys(pts).filter(k=>inRay(o,ray(o,pts),pts[k])):Object.keys(pts).filter(k=>Math.hypot(pts[k][0]-center[0],pts[k][1]-center[1])<=o.size+1e-6);
 const others=inside.filter(k=>k!==o.a),stack=o.type==='stack';
 return {inside,others,pass:stack?inside.length>=o.need:!others.length,
  brief:stack?inside.length+' / '+o.need:others.length?'波及 '+others.length+' 人':'安全'}
}
function isRay(o){return o?.type==='stack'&&o.linear===true}
function isPips(o){return o?.type==='tag'&&o.pips===true}
function fixedKind(o){return o?.type==='tower'||o?.type==='foe'}
function ray(o,p){
 const a=[o.x,-o.y],t=p[o.a],dx=t[0]-a[0],dy=t[1]-a[1],d=Math.hypot(dx,dy);
 const u=d>.001?[dx/d,dy/d]:[0,1],v=[-u[1],u[0]],len=d+(o.reach??200),b=a.map((z,i)=>z+len*u[i]);
 return {a,t,u,v,b,d,len,r:Math.atan2(u[1],u[0])}
}
function inRay(o,g,p){
 const x=p[0]-g.a[0],y=p[1]-g.a[1],f=x*g.u[0]+y*g.u[1];
 return f>=-1e-6&&f<=g.len+1e-6&&Math.abs(x*g.v[0]+y*g.v[1])<=o.width/2+.0001
}
function coverage(o,p){
 const inside=Object.keys(p).filter(k=>Math.hypot(p[k][0]-o.x,p[k][1]+o.y)<=o.size+.000001);
 return {inside,pass:inside.length===o.need,brief:inside.length+' / '+o.need}
}
function isOn(o,t){
 return !o.hide&&t*100>=(o.begin??0)-1e-5&&t*100<=(o.until??100)+1e-5
}
function pathNodes(doc,key,n,k){
 const s=doc[key][n];
 return [startOf(key,n,k,doc),...(s.paths?.[k]||[]),s.end[k]]
}
function lengths10(nodes){
 const d=[0];
 for(let i=1;i<nodes.length;i++)d.push(d[i-1]+Math.hypot(nodes[i][0]-nodes[i-1][0],nodes[i][1]-nodes[i-1][1]));
 return d
}
function along10(nodes,d){
 if(d<=0)return nodes[0];if(d>=1)return nodes.at(-1);
 const lens=lengths10(nodes),dist=d*lens.at(-1);
 for(let i=1;i<nodes.length;i++){
  if(lens[i]>=dist&&lens[i]>lens[i-1]){
   const q=(dist-lens[i-1])/(lens[i]-lens[i-1]);
   return nodes[i-1].map((x,j)=>x+(nodes[i][j]-x)*q)
  }
 }
 return nodes.at(-1)
}
function position9(doc,key,n,k,q,linear){
 const s=doc[key][n],v=s.motion?.[k];
 const progress=clamp(v?(100*q-v[0])/(v[1]-v[0]):(q-.05)/.48);
 const d=linear?progress:ease(progress);
 if(s.paths?.[k]?.length)return world(along10(pathNodes(doc,key,n,k),d));
 const a=world(startOf(key,n,k,doc)),b=world(s.end[k]);
 return [a[0]+(b[0]-a[0])*d,a[1]+(b[1]-a[1])*d]
}
function isShape15(o){return ['circle','donut','rect','cone'].includes(o.type)}
function isMoving15(s,k){return !!s.motion?.[k]||!!s.paths?.[k]?.length}
function resolve15(o,s){
 if(!isShape15(o)||o.strike15==null)return o;
 const start=o.begin??0,end=o.until??100,after=o.defer15&&o.a?(s.motion?.[o.a]?.[1]??53):0;
 const first=Math.max(start,after),delay=first-start;
 return {...o,begin:first,until:Math.min(100,end+delay),strike15:bound(o.strike15+delay,first,Math.max(first,Math.min(100,end+delay)))}
}
function goldArrow(c,x,y,r,z,thumb=false){
 c.save();c.translate(x,y);c.rotate(r);c.scale(z,z);c.lineJoin='round';
 if(!thumb)glow(c,'#ff8e19cf',6);
 const g=c.createLinearGradient(-27,0,10,0);
 g.addColorStop(0,'#ff752000');g.addColorStop(.68,'#ffab13d0');g.addColorStop(1,'#ffe066');
 shape(c,'M-33 -16H-6L10 0 -6 16H-33L-17 0Z',g);
 shape(c,'M-10 -16L8 0 -10 16 -3 16 14 0 -3 -16Z','#ffffc0','#ffbf35',1.7);
 c.restore()
}
// Local +X is the target's facing direction. The rear cutout is centred on -X.
function foeMark(c,p,r,size,thumb=false,positional=true){
 c.save();c.translate(...p);c.rotate(r);c.scale(size/100,size/100);
 const edge=positional?Math.PI*.75:Math.PI;
 function arc(rad,width,ink){
  c.beginPath();c.arc(0,0,rad,-edge,edge);c.lineWidth=width;c.strokeStyle=ink;c.stroke()
 }
 c.lineCap='butt';ring(c,0,0,99,'#8b14211a');
 if(positional){
  c.beginPath();c.moveTo(0,0);c.arc(0,0,100,-edge,edge);c.closePath();
  c.fillStyle='#ec364514';c.fill()
 }
 arc(99,thumb?13:8,'#571721');arc(74,thumb?7:4,'#641e2a');
 glow(c,'#ff233d99',thumb?0:5);
 arc(99,thumb?9:5.7,'#ff4053');arc(74,thumb?5:2.7,'#ff6271');
 arc(98,1.4,'#ffaeaf');
 glow(c,'transparent',0);
 const inset=positional?99:54;
 c.save();c.translate(inset,0);
 glow(c,'#fa283b90',4);
 shape(c,'M-2 -25 Q32 -24 50 0 Q32 24 -2 25 L7 12 Q22 11 29 0 Q22 -11 7 -12Z','#ff4554','#ff999d',2.7);
 shape(c,'M-7 -6 L16 -5 24 0 16 5 -7 6 -13 0Z','#781620','#ff8890',3.4);
 c.restore();
 if(!thumb)for(const sign of [-1,1]){
  c.save();c.translate(0,sign*85);
  shape(c,'M-7 -12 L11 0 -7 12 -2 12 17 0 -2 -12Z','#ff888b','#ff4554',2);
  shape(c,'M-4 -4 L1 0 -4 4 -10 0Z','#ff8f92');c.restore()
 }
 c.restore()
}

function drawStackFill(c,o,pts,q,raw,thumb){
 const settled=raw||thumb||q>=o.hitAt/100;
 if(!settled&&q*100<(o.warnAt??0))return false;
 const fade=settled?1:.28+.045*Math.cos(q*19),ink=settled?o.color:'#ffda64';
 c.save();let p=new Path2D();
 if(isRay(o)){
  const g=ray(o,pts);c.translate(...g.a);c.rotate(g.r);p.rect(0,-o.width/2,g.len,o.width)
 }else{c.translate(...pts[o.a]);p.arc(0,0,o.size,0,TAU)}
 c.globalAlpha=fade*o.alpha/100;c.fillStyle=ink;c.fill(p);
 if(!settled&&o.preview)c.setLineDash([8,8]);
 c.globalAlpha=settled?.92:.68;c.strokeStyle=settled?ink:'#ffea91';c.lineWidth=thumb?6:settled?2.7:2.3;
 glow(c,settled?ink+'66':'#ffe28c90',settled?3:5);c.stroke(p);
 if(!raw&&!thumb&&settled){const f=clamp((q-o.hitAt/100)/.13);c.globalAlpha=Math.sin(f*Math.PI)*.35;c.fillStyle='#fff4c4';c.fill(p)}
 c.restore();return settled
}
function stackSymbols(c,o,p,q,focus,steady,thumb){
 const [x,y]=p[o.a],phase=steady?1:.5+.5*Math.sin(q*17-1.3),pulse=steady?0:1-phase;
 const z=thumb?.68:1;
 if(isRay(o)){
  const g=ray(o,p);foeMark(c,g.a,g.r,30,thumb,o.positional!==false);
  c.save();c.translate(...g.a);c.rotate(g.r);
  const mid=bound(g.d,Math.min(105,g.len/2),Math.max(g.len-89,g.len/2)),gap=Math.min(64,g.len*.28);
  for(const side of [-1,1])for(const step of [-1,0,1])goldArrow(c,mid+step*gap,side*(o.width/2+5+12*pulse),-side*Math.PI/2,z*.93,thumb);
  c.restore()
 }else{
  const radius=Math.max(36,o.size+(pulse*18)-6);
  for(let i=0;i<4;i++){const a=(i+.5)*Math.PI/2;goldArrow(c,x+radius*Math.cos(a),y+radius*Math.sin(a),a+Math.PI,z*1.24,thumb)}
 }
 if(thumb)return;
 ring(c,x,y,focus?25:23,null,'#ffdf73',focus?3:1.7);
 goldArrow(c,x,y-40-6*pulse,Math.PI/2,.68)
}
const dotSets=[[],[[0,0]],[[0,-.55],[0,.55]],[[-1,.85],[0,0],[1,-.85]],[[-.62,-.62],[.62,-.62],[-.62,.62],[.62,.62]],[[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],[-1,0,1].flatMap(x=>[[x,-.6],[x,.6]]),[-1,0,1].flatMap(x=>[[x,-1],[x,1]]).concat([[0,0]]),[-1.5,-.5,.5,1.5].flatMap(x=>[[x,-.6],[x,.6]])];
const pipInk=n=>n%2?'#58baff':'#ff6258';
function drawPips(c,o,pts,active,thumb){
 const [x,y]=headAt(o,pts),n=+o.sig,dots=dotSets[n],ink=pipInk(n);
 if(thumb){ring(c,x,y,14,ink);return}
 c.save();c.translate(x,y-5);
 const s=13,w=Math.max(...dots.map(p=>Math.abs(p[0])))*s+11,h=Math.max(...dots.map(p=>Math.abs(p[1])))*s+10;
 c.beginPath();c.roundRect(-w,-h,2*w,2*h,9);c.fillStyle='#0c1524dd';c.fill();c.lineWidth=active?2:1.3;c.strokeStyle=active?'#f9dd8e':ink+'b8';c.stroke();
 for(const [dx,dy] of dots){
  ring(c,dx*s,dy*s,5.35,ink,'#ffffffce',1.3);
  ring(c,dx*s-1.2,dy*s-1.4,1.55,'#ffffffb0')
 }
 c.restore()
}
function drawTower(c,o,pts,q,raw,thumb){
 const status=coverage(o,pts),hit=raw||thumb||q>=o.hitAt/100,k=hit?(status.pass?'#71e7be':'#ff867b'):o.color;
 c.save();c.translate(o.x,-o.y);c.globalAlpha=hit?o.alpha/100:.12;
 ring(c,0,0,o.size,k);c.globalAlpha=1;
 ring(c,0,0,o.size,null,k,thumb?6:3);ring(c,0,0,Math.max(1,o.size-7),null,k+'88',1.6);
 if(!thumb){
  const h=o.size+15;
  for(let j=0;j<o.need;j++){
   const x=(j-(o.need-1)/2)*Math.min(16,1.55*o.size/o.need);
   ring(c,x,0,5,status.inside.length>j?k:'#112923',k,1.7)
  }
  c.beginPath();c.roundRect(-28,-h-13,56,26,9);c.fillStyle='#112323';c.fill();c.lineWidth=1.5;c.strokeStyle=k;c.stroke();
  text(c,status.inside.length+' / '+o.need,0,-h,16,k)
 }
 c.restore();return hit
}

function areaFill(c,o,pts,q,raw,thumb){
 if(o.type==='stack')return drawStackFill(c,o,pts,q,raw,thumb);
 const dt=q-o.hitAt/100,early=!raw&&!thumb&&dt<0;
 if(early&&!o.preview)return false;
 const [x,y]=pts[o.a],p=raw||thumb||early?1:clamp(dt/.07);
 c.save();c.translate(x,y);
 if(early)c.setLineDash([8,7]);
 c.globalAlpha=(early?.24:.32+.68*p)*o.alpha/100;
 ring(c,0,0,o.size,o.color);
 c.globalAlpha=early?.72:.96;
 ring(c,0,0,o.size,null,o.color,thumb?6:early?1.8:2.7);
 if(!early&&!thumb){
  c.globalAlpha=.34;ring(c,0,0,Math.max(1,o.size-5),null,o.color,1.3);
  if(p<1){c.globalAlpha=(1-p)*.77;ring(c,0,0,o.size*(.80+.20*p),null,'#fff9d8',3)}
 }
 c.restore();return !early
}
function headAt(o,pts){
 const [x,y]=pts[o.a];return [x,y-51]
}
function drawSig(c,o,pts,selectedNow,thumb){
 if(isPips(o))return drawPips(c,o,pts,selectedNow,thumb);
 const [x,y]=headAt(o,pts);
 c.save();c.translate(x,y);
 if(thumb){ring(c,0,0,16,o.color);c.restore();return}
 const shade=c.createLinearGradient(0,-20,0,19);shade.addColorStop(0,'#283d46');shade.addColorStop(1,'#0e161d');
 glow(c,'#060f1790',5);
 shape(c,'M-8 14 L0 25 L8 14Z',o.color,'#0c1e22',2);
 c.beginPath();c.roundRect(-18,-19,36,36,9);c.fillStyle=shade;c.fill();
 c.strokeStyle=o.color;c.lineWidth=2.7;c.stroke();glow(c,'transparent',0);
 c.beginPath();c.roundRect(-14,-15,28,28,6);c.strokeStyle=o.color+'58';c.lineWidth=1;c.stroke();
 text(c,o.sig,0,-1,22,'#ffffff',1.4);
 if(selectedNow){c.beginPath();c.roundRect(-23,-24,46,46,12);c.strokeStyle='#fff1b4';c.lineWidth=1.8;c.setLineDash([5,5]);c.stroke()}
 c.restore()
}
function areaArrows(c,o,pts,q,inspect,steady,thumb){
 const stack=o.type==='stack',start=o.hitAt/100,dt=q-start;
 const settled=steady||dt>=0,focus=inspect&&!thumb;
 const snap=steady?0:Math.sin(clamp(dt/.14)*Math.PI);
 const phase=settled?0:(.5+.5*Math.sin(2*Math.PI*q*3-.8));
 const [x,y]=pts[o.a],radius=stack?(settled?o.size:Math.max(40,o.size*.76)+phase*15):(settled?o.size:39+phase*9);
 c.save();c.translate(x,y);
 if(focus){c.setLineDash([5,5]);ring(c,0,0,24,null,'#ffeeb2',2.6);c.setLineDash([])}
 if(!thumb&&!settled)ring(c,0,0,23,null,o.color,2.5);
 for(let j=0;j<4;j++){
  c.save();c.rotate((stack?0:Math.PI/4)+j*Math.PI/2);c.translate(0,-Math.max(29,radius));
  if(stack)c.rotate(Math.PI);
  let scale=thumb?.69:stack?(settled?1:1.12):(settled?.69:.87);
  scale*=1+snap*.25;c.scale(scale,scale);
  glow(c,'#0a111dba',3);
  if(stack){
   shape(c,'M0 -17 L16 -1 H8 V12 H-8 V-1 H-16Z',o.color,'#332218',2.6);
   shape(c,'M-10 -3 L0 -13 L10 -3 L0 -8Z','#fff6d4');
   if(!settled)shape(c,'M-8 16H8V21H-8Z',o.color,'#281d1a',1.8)
  }else{
   shape(c,'M-13 -3 L0 -17 L13 -3 V7 L0 -5 L-13 7Z',o.color,'#341621',2.3);
   if(!settled)shape(c,'M-10 9L0 0L10 9V16L0 7L-10 16Z',o.color,'#341621',1.6)
  }
  c.restore()
 }
 c.restore()
}
function paintBadges(c,s,pts,q,editor,thumb,activeDraw){
 const steady=thumb;
 const layers=s.layers.filter(o=>!o.hide&&isBadge(o));
 for(const o of layers)if(o.type==='stack')stackSymbols(c,o,pts,q,false,steady,thumb);else if(isArea(o))areaArrows(c,o,pts,q,false,steady,thumb);
 if(thumb)for(const o of layers)if(o.type==='tag')drawSig(c,o,pts,false,true)
}
function paintGeom(o,pts){
 const a=o.a?pts[o.a]:[o.x,-o.y],ang=(o.angle-90)*deg;
 const b=o.type==='line'&&o.b?pts[o.b]:[a[0]+Math.cos(ang)*o.size,a[1]+Math.sin(ang)*o.size];
 const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),r=Math.atan2(dy,dx);
 return {a,b,r,len,rot:(r/deg+450)%360}
}
function pathFor(o,len){
 const path=new Path2D(),w=o.width,ang=o.arc*deg/2;
 switch(o.type){
  case 'circle':path.arc(0,0,len,0,TAU);break;
  case 'donut':path.arc(0,0,len,0,TAU);path.moveTo(o.inside,0);path.arc(0,0,o.inside,0,TAU,true);break;
  case 'cone':path.moveTo(0,0);path.arc(0,0,len,-ang,ang);path.closePath();break;
  case 'rect':case 'line':path.rect(0,-w/2,len,w);break;
  case 'arrow':{const neck=len-Math.min(.48*len,1.15*w);path.moveTo(0,w/2);path.lineTo(neck,w/2);path.lineTo(neck,w);path.lineTo(len,0);path.lineTo(neck,-w);path.lineTo(neck,-w/2);path.lineTo(0,-w/2);path.closePath();break}
 }return path
}
function drawLayers(c,s,pts,q,editor,editingShape,thumb){
 const impact=clamp((q-.58)/.09),flash=Math.sin(Math.PI*clamp((q-.58)/.19)),raw=false;
 let shown=[];
 c.save();
 for(const [idx,o] of s.layers.entries()){
  if(o.hide)continue;
  if(o.type==='tower'){if(drawTower(c,o,pts,q,raw,thumb))shown.push(idx);continue}
  if(o.type==='foe'){foeMark(c,[o.x,-o.y],(o.angle-90)*deg,o.size,thumb,o.positional!==false);shown.push(idx);continue}
  if(isBadge(o)){
   if(isArea(o)&&areaFill(c,o,pts,q,raw,thumb))shown.push(idx);continue
  }
  if(o.type==='buster'){
   const a=raw||thumb?1:q<o.hitAt/100?0:.22+.78*clamp((q-o.hitAt/100)/.065);
   if(a>0&&o.splash){
    shown.push(idx);const [x,y]=pts[o.a];c.save();c.globalAlpha=a;
    const w=thumb?5:2.2;
    c.translate(x,y);c.globalAlpha=a*o.alpha/100;ring(c,0,0,o.size,o.color);
    c.globalAlpha=a;ring(c,0,0,o.size,null,o.color,w);
    c.globalAlpha=a*.42;ring(c,0,0,o.size-3,null,o.color,1);c.restore()
   }
   continue
  }
  const point15=(o.strike15??58)/100;
  const strength15=o.strike15==null?impact:q<point15?0:.35+.65*clamp((q-point15)/.07);
  const flash15=o.strike15==null?flash:Math.sin(Math.PI*clamp((q-point15)/.19));
  const alpha=raw||thumb?1:o.mode==='hit'?strength15:o.mode==='move'?1-clamp((q-.53)/.05):1;
  if(alpha<=0)continue;
  const {a,r,len}=paintGeom(o,pts),early=o.mode==='early'&&!raw&&!thumb&&q<point15;
  shown.push(idx);c.save();c.translate(...a);c.rotate(r);c.lineJoin='round';
  if(o.type==='line'){
   c.globalAlpha=alpha;glow(c,o.color+'90',8);line(c,0,0,len,0,'#10202a',o.width+3);
   c.globalAlpha=alpha*Math.min(1,o.alpha/48);line(c,0,0,len,0,o.color,o.width);
   c.setLineDash([6,16]);c.lineDashOffset=-q*88;line(c,0,0,len,0,'#ffffffb5',Math.max(1,o.width/3))
  }else{
   const p=pathFor(o,len);c.fillStyle=o.color;c.strokeStyle=o.color;
   c.globalAlpha=alpha*o.alpha/100*(early?.37:1);if(!o.hollow)c.fill(p,'evenodd');
   c.globalAlpha=alpha*(early?.8:.98);c.lineWidth=thumb?5:2;
   if(early)c.setLineDash([8,6]);if((o.mode==='hit'||o.mode==='early')&&flash15>.01){glow(c,o.color,flash15*10);c.lineWidth+=flash15*2}
   c.stroke(p);
  }
  c.restore()
 }c.restore();
}


// SVG 負責場地與可拖曳的角色。共用的播放時鐘驅動 Canvas 圖層、座標、連線和狀態。
const startOf=(key,n,k,doc)=>doc[key][n].start[k]||doc[key][n].end[k];
const types=new Set(["circle","donut","cone","rect","line","arrow","tower","foe","stack","burst","buster","tag"]);
const safe=(v,d,lo,hi)=>Number.isFinite(v)?bound(v,lo,hi):d;
function effect(o,step,roles){
 if(!types.has(o.type)||o.hide)return null;
 if((o.a||isTarget(o))&&!roles.has(o.a)||o.b&&!roles.has(o.b))return null;
 const size=safe(o.size,80,5,1800);
 const after=o.mode==="hit"&&o.a?step.motion?.[o.a]?.[1]??53:0;
 const hit=Math.max(after,safe(o.strike15??o.hitAt,58,0,100));
 return resolve15({...o,x:safe(o.x,0,-1200,1200),y:safe(o.y,0,-1200,1200),
   color:/^#[\da-f]{6}$/i.test(o.color)?o.color:"#ff9858",size,
   need:Math.trunc(safe(o.need,2,1,8)),angle:safe(o.angle,0,-360,360),arc:safe(o.arc,90,1,360),
   alpha:safe(o.alpha,35,0,100),width:safe(o.width,80,1,1200),inside:safe(o.inside,size/2,0,size),
   reach:safe(o.reach,200,0,1800),hitAt:hit,strike15:hit,begin:safe(o.begin,0,0,100),until:safe(o.until,100,0,100),
   sig:o.pips?String(safe(+o.sig|0,1,1,8)):String(o.sig||"1").slice(0,3)},step)
}
function surface(svg,box){
 const [x,y,w,h]=box;
 let holder=svg.querySelector(".arena-plane");
 if(!holder){
   holder=document.createElementNS(svg.namespaceURI,"foreignObject");holder.classList.add("arena-plane");
   for(const [key,n] of Object.entries({x,y,width:w,height:h}))holder.setAttribute(key,n);
   const canvas=document.createElement("canvas");
   canvas.width=Math.ceil(1100*w/Math.max(w,h));canvas.height=Math.ceil(1100*h/Math.max(w,h));
   canvas.style.cssText="width:100%;height:100%;display:block";holder.style.pointerEvents="none";
   holder.append(canvas);svg.querySelector(".flr").after(holder);
 }
 const cv=holder.firstChild,c=cv.getContext("2d");
 c.setTransform(cv.width/w,0,0,cv.height/h,-x*cv.width/w,-y*cv.height/h);
 return c;
}
export function clockFrame(svg,box,step,from,to,base,paintToken,linearRoles){
 const c=surface(svg,box), roles=new Set(to.keys());
 const end=Object.fromEntries([...to].map(([k,p])=>[k,world(p)]));
 const start=Object.fromEntries([...to].map(([k,p])=>[k,step.start?.[k]||world(from.get(k)||p)]));
 const doc={track:[{...step,start,end}]};
 const layers=[...base,...step.layers].map(o=>effect(o,step,roles)).filter(Boolean);
 const p=Object.create(null),links=Array.from(svg.querySelectorAll(".teth .tl"));
 return q=>{
   for(const k of roles){
     const pt=position9(doc,"track",0,k,q,linearRoles?.has(k));p[k]=pt;paintToken(k,pt);
   }
   for(const link of links){
     const pt=p[link.dataset.k];if(pt){link.setAttribute("x2",pt[0]);link.setAttribute("y2",pt[1])}
   }
   c.clearRect(...box);
   const s={layers:layers.filter(o=>isOn(o,q))};
   drawLayers(c,s,p,q,false,false,false);
   paintBadges(c,s,p,q,false,false,false);
   renderBusters(c,s,p,q,false,false,false);
   for(const o of s.layers)if(o.type==="tag")drawSig(c,o,p,false,false);
   // 其他標記預兆可以先出現，命中範圍等到預定時點才呈現。
   svg.dataset.hits=s.layers.filter(o=>o.type==="foe"||q*100>=o.strike15).map(o=>o.type).join(" ");
 };
}
export function statuses(sc,i,q){
 const t=sc.steps.slice(0,i).reduce((v,s)=>v+s.secs,0)+sc.steps[i].secs*q;
 const list=new Map();let at=0;
 for(let n=0;n<=i;n++){
   const s=sc.steps[n];
   for(const e of s.status){
     const label=String(e.label||"").trim().slice(0,12);
     const since=at+s.secs*safe(e.begin,0,0,100)/100;
     if(!label||since>t)continue;
     const key=e.role+"|"+label,left=Math.ceil(since+safe(e.duration,5,0,999)-t-1e-6);
     if(left<=0)list.delete(key);else list.set(key,{role:e.role,label:label+" "+left});
   }
   at+=s.secs;
 }
 return [...list.values()];
}
