// 站位資料與純本機的舊資料讀取器。新資料只會產生飛地時間軸，不使用外站連結。
const NATIVE="fd21:", PREVIOUS="https://xivplan.netlify.app/#/plan/";
export const validArena=s=>typeof s==="string" && s.length<60000 &&
  (s.startsWith(NATIVE)?/^[A-Za-z0-9_-]+$/.test(s.slice(NATIVE.length)):
    s.startsWith(PREVIOUS)&&/^[A-Za-z0-9_%-]+$/.test(s.slice(PREVIOUS.length)));
const NAME_SLOT = {
  "MT": "MT", "ST": "ST", "H1": "H1", "H2": "H2", "H3": "H3", "D1": "D1", "D2": "D2", "D3": "D3", "D4": "D4",
  "Tank 1": "MT", "Tank 2": "ST", "Healer 1": "H1", "Healer 2": "H2",
  "Melee DPS 1": "D1", "Melee DPS 2": "D2", "Ranged DPS 1": "D3", "Ranged DPS 2": "D4",
  "DPS 1": "D1", "DPS 2": "D2", "DPS 3": "D3", "DPS 4": "D4"
};
export const slotOf = name => Object.hasOwn(NAME_SLOT,String(name || "").trim()) ? NAME_SLOT[String(name).trim()] : "";

const b64u = {
  dec(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); s += "=".repeat((4 - s.length % 4) % 4); const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; },
  enc(a) { let s = ""; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
};
export function arrowOwners(sc) {
  const map = new Map(); let prev = {};
  sc.steps.forEach(st => {
    const objs = st.objects || [], cur = {};
    objs.forEach(o => { if (o && o.type === "party") { const k = slotOf(o.name); if (k) cur[k] = o; } });
    objs.forEach(a => {
      if (!a || a.type !== "arrow") return;
      if ((+a.width || 0) >= 16) return;   // 粗箭頭是擊退之類的範圍效果，不是誰的移動箭頭
      const r = (a.rotation || 0) * Math.PI / 180, ex = a.x + (a.length || 0) * Math.sin(r), ey = a.y + (a.length || 0) * Math.cos(r);
      let best = "", bs = 1e9;
      Object.entries(cur).forEach(([k, p]) => {
        const de = Math.hypot(p.x - ex, p.y - ey); if (de > 30) return;
        const q = prev[k], ds = q ? Math.hypot(q.x - a.x, q.y - a.y) : 0, s2 = de + ds;
        if (s2 < bs) { bs = s2; best = k; }
      });
      if (best) map.set(a, best);
    });
    Object.entries(cur).forEach(([k, p]) => { prev[k] = { x: p.x, y: p.y }; });
  });
  return map;
}

