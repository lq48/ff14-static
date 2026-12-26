// 連續演練播放器。機制時鐘以戰鬥秒數為準，走位與命中由共用的播放時鐘 clockFrame 驅動。
// 狀態圖取自 XIVAPI 的 Status 466、465、210、464，圖像 © SQUARE ENIX。
import {waymarkSVG} from "./arena-marks.js?v=1";
import {drillFloor} from "./drill-floors.js?v=4";
import {clockFrame} from "./arena-core.js?v=2";
import {statusArt} from "./nael-icons.js?v=1";
import {validateDrill,drawAssignment,resolveDrill,statusAt,optionValues,enabled} from "./arena-drill.js?v=12";
import {paintOverlays} from "./drill-overlays.js?v=5";
import {legacyTargets,oldScene,presentLegacy,icons,templateUrl} from "./nael-compat.js?v=2";

const src=id=>statusArt[id];
const clock=t=>String(Math.floor(t/60)).padStart(2,"0")+":"+String(Math.floor(t%60)).padStart(2,"0");
// 只調整時間標籤。跳轉、逐步停點與命中仍使用原始戰鬥時間。
const halfClock=t=>{
 const halves=Math.round(t*2);
 return clock(halves/2)+(halves%2?".5":"");
};
const drillClock=meta=>meta.floor==="ucob-p1"||meta.floor==="ucob-p3"||meta.floor==="ucob-p4"?halfClock:clock;
const esc=value=>String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
 .replaceAll('"',"&quot;").replaceAll("'","&#39;");