const roleNames=["MT","ST","H1","H2","D1","D2","D3","D4"];
export function blankArena(roles=roleNames){
 const pos=(i,r)=>[Math.round(Math.sin(i*Math.PI/4)*r),Math.round(Math.cos(i*Math.PI/4)*r)];
 const objects=["A","1","B","2","C","3","D","4"].map((name,i)=>{
   const [x,y]=pos(i,232);return {name,id:i+1,type:"marker",x,y,shape:i%2?"square":"circle"};
 });
 [0,7,6,2,5,3,4,1].forEach((n,i)=>{const [x,y]=pos(n,109);objects.push({type:"party",id:9+i,name:roles[i],x,y})});
 return {nextId:17,arena:{shape:"circle",width:600,height:600,grid:{type:"radial",angularDivs:8,radialDivs:2}},
   steps:[{objects,secs:2.6,layers:[{type:"foe",x:0,y:0,size:55,angle:0,positional:true,color:"#ff6555",mode:"always"}]}]};
}
function check(scene){
 if(!Array.isArray(scene?.steps)||!scene.steps.length||scene.steps.length>300)throw Error("步驟數量不符");
 for(const step of scene.steps){
   if(!Array.isArray(step.objects)||step.objects.length>1000||step.objects.some(o=>!o||typeof o.type!=="string"))throw Error("圖層格式不符");
   step.layers??=[]; step.status??=[];
   if(!Array.isArray(step.layers)||step.layers.length>160||step.layers.some(o=>!o||typeof o.type!=="string"))throw Error("機制格式不符");
   if(!Array.isArray(step.status)||step.status.length>128||step.status.some(o=>!o||!slotOf(o.role)))throw Error("狀態格式不符");
   step.secs=Math.max(.5,Math.min(30,Number(step.secs)||2.2));
   for(const k of [...roleNames,"H3"]){
     const p=v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<10000);
     if(step.start?.[k]&&!p(step.start[k]))throw Error("起點不符");
     if(step.motion?.[k]&&(!p(step.motion[k])||step.motion[k][1]<=step.motion[k][0]))throw Error("時間不符");
     if(step.paths?.[k]&&(!Array.isArray(step.paths[k])||step.paths[k].length>100||!step.paths[k].every(p)))throw Error("路徑不符");
   }
 }
 return scene;
}
// 儲存 V20 每步的角色終點、動線、時間窗與效果。自動移動軌跡由時間軸重建。
function scenario(scene){
 const meta=scene.scenario;
 if(meta)return {label:String(meta.label||"").trim().slice(0,32),cue:String(meta.cue||"").trim().slice(0,140)};
}
function serialize(scene){
 const owners=arrowOwners(scene);
 return {format:"feidi-arena-21",scenario:scenario(scene),arena:scene.arena,nextId:scene.nextId,steps:scene.steps.map(s=>{
   const end={},decor=[],members={};
   for(const o of s.objects){
     if(owners.has(o))continue;
     const k=o.type==="party"&&slotOf(o.name);
     if(k&&!end[k]){
       end[k]=[Number(o.x)||0,Number(o.y)||0];members[k]={id:o.id,opacity:o.opacity};
     }else decor.push(o);
   }
   return {secs:s.secs,start:s.start,end,members,paths:s.paths,motion:s.motion,layers:s.layers,status:s.status,decor};
 })};
}
export async function encodeArena(scene){
 const doc=serialize(check(scene));
 if(scene.branches?.length){
   if(!Array.isArray(scene.branches)||scene.branches.length>31)throw Error("分支數量不符");
   doc.branches=scene.branches.map(s=>serialize(check(s)));
 }
 const bytes=new TextEncoder().encode(JSON.stringify(doc));
 if(bytes.length>4*1024*1024)throw Error("站位圖過大");
 const stream=new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
 const data=NATIVE+b64u.enc(new Uint8Array(await new Response(stream).arrayBuffer()));
 if(!validArena(data))throw Error("請拆成較短的站位段落");
 return data;
}
export async function decodeArena(code){
 if(!validArena(code))throw Error("資料格式不符");
 const native=code.startsWith(NATIVE);
 const bytes=b64u.dec(decodeURIComponent(code.slice(native?NATIVE.length:PREVIOUS.length)));
 const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
 let size=0;const chunks=[];
 for(;;){const {value,done}=await reader.read();if(done)break;
   if((size+=value.length)>4*1024*1024){await reader.cancel();throw Error("超過站位資料上限")}
   chunks.push(value);
 }
 const doc=JSON.parse(await new Blob(chunks).text());
 function unpack(doc){
   if(doc.format!=="feidi-arena-21"||!Array.isArray(doc.steps))throw Error("站位版本不符");
   for(const s of doc.steps){
     s.objects=s.decor;
     for(const [k,[x,y]] of Object.entries(s.end)){
       if(!slotOf(k)||!Number.isFinite(x)||!Number.isFinite(y))throw Error("座標不符");
       s.objects.push({id:s.members?.[k]?.id,opacity:s.members?.[k]?.opacity,type:"party",name:k,x,y});
     }
     delete s.end;delete s.decor;delete s.members;
   }
   doc.scenario=scenario(doc);
   return check(doc);
 }
 if(!native){delete doc.branches;delete doc.scenario;return check(doc)}
 const branches=doc.branches||[];
 if(!Array.isArray(branches)||branches.length>31)throw Error("分支數量不符");
 const root=unpack(doc);
 root.branches=branches.map(b=>{delete b.branches;return unpack(b)});
 return root;
}