// 只快取預設範本。載入自訂資料不更動預設值，播放中的視窗持有自己的場地與時鐘。
let template,defaultScene,boss,waymarks;
async function scene(drill,isTemplate=false){
 const errors=validateDrill(drill);
 if(errors.length)throw new Error(errors.join("、"));
 const fallback=!isTemplate&&oldScene(drill)?(await loadDrill()).drill:null;
 const view=presentLegacy(drill,fallback);
 const {meta={},widgets=[]}=view;
 const counters=widgets.filter(w=>w.type==="sequence").map(w=>({
   ...w,times:w.ids.map((id,i)=>drill.statuses.find(s=>s.who===id)?.[i>=w.untilFrom?"until":"from"])
 }));
 const values=optionValues(drill),moves=drill.moves.filter(m=>enabled(m,values));
 return {
   drill,roles:drill.roles,boss:drill.boss.position??drill.boss,appear:drill.boss.appear,
   meta,widgets,counters,fallback,
   // 場地向北為正，SVG 向下為正。
   waymarks:drill.waymarks.map(({name,position:[x,y],color})=>[name,x,y===0?0:-y,color]),
   start:moves[0].time,end:moves.at(-1).time
 }
}
export async function loadDrill(source={}){
 if(Object.hasOwn(source,"data"))return scene(source.data);
 // 保留原有字串網址呼叫方式，物件形式的獨立來源不覆蓋預設演練。
 const legacy=typeof source==="string";
 const url=legacy?source:source.url??templateUrl;
 if(url===templateUrl&&template)return template;
 const response=await fetch(url,{signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw new Error("HTTP "+response.status);
 const result=await scene(await response.json(),url===templateUrl);
 if(url===templateUrl)template=result;
 if(url===templateUrl||legacy){
   defaultScene=result;
   ({boss,waymarks}=result)
 }
 return result
}

// 切換點名模式時重播同一串亂數，保留所有候選順序，只有「重新抽點名」會再抽。
export function targeting(random=false,mode="random",rolls=[],session=defaultScene){
 const {drill}=session;
 let i=0;
 const rng=()=>{
   if(i===rolls.length)rolls.push(Math.random());
   return rolls[i++]
 };
 const {ids}=drawAssignment(drill,{fixed:!random,mode,rng});
 return {ids,rolls,...legacyTargets(ids)}
}
export function conditions(s,t,{drill}=defaultScene){
 return statusAt(drill,s,t)
}
export function sequence(s,stack,{drill,fallback}=defaultScene,options){
 return resolveDrill(presentLegacy(drill,fallback),{ids:s.ids,stack,options})
}
function commentary(s,stack){
 return sequence(s,stack).text
}

const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join("");
const colors={M:"#345db3",S:"#345db3",H:"#268255",D:"#b64338"};
function arena({roles,waymarks,meta},prefix){
 return `<svg viewBox="-346 -346 692 692" role="img" aria-label="${esc(meta.arenaLabel??"北方在上")}">
 <defs>
  <radialGradient id="${prefix}na-ground"><stop stop-color="#493f37"/><stop offset=".75" stop-color="#332e2a"/><stop offset="1" stop-color="#211f1d"/></radialGradient>
  <radialGradient id="${prefix}na-sun"><stop stop-color="#fffffe"/><stop offset=".43" stop-color="#fffadc" stop-opacity=".9"/><stop offset="1" stop-color="#fff1af" stop-opacity="0"/></radialGradient>
  <linearGradient id="${prefix}na-beam" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#fff8ce" stop-opacity="0"/><stop offset="1" stop-color="#fffde2"/></linearGradient>
 </defs>
 <g class="flr">
 ${drillFloor(meta.floor,prefix) || `<circle r="300" fill="url(#${prefix}na-ground)" stroke="#9e8664" stroke-width="2"/>
 <g stroke="#d0a979" fill="none" opacity=".33">
 ${seq(12,i=>`<path transform="rotate(${i*30})" d="M0 -296V-105M-8 -275L0 -288 8 -275 0 -262Z"/>`)}
 ${seq(4,i=>`<path transform="rotate(${i*45})" d="M0 -298V298" stroke="#f7e0b2"/>`)}
 ${[97,102,172,244,247,287,295].map(r=>`<circle r="${r}"/>`).join("")}
 ${seq(72,i=>`<path transform="rotate(${i*5})" d="M0 -296v${i%3?6:12}" stroke-width="2"/>`)}
 </g>`}
 <path d="M-9 -303 0 -316 9 -303Z" fill="#d5bd86"/>
 <text y="-320" fill="#e9d6af" font-size="16">N</text>
 </g>
 <g class="na-rays"></g><g class="na-line"></g>
 <g class="na-marks">${waymarks.map(([k,x,y,c])=>`<g data-mark="${esc(k)}" transform="translate(${x} ${y})">${waymarkSVG(k,c)}</g>`).join("")}</g>
 ${meta.floor==="ucob-p4"?'<g class="na-pair" font-size="16" fill="#fff2da" stroke="#171315" stroke-width="4" paint-order="stroke" pointer-events="none"><text>奈爾</text><text>雙塔尼亞</text></g>':""}
 <g class="na-units">${roles.map(k=>`<g data-unit="${esc(k)}"><circle class="na-ring" r="22" fill="none" stroke="#ffe179" stroke-width="3"/><circle r="18.5" fill="${colors[k[0]]}" stroke="#0a0e0f" stroke-width="3"/><circle r="17" fill="none" stroke="#fff" opacity=".72"/><text y="5.3" fill="white" font-size="15">${esc(k)}</text></g>`).join("")}</g>
 <g class="na-pack" style="display:none" role="button" tabindex="0" aria-label="展開人群">
  <circle class="na-ring" r="25" fill="none" stroke="#ffe179" stroke-width="3"/>
  <circle r="19" fill="#173e3a" stroke="#0d1113" stroke-width="3"/>
  <circle r="17.5" fill="none" stroke="#a6ebce" stroke-width="2"/>
  <text fill="#fffceb" y="6" font-size="19">群</text>
  <circle cx="16" cy="14" r="10" fill="#ffe2a6" stroke="#1a2421" stroke-width="2"/>
  <text class="na-total" fill="#242e29" x="16" y="19" font-size="14"></text>
 </g>
 <g class="na-icons">${roles.map(k=>`<g data-ico="${esc(k)}"></g>`).join("")}</g>
 <g class="na-impacts"></g>
 </svg>`
}
// 只更動 SVG 顯示。判定、目標、移動路徑及小隊狀態一律使用原始座標。
export function projectGroup(pos,expanded,roles=defaultScene.roles){
 const piles=new Map(),shown={};
 for(const k of roles){
   const key=pos[k].map(x=>Math.round(x*1000)).join(",");
   if(!piles.has(key))piles.set(key,[]);
   piles.get(key).push(k)
 }
 const members=[...piles.values()].sort((a,b)=>b.length-a.length)[0];
 const center=pos[members[0]];
 if(members.length<2)return {members:[],center,shown:pos};
 // 保留每個人的方向。離開群時，隨距離遞減顯示偏移，避免換位跳動。
 roles.forEach((k,i)=>{
   const [x,y]=pos[k],a=2*Math.PI*(i+.5)/roles.length;
   const r=expanded?Math.max(0,58-Math.hypot(x-center[0],y-center[1])):0;
   shown[k]=[x+r*Math.sin(a),y-r*Math.cos(a)]
 });
 return {members,center,shown}
}
function groupView(svg,{roles}){
 const pack=svg.querySelector(".na-pack"),count=pack.querySelector(".na-total");
 const tokens=roles.map(k=>[k,svg.querySelector(`[data-unit="${k}"]`),svg.querySelector(`[data-ico="${k}"]`)]);
 let last="";
 return (positions,expanded,selected)=>{
   const {members,center,shown}=projectGroup(positions,expanded,roles);
   const signature=members.join(" ")+"/"+expanded+"/"+selected;
   if(signature!==last){
     last=signature;
     pack.style.display=expanded||!members.length?"none":"";
     pack.dataset.members=members.join(" ");
     pack.classList.toggle("tracked",members.includes(selected));
     count.textContent=String(members.length);
     pack.setAttribute("aria-label","展開人群，"+members.join("、"));
     for(const [k,unit,icon] of tokens){
       const together=members.includes(k);
       unit.style.display=icon.style.display=together&&!expanded?"none":"";
     }
   }
   for(const [k,unit,icon] of tokens){
     const transform="translate("+shown[k].join(" ")+")";
     unit.setAttribute("transform",transform);icon.setAttribute("transform",transform);
     unit.dataset.world=positions[k].join(",")
   }
   pack.setAttribute("transform","translate("+center.join(" ")+")");
   return shown
 }
}
// 頭標期間按影格時間直線移動。消標後的回程一路延續到首次停留，
// 中途其他隊員的影格不應讓跑位的人重新起步。預先計算，倒帶時結果相同。
function headmarkRuns({moves,overlays}){
 const runs=new Map();
 for(const mark of overlays){
   if(mark.name!=="headmark")continue;
   const {role,time,until}=mark;
   for(let i=0;i<moves.length-1;i++){
     const [,from]=moves[i],[finish,to]=moves[i+1];
     if(finish<=time)continue;
     const [x,y]=from[role];
     if(x===to[role][0]&&y===to[role][1]){
       if(finish>until+1e-8)break;
       continue;
     }
     if(!runs.has(i))runs.set(i,new Set());
     runs.get(i).add(role)
   }
 }
 return runs
}
function renderClock(svg,model,{boss,roles,appear}){
 const names=model.twinAt?svg.querySelector(".na-pair")?.children:null;
 const runs=headmarkRuns(model);
 const pos={},box=[-346,-346,692,692];
 const place=(k,xy)=>{pos[k]=xy};
 let active,draw,overlays;
 return t=>{
   const i=Math.max(0,Math.min(model.moves.length-2,model.moves.findLastIndex(([at])=>at<=t)));
   const [start,from]=model.moves[i],[finish,to]=model.moves[i+1];
   const pct=x=>100*(x-start)/(finish-start);
   const showBoss=appear===undefined||t>=appear;
   const pose=model.bossAt?.(t);
   const [x,y]=pose?.position??boss,angle=pose?.face??0;
   const twin=model.twinAt?.(t);
   const key=pose||twin?[i,showBoss,x,y,angle,twin?.position,twin?.face].join("/"):i*2+Number(showBoss);
   if(active!==key){
     const current=pose?model.layersAt(pose):model;
     overlays=current.overlays;
     const layers=current.effects.filter(e=>!e.hit&&e.time<finish&&e.time+e.duration>start).map(e=>({
       ...e.layer,begin:Math.max(0,pct(e.time)),until:Math.min(100,pct(e.time+e.duration))
     }));
     if(showBoss)layers.push({type:"foe",size:twin?36:40,x,y,angle,positional:true});
     if(showBoss&&twin){
       const [tx,ty]=twin.position;
       layers.push({type:"foe",size:57,x:tx,y:ty,angle:twin.face,positional:true});
       if(names){
         const side=x<=tx?-1:1;
         names[0].setAttribute("transform",`translate(${x+side*60} ${-y-24})`);
         names[1].setAttribute("transform",`translate(${tx-side*97} ${-ty-24})`);
       }
     }
     const motion=Object.fromEntries(roles.map(r=>[r,[0,100]]));
     const XY=new Map(roles.map(k=>[k,[to[k][0],-to[k][1]]]));
     draw=clockFrame(svg,box,{layers,start:from,motion},new Map(),XY,[],place,runs.get(i));
     active=key
   }
   draw(pct(t)/100);
   return {pos,overlays,pose:showBoss?pose:null}
 }
}
const playIcon='<svg width="15" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M3 1 15 8 3 15Z"/></svg>';
const pauseIcon='<svg width="15" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M3 1H7V15H3ZM10 1H14V15H10Z"/></svg>';
let instance=0;
function layout(close,session,prefix){
 const {roles,start,end,meta,drill,counters}=session;
 const menus=(drill.options??[]).map((o,i)=>`<label>${esc(o.label)}
   <select data-option="${i}" aria-label="${esc(o.label)}">${o.choices.map(c=>`<option value="${esc(c.id)}">${esc(c.label)}</option>`).join("")}</select></label>`).join("");
 const choices=meta.modes??(drill.draws.some(d=>d.modes)?["隨機","分開","兼任"]:null);
 const legend=Object.keys(icons).filter(k=>drill.statuses.some(s=>s.label===k));
 return `<div class="na-wrap">
  <div class="na-title">
   <div><small>${esc(meta.subtitle??"")}</small><h2>${esc(meta.title??"動態演練")}</h2></div>
   <div class="na-options${menus?" na-choices":""}">
    ${meta.stack?`<div class="na-segment"><button data-route="stack">${esc(meta.stack[0])}</button><button data-route="iron">${esc(meta.stack[1])}</button></div>`:""}
    ${menus}
    <div class="na-draw">${choices?`<select class="na-scenario" aria-label="${esc(meta.modeLabel??"點名組合")}" title="${meta.modeStart!=null?"切換後從 "+drillClock(meta)(meta.modeStart)+" 試走":"點名組合"}">
      ${["random","separate","both"].map((k,i)=>`<option value="${k}">${esc(choices[i])}</option>`).join("")}
     </select>`:""}<button class="na-shuffle">重新抽點名</button></div>
   </div>${close?'<button class="na-exit" aria-label="關閉演練">×</button>':""}
  </div>
  <div class="na-grid">
   <div class="na-timeline"><div class="na-eyebrow">機制時間軸</div><div class="na-stops"></div></div>
   <div class="na-center">
    <div class="na-board">${arena(session,prefix)}<div class="na-phase"></div><button class="na-expand" aria-pressed="false">展開人群</button><button class="na-mini" aria-label="收合小隊" aria-expanded="true"></button></div>
    <div class="na-control">
     <button class="na-play" aria-label="播放">${playIcon}</button>
     <button class="na-reset" title="從頭開始" aria-label="從頭開始">↺</button>
     <output class="na-time${drillClock(meta)===halfClock?" na-half-time":""}"></output>
     <input class="na-seek" type="range" min="${start}" max="${end}" step=".01" value="${start}" aria-label="戰鬥時間">
     <select class="na-mode" aria-label="播放模式" title="逐步：每個機制提醒出現時自動暫停"><option value="continuous">連續</option><option value="step">逐步</option></select>
     <select class="na-speed" aria-label="播放速度">${[.25,.5,.75,1,1.5,2].map(x=>`<option value="${x}" ${x===1?"selected":""}>${x}×</option>`).join("")}</select>
    </div>
    <div class="na-call"><button aria-label="上一判定" class="na-prev">‹</button><div><b></b><p></p></div><button aria-label="下一判定" class="na-next">›</button></div>
    <div class="na-keys" aria-hidden="true"><kbd>Space</kbd> 播放／暫停　<kbd>←</kbd><kbd>→</kbd> 切換機制　<kbd>Shift</kbd>+<kbd>←</kbd><kbd>→</kbd> 微調 0.5 秒</div>
   </div>
   <div class="na-side">
    <div class="na-panel">
     <div class="na-ph"><b>小隊列表</b><button class="na-sort">調整順序</button></div>
     <div class="na-rows"></div>
     <div class="na-toggle"><label><input type="checkbox" class="na-show" checked>角色狀態</label><label><input class="na-ways" type="checkbox" checked>場標</label></div>
    </div>
    ${legend.length||counters.length||meta.note?`<div class="na-key"><div class="na-eyebrow">狀態判讀</div>
     <div class="na-legend">${legend.map(k=>`<div><img alt="" src="${src(icons[k])}">${esc(k)} </div>`).join("")}</div>
     ${counters.map(()=>'<div class="na-ice"></div>').join("")}
     ${meta.note?`<p>${esc(meta.note)}</p><div class="na-priority">${roles.map(esc).join(" ‹ ")}</div>`:""}
    </div>`:""}
   </div>
  </div>
  <div class="na-foot">點「群」看成員。展開只方便辨認，實際站位仍在同一點。距離與範圍為示意。<span>FINAL FANTASY XIV © SQUARE ENIX CO., LTD.</span></div>
 </div>`
}
function drillFailure(root,err,close){
 console.warn("演練資料載入失敗",err);
 root.onclick=root.onkeydown=null;
 root.innerHTML='<div class="na-wrap"><div class="na-title"><b role="alert">無法載入演練資料，請關閉後重試。</b><button class="na-exit" aria-label="關閉演練">×</button></div></div>';
 const exit=root.querySelector(".na-exit");
 exit.onclick=close;
 if(root.open)exit.focus({preventScroll:true})
}
// 僅閱讀播放器使用兩欄。校對模式保留原本的影格與文字編輯面板。
function playerLayout(root, $, practice){
 const side=$(".na-side"), timeline=$(".na-timeline"), panel=$(".na-panel");
 side.classList.add("na-sidebar");
 side.prepend(timeline);
 practice.prepend($(".na-shuffle"));
 const heading=timeline.querySelector(".na-eyebrow");
 heading.insertAdjacentHTML("afterend",'<button class="na-fold-time" aria-expanded="true">機制時間軸</button>');
 const fold=$(".na-fold-time");
 fold.onclick=()=>fold.setAttribute("aria-expanded", String(fold.getAttribute("aria-expanded")!=="true"));

 $(".na-ph b").outerHTML='<button class="na-fold-party" aria-expanded="true">小隊列表</button>';
 const partyButton=$(".na-fold-party");
 function setParty(collapsed){
   partyButton.setAttribute("aria-expanded",String(!collapsed));
   panel.classList.toggle("na-collapsed",collapsed)
 }
 function restoreParty(){
   try{setParty(localStorage.getItem("drill-party-collapsed")==="1")}catch{}
 }
 restoreParty();
 partyButton.onclick=()=>{
   const collapsed=partyButton.getAttribute("aria-expanded")==="true";
   setParty(collapsed);
   try{localStorage.setItem("drill-party-collapsed",collapsed?"1":"0")}catch{}
 };

 // 標題、兩層控制列、快捷鍵與註腳依實際字體和內容計高，場地取剩餘高度。
 const bars=[".na-title",".na-control",".na-practice",".na-keys",".na-foot"].map($);
 const caption=$(".na-call");
 const measure=new ResizeObserver(()=>{
   if(!root.isConnected)return;
   const h=bars.reduce((sum,bar)=>sum+bar.getBoundingClientRect().height,0);
   root.style.setProperty("--bars",Math.ceil(h)+"px");
   root.style.setProperty("--caption",Math.ceil(caption.getBoundingClientRect().height)+"px")
 });
 [...bars,caption].forEach(bar=>measure.observe(bar));
 return restoreParty
}

export function mountNael(root,options={},session=defaultScene){
 let {start,end}=session;
 const {roles,counters,widgets,meta,drill}=session;
 const {time=start,close=null,scenario="random",inline=false,snapshot}=options;
 const timeLabel=drillClock(meta);
 const values=snapshot?.values??optionValues(drill);
 // 未指定模式的內嵌演練從逐步開始，獨立視窗沿用本機偏好。
 let stepMode=inline;
 if(!inline)try{stepMode=localStorage.getItem("nael-play-mode")==="step"}catch{}
 if(options.mode==="step"||options.mode==="continuous")stepMode=options.mode==="step";
 let dialogMode=options.mode;
 const drawTargets=(random,mode,rolls)=>targeting(random,mode,rolls,session);
 root.classList.add("na-app");
 // 同頁多個場地的 SVG 漸層需各自命名，避免折疊或移除第一個時影響其他場地。
 const prefix=inline?`inline-${++instance}-`:"";
 root.innerHTML=layout(!!close,session,prefix);
 const $=s=>root.querySelector(s),all=s=>Array.from(root.querySelectorAll(s));
 const svg=$(".na-board svg"),range=$(".na-seek"),play=$(".na-play"),stops=$(".na-stops");
 if(prefix)svg.dataset.prefix=prefix;
 const displayGroup=groupView(svg,session),expandButton=$(".na-expand");
 let expanded=false;
 const scenarioMenu=$(".na-scenario");
 if(scenarioMenu)scenarioMenu.value=scenario;
 let s=snapshot?.targets??drawTargets(false,scenarioMenu?.value??"random"),stack=snapshot?.stack??true,model,draw,chapter,active=-1,selected="",sorting=false,order=roles.slice(),cached="";
 let t=time,playing=false,stamp=0,raf=0,speed=1;
 try{
   const pref=JSON.parse(localStorage.getItem("nael-party-order"));
   if(Array.isArray(pref)&&pref.length===roles.length&&roles.every(k=>pref.includes(k)))order=pref
 }catch{}
 function party(){
   $(".na-rows").innerHTML=order.map((k,i)=>`<div class="na-row" data-member="${esc(k)}">
    <button class="na-person" data-role="${esc(k)}" aria-label="追蹤 ${esc(k)}" aria-pressed="${selected===k}"><b style="background:${colors[k[0]]}">${esc(k)}</b><span class="na-debuffs"></span></button>
    ${sorting?`<button data-order="-1" aria-label="上移 ${esc(k)}" ${i?"":"disabled"}>↑</button><button data-order="1" aria-label="下移 ${esc(k)}" ${i===order.length-1?"disabled":""}>↓</button>`:""}</div>`).join("");
   $(".na-sort").textContent=sorting?"完成":"調整順序";
   for(const el of all("[data-unit]"))el.classList.toggle("tracked",selected===el.dataset.unit);
   $(".na-mini").innerHTML=order.map(k=>`<span class="na-mrow" data-mini="${esc(k)}"><b style="background:${colors[k[0]]}">${esc(k)}</b><span class="na-mtags"></span></span>`).join("");
   cached=""
 }
 function badges(){
   const list=conditions(s,t,session),sig=JSON.stringify(list);
   if(cached===sig)return;
   cached=sig;
   for(const k of roles){
     const row=$(`[data-member="${k}"] .na-debuffs`);
     const group=$(`[data-ico="${k}"]`);
     const val=JSON.stringify(list[k]);
     if(row.dataset.val===val)continue;
     row.dataset.val=val;
     row.innerHTML=list[k].map(([key,left])=>`<span title="${esc(key)}${left?" · "+left+" 秒":""}"><img src="${src(icons[key])}" alt="${esc(key)}">${left?`<em>${left}</em>`:""}</span>`).join("");
     $(`[data-mini="${k}"] .na-mtags`).innerHTML=row.innerHTML;
     // 右上角固定插槽，秒數只更新小隊列。
     const types=list[k].map(([key])=>key).join();
     if(group.dataset.types!==types){
       group.dataset.types=types;
       group.innerHTML=list[k].map(([key],i)=>`<image x="${12+22*i}" y="-33" width="20" height="26.67" href="${src(icons[key])}"/>`).join("")
     }
   }
 }
 // 同一份說明隨版寬移到目前的時間軸項目或場地下緣，保留鍵盤焦點。
 const call=$(".na-call"),board=$(".na-board");
 function placeCall(){
   const item=stops.children[active];
   const horizontal=getComputedStyle(stops).display!=="grid";
   const host=horizontal||!item?board:item;
   if(call.parentElement!==host){
     const focus=call.contains(document.activeElement)?document.activeElement:null;
     host.append(call);
     focus?.focus({preventScroll:true})
   }
   if(!item)return;
   if(horizontal){
     stops.scrollLeft=item.offsetLeft-(stops.clientWidth-item.offsetWidth)/2
   }else if(item.offsetTop<stops.scrollTop||item.offsetTop+item.offsetHeight>stops.scrollTop+stops.clientHeight){
     stops.scrollTop=item.offsetTop-Math.max(0,(stops.clientHeight-item.offsetHeight)/2)
   }
 }
 function seek(x){
   t=Math.min(end,Math.max(start,x));
   range.value=t;
   range.style.setProperty("--done",(t-start)/(end-start)*100+"%");
   $(".na-time").textContent=timeLabel(t);
   const idx=chapter.findLastIndex(row=>row[0]<=t);
   if(idx<0){
     active=-1;
     $(".na-phase").textContent=call.querySelector("b").textContent=call.querySelector("p").textContent="";
     placeCall();
     $(".na-prev").disabled=true;
     $(".na-next").disabled=!chapter.length;
     all("[data-stop]").forEach(b=>b.setAttribute("aria-current","false"));
   }else if(idx!==active){
     active=idx;
     const [,phase,title,desc]=chapter[idx];
     $(".na-phase").textContent=phase;
     call.querySelector("b").textContent=title;
     call.querySelector("p").textContent=desc;
     $(".na-prev").disabled=idx===0;
     $(".na-next").disabled=idx===chapter.length-1;
     all("[data-stop]").forEach((b,j)=>b.setAttribute("aria-current",idx===j?"step":"false"));
     placeCall()
   }
   if(stepMode && model.pauses.at(-1)>chapter.at(-1)?.[0] && idx===chapter.length-1)
     $(".na-next").disabled=t>=model.pauses.at(-1);
   counters.forEach((w,i)=>{
     const n=w.times.filter(at=>t>=at).length;
     const counter=all(".na-ice")[i],who=n?s.ids[w.ids[n-1]]??"":"";
     if(counter.dataset.n===n+":"+who)return;
     counter.dataset.n=n+":"+who;
     counter.innerHTML=`<div>${esc(w.label)}　${n} / ${w.ids.length}　${esc(who)}</div><div>${seq(w.ids.length,j=>`<i class="${j<n?"lit":""}"></i>`)}</div>`;
   });
   const {pos,overlays}=draw(t);
   const shown=displayGroup(pos,expanded,selected);
   paintOverlays(svg,overlays,widgets,t,shown,esc);
   badges()
 }
 // 重抽、切換情境和校對重繪都可能在開啟視窗後重新解析。
 function resolve(targets,isStack,source,choices){
   try{return sequence(targets,isStack,source,choices)}
   catch(err){
     pause();
     drillFailure(root,err,close??options.retry);
     return null
   }
 }
 function prepare(){
   model=resolve(s,stack,session,values);
   if(!model)return;
   start=model.moves[0][0];end=model.moves.at(-1)[0];
   range.min=start;range.max=end;
   draw=renderClock(svg,model,session);chapter=model.text;
   stops.innerHTML=chapter.map(([at,event],i)=>`<div class="na-step"><button data-stop="${i}"><time>${timeLabel(at)}</time><span>${esc(event)}</span></button></div>`).join("");
   board.append(call);
   all("[data-route]").forEach(el=>el.setAttribute("aria-pressed",stack===(el.dataset.route==="stack")));
   active=-1;seek(t)
 }
 function playState(){
   const label=playing?"暫停":t>=end?"重新播放":"播放";
   play.setAttribute("aria-label",label);
   play.innerHTML=(playing?pauseIcon:playIcon)+(inline?`<span>${label}</span>`:"")
 }
 function pause(){
   document.removeEventListener("drill-play",pause);
   root.classList.remove("na-playing");
   playing=false;cancelAnimationFrame(raf);playState()
 }
 function frame(now){
   if(!playing||!root.isConnected||document.hidden){pause();return}
   const next=t+Math.max(0,now-stamp)*speed/1000;stamp=now;
   // 逐步播放依停點暫停。手動選段與說明更新仍依段落的 time。
   const stop=stepMode?model.pauses.find(at=>at>t&&at<=next):undefined;
   if(stop!==undefined){seek(stop);pause();return}
   seek(next);
   if(t>=end)pause();else raf=requestAnimationFrame(frame)
 }
 function toggle(){
   if(playing){pause();return}
   if(t>=end)seek(start);
   if(matchMedia("(max-width:740px)").matches)$(".na-board").scrollIntoView({block:"nearest"});
   // 只有正在播放的實例監聽，包含不同延遲載入批次的播放器。
   document.dispatchEvent(new Event("drill-play"));
   document.addEventListener("drill-play",pause);
   root.classList.add("na-playing");
   stamp=performance.now();playing=true;playState();
   raf=requestAnimationFrame(frame)
 }
 function jump(to){
   seek(to);pause()
 }
 function toggleGroup(){
   expanded=!expanded;
   expandButton.textContent=expanded?"收合人群":"展開人群";
   expandButton.setAttribute("aria-pressed",String(expanded));
   seek(t)
 }
 // 校對只繪製指定影格，不安裝播放、跳段或快捷鍵事件。
 if(options.calibrate){
   party();
   return options.calibrate(root,session,{
     drawTargets, close,
     paint(data,index,targets,isStack,expand,options,at){
       s=targets;
       t=at??data.moves[index].time;
       const model=resolve(s,isStack,{...session,drill:data},options);
       if(!model)return;
       const {pos,overlays,pose}=renderClock(svg,model,session)(t);
       const shown=displayGroup(pos,expand,"");
       paintOverlays(svg,overlays,widgets,t,shown,esc);
       badges();
       return pose
     }
   })
 }
 const practice=document.createElement("div");
 practice.className="na-practice";
 practice.innerHTML='<label><input type="checkbox" class="na-hide"> 隱藏說明</label>';
 $(".na-control").after(practice);
 const restoreParty=playerLayout(root,$,practice);
 const hide=$(".na-hide");
 try{hide.checked=localStorage.getItem("drill-hide-notes")==="1"}catch{}
 hide.onchange=()=>{
   try{localStorage.setItem("drill-hide-notes",hide.checked?"1":"0")}catch{}
   document.querySelectorAll(".na-hide").forEach(input=>input.checked=hide.checked)
 };
 if(inline){
   play.insertAdjacentHTML("beforeend","<span>開始演練</span>");
   play.title="Space 播放／暫停 · ← → 切換機制 · Shift + ← → 微調 0.5 秒";
   practice.insertAdjacentHTML("beforeend",'<button class="na-full">全螢幕</button>');
   $(".na-full").onclick=()=>{
     if(document.querySelector("dialog.na-app"))return;
     pause();
     const y=scrollY,slot=document.createElement("div");
     slot.style.height=root.getBoundingClientRect().height+"px";
     root.replaceWith(slot);
     openNael({
       session,time:t,scenario:scenarioMenu?.value,mode:dialogMode,
       snapshot:{targets:{...s,rolls:s.rolls.slice()},stack,values:{...values}},
       onClose(){
         if(!slot.isConnected)return;
         try{hide.checked=localStorage.getItem("drill-hide-notes")==="1"}catch{}
         restoreParty();
         slot.replaceWith(root);
         $(".na-full").focus({preventScroll:true});
         scrollTo({top:y,behavior:"instant"})
       }
     })
   }
 }
 expandButton.onclick=toggleGroup;
 const pack=$(".na-pack");
 pack.onclick=()=>{toggleGroup();expandButton.focus({preventScroll:true})};
 pack.onkeydown=e=>{
   if(e.key===" "||e.key==="Enter"){e.preventDefault();e.stopPropagation();pack.onclick()}
 };
 play.onclick=toggle;
 $(".na-reset").onclick=()=>jump(start);
 range.oninput=()=>jump(+range.value);
 $(".na-prev").onclick=()=>stepTo(-1);
 $(".na-next").onclick=()=>stepTo(1);
 $(".na-speed").onchange=e=>{speed=+e.target.value};
 const modeMenu=$(".na-mode");modeMenu.value=stepMode?"step":"continuous";
 modeMenu.onchange=()=>{
   dialogMode=modeMenu.value;
   stepMode=modeMenu.value==="step";
   try{localStorage.setItem("nael-play-mode",modeMenu.value)}catch{}
 };
 // 往前時，若已播過目前這段的開頭，先回到這段開頭；再按一次才到上一段。
 const stepTo=dir=>{
   const times=stepMode?model.pauses:chapter.map(row=>row[0]);
   if(!times.length)return;
   const i=times.findLastIndex(at=>at<=t);
   if(dir<0&&i>=0&&t>times[i]+.25)return jump(times[i]);
   jump(times[Math.min(times.length-1,Math.max(0,i+dir))])
 };
 $(".na-mini").onclick=e=>{
   const btn=e.currentTarget,visible=btn.getAttribute("aria-expanded")!=="true";
   btn.setAttribute("aria-expanded",String(visible));
   btn.setAttribute("aria-label",visible?"收合小隊":"顯示小隊")
 };
 $(".na-show").onchange=e=>{$(".na-icons").style.display=e.target.checked?"":"none"};
 $(".na-ways").onchange=e=>{$(".na-marks").style.display=e.target.checked?"":"none"};
 for(const menu of all("[data-option]")){
   const id=drill.options[menu.dataset.option].id;
   menu.value=values[id];
   menu.onchange=()=>{values[id]=menu.value;pause();prepare()}
 }
 if(scenarioMenu)scenarioMenu.onchange=()=>{
   s=drawTargets(s.rolls.length>0,scenarioMenu.value,s.rolls);
   t=meta.modeStart??start;pause();prepare()
 };
 // 角色固定、點名由情境選單決定時，改抽選單值，保留職責對應。
 const menuDraw=drill.options?.length && drill.draws.length===1 &&
   drill.draws[0].rosterOrder && drill.draws[0].ids.length===roles.length;
 $(".na-shuffle").onclick=()=>{
   if(menuDraw) for(const menu of all("[data-option]")){
     menu.selectedIndex=Math.floor(Math.random()*menu.options.length);
     values[drill.options[menu.dataset.option].id]=menu.value;
   }
   const mode=scenarioMenu?.value??"random";
   t=mode==="random"?start:meta.modeStart??start;
   pause();s=drawTargets(true,mode);prepare()
 };
 $(".na-sort").onclick=()=>{sorting=!sorting;party();badges()};
 if(close)$(".na-exit").onclick=close;
 root.onclick=e=>{
   const btn=e.target.closest("button");if(!btn)return;
   const {route,stop,role,order:delta}=btn.dataset;
   if(route){stack=route==="stack";prepare()}
   if(stop!=null)jump(chapter[+stop][0]);
   if(role){selected=selected===role?"":role;party();seek(t)}
   if(delta){
     const i=order.indexOf(btn.closest(".na-row").dataset.member),j=i+Number(delta);
     if(j<0||j>=order.length)return;
     [order[i],order[j]]=[order[j],order[i]];
     try{localStorage.setItem("nael-party-order",JSON.stringify(order))}catch{}
     party();badges()
   }
 };
 // 快捷鍵：Space 播放／暫停；←→ 上一個／下一個機制；Shift+←→ 微調 0.5 秒。
 // 焦點在按鈕上也有效（Space 不觸發按鈕本身）；輸入框、選單、時間拖曳條保留原生操作。
 root.onkeydown=e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest("select,input,textarea"))return;
   if(e.key===" "){e.preventDefault();toggle();return}
   if(e.key!=="ArrowLeft"&&e.key!=="ArrowRight")return;
   e.preventDefault();
   const dir=e.key==="ArrowLeft"?-1:1;
   if(e.shiftKey)jump(t+dir*.5);else stepTo(dir)
 };
 party();prepare();
 if(!model)return;
 new ResizeObserver(()=>{if(stops.isConnected)placeCall()}).observe(stops);
 return {pause,play(){if(!playing&&t<end)toggle()},get stepMode(){return stepMode}}
}
export async function openNael(opts={}){
 if(document.querySelector("dialog.na-app"))return;
 const el=document.createElement("dialog");
 el.className="na-app";
 el.setAttribute("aria-label","動態演練");
 document.body.append(el);
 let player;
 el.onclose=()=>{player?.pause?.();el.remove();opts.onClose?.()};
 try{
   const session=opts.session??await loadDrill(opts);
   el.setAttribute("aria-label",session.meta.title??"動態演練");
   player=mountNael(el,{...opts,close:()=>el.close()},session)
 }catch(err){
   drillFailure(el,err,()=>el.close())
 }
 el.showModal();
 el.querySelector(player?.focusTarget??(player?".na-play":".na-exit")).focus({preventScroll:true});
 if(opts.autoplay)player?.play()
}
