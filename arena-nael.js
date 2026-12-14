// P2 三補練習。機制時鐘以戰鬥秒數為準，走位及命中沿用 V20 clockFrame。
// 狀態圖取自 XIVAPI 的 Status 466、465、210、464，圖像 © SQUARE ENIX。
import {clockFrame} from "./arena-core.js?v=1";
import {statusArt} from "./nael-icons.js?v=1";

const roles="MT ST H1 H2 H3 D1 D2 D3".split(" ");
const icons={雷:215597,冰:215596,死宣:215503,火:215595};
const src=id=>statusArt[id];
const clock=t=>String(Math.floor(t/60)).padStart(2,"0")+":"+String(Math.floor(t%60)).padStart(2,"0");
const floor=[0,0],north=[0,114],south=[0,-144],boss=[0,57],end=60.65;
const iceTimes=[33,35,37,39,49,51,53,55];
const pair=(a,b)=>roles.filter(r=>r===a||r===b);
function shuffle(){
 const a=roles.slice();
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
export function targeting(random=false){
 if(!random)return {first:["H3","D1"],last:["ST","D3"],ice:["H2","D2","MT","H3","D1","ST","D3","H1"],doom:["H1","D2"],fire1:"D3",fire2:"H2"};
 const fire2=shuffle()[0];
 // 本題只練二火單吃後兩雷左右離隊，複合點名留待另外校對。
 const next=shuffle().filter(r=>r!==fire2);
 return {first:pair(...shuffle().slice(0,2)),last:next.slice(0,2),ice:shuffle(),doom:shuffle().slice(0,2),fire1:shuffle()[0],fire2}
}
export function conditions(s,t){
 const list=Object.fromEntries(roles.map(k=>[k,[]]));
 const status=(k,key,due)=>list[k].push([key,due?Math.ceil(due-t):""]);
 if(t<35)s.first.forEach(k=>status(k,"雷",35));
 if(t>=55&&t<60)s.last.forEach(k=>status(k,"雷",60));
 // 一輪中每人只有一顆冰。先吃冰的在 43 清空，先吃火的在後四次逐一清空。
 s.ice.forEach((k,i)=>{
   if(t<43&&iceTimes[i]<=t)status(k,"冰");
   if(t>=43&&t<iceTimes[i])status(k,"火");
 });
 if(t>=57)status(s.fire2,"火");
 if(t>=41&&t<44.45)status(s.doom[0],"死宣",47);
 if(t>=41&&t<47.45)status(s.doom[1],"死宣",51);
 return list
}
function group([x,y],who=roles){
 const cells=who.length===6?[[-44,0],[0,0],[44,0],[-44,-41],[0,-41],[44,-41]]:
  [[-51,50],[0,50],[51,50],[-51,0],[51,0],[-51,-50],[0,-50],[51,-50]];
 return Object.fromEntries(who.map((r,i)=>[r,[x+cells[i][0],y+cells[i][1]]]))
}
const blast=(point,radius,color,opacity=50)=>({type:"circle",size:radius,x:point[0],y:point[1],color,alpha:opacity,mode:"always",strike15:0});
export function sequence(s,stack){
 const [short,long]=s.doom,[left,right]=s.first,[west,east]=s.last;
 const four=group(floor),three=group(south),atA=group(north);
 const under=group([0,-3],roles.filter(r=>!s.first.includes(r)));
 under[left]=[-75,115];under[right]=[75,115];
 const away={...atA,[short]:south},clean={...away,[long]:floor,[short]:[-117,33]};
 const home={...four,[s.fire2]:north},spread={...home,[west]:[-178,-48],[east]:[178,-48]};
 const rest=roles.filter(k=>k!==s.fire2);
 // 七人在 4 號南側，A 點的爆炸只涵蓋連線者。
 rest.forEach(k=>{home[k]=spread[k]=[four[k][0],four[k][1]-24]});
 const moves=[
   [30,four],[30.55,four],[33.55,under],[36.10,under],[38.52,three],
   [39.10,three],[40.94,four],[43.12,four],[44.45,away],[45.10,away],
   [46.16,{...away,[short]:[-117,-68]}],[47.45,clean],[47.72,clean],
   [48.88,four],[52.10,four],[54.25,home],[57,home],[58.65,spread],[end,spread]
 ];
 const effects=[];
 function hit(time,duration,layer){effects.push({time,duration,layer})}
 for(const k of s.first)hit(35,.67,blast(under[k],72,"#c38bff",54));
 hit(36,.66,{...blast(boss,420,"#ffba76",45),type:"donut",inside:124});
 hit(39,.72,stack?blast(south,83,"#ffda71",46):blast(boss,129,"#ff6852",49));
 for(const [at,p] of [[39,south],[43,floor]]){
   hit(at,3,{...blast(p,53,"#fffad7",15),hollow:true});
   hit(at+3,.43,blast(p,66,"#fffce0",78));
   hit(at+3.43,2.02,blast(p,22,"#fff9cf",90));
 }
 hit(43,.68,blast(floor,79,"#ff862e",61));
 hit(57,.78,blast(north,68,"#ff8327",66));
 for(const k of s.last)hit(60,.66,blast(spread[k],90,"#bf80ff",55));
 return {moves,effects}
}
function commentary(s,stack){
 const [a,b]=s.first,[c,d]=s.last,[u,v]=s.doom;
 return [
  [30,"台詞一 · 雷點名",stack?"「月光啊！用你的炙熱燒盡敵人！」":"「月光啊！照亮鐵血霸道！」",a+" 往王左上，"+b+" 往右上。其餘六人在王下方。"],
  [33,"寒冰球 · 前四人","第一顆冰給 "+s.ice[0],"每兩秒一人。注意小隊列表，雷和冰可以同時出現。"],
  [35,"雙雷判定",a+" 左上，"+b+" 右上","雷炸完先別離開。八個人都要留在月環內圈。"],
  [36,"月流電圈","月環判定，立刻往 3 號","月環沒有預兆。等傷害出現再整隊南下。"],
  [37,"第一次火連線","火角連上 "+s.fire1,"連線者跟隊伍走。先在 3 號放第一個白圈。"],
  [39,"第一圈 · 3 號",stack?"熱離子光束分攤，放第一圈":"遠離王躲鋼鐵，放第一圈","救世之翼落地就離開 3 號。全員到 4 號，火球還沒炸。"],
  [41,"死亡風暴",u+" 6 秒，"+v+" 10 秒","先看自己的秒數。現在兩人都要留在 4 號吃火。"],
  [42,"第一圈爆炸","3 號的小白圈即將可踩",u+" 等一火結算再回去解，現在不要提早跑。"],
  [43,"一火 · 第二圈","4 號八人吃火，同時放第二圈","有冰消冰，沒冰上火。"+u+" 回 3 號，其餘七人往 A。"],
  [44.45,"短死宣解除",u+" 踩 3 號，解除 6 秒死宣","先繞開 4 號的大白圈。"+v+" 等它爆完再踩。"],
  [46,"第二圈爆炸","4 號留下可踩的小白圈",v+" 從 A 回到 4 號。其他人等他解完再回中間。"],
  [47.45,"長死宣解除",v+" 踩 4 號，解除 10 秒死宣","兩個白圈都處理完了，全員回 4 號。"],
  [49,"巴哈姆特之爪","一仇 MT 受擊，沒有讀條","奈爾連打五下。冰爪開始點剩餘四人，逐一抵銷一火。"],
  [52,"第二次火連線",s.fire2+" 帶線去 A 點單吃","其他七人留在 4 號附近。記住二火連線者，三火他要留在外面。"],
  [55,"第二次雙雷",c+" 和 "+d+" 中雷","第八顆冰已落下。先看火線，消失後兩人再分左右。"],
  [57,"二火 · A 點",s.fire2+" 單吃二火，火線消失",c+" 與 "+d+" 現在向兩側離隊。避開隊友，也別互相波及。"],
  [60,"雙雷收尾","兩道雷在外側結算","接下來是台詞二。這次練習到這裡，記住 "+s.fire2+" 吃過二火。"]
 ]
}

const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join("");
const colors={M:"#345db3",S:"#345db3",H:"#268255",D:"#b64338"};
const waymarks=[["A",0,-114,"#ff727b"],["1",-129,-63,"#ff856f"],["2",129,-63,"#ffd66e"],["3",0,144,"#75baff"],["4",0,0,"#ef9fff"],["B",258,-90,"#ffda64"],["C",-111,252,"#68cdfd"]];
function arena(){
 return `<svg viewBox="-346 -346 692 692" role="img" aria-label="北方在上，奈爾位於 A 和 4 號之間">
 <defs>
  <radialGradient id="na-ground"><stop stop-color="#493f37"/><stop offset=".75" stop-color="#332e2a"/><stop offset="1" stop-color="#211f1d"/></radialGradient>
  <radialGradient id="na-sun"><stop stop-color="#fffffe"/><stop offset=".43" stop-color="#fffadc" stop-opacity=".9"/><stop offset="1" stop-color="#fff1af" stop-opacity="0"/></radialGradient>
  <linearGradient id="na-beam" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#fff8ce" stop-opacity="0"/><stop offset="1" stop-color="#fffde2"/></linearGradient>
 </defs>
 <g class="flr">
 <circle r="300" fill="url(#na-ground)" stroke="#9e8664" stroke-width="2"/>
 <g stroke="#d0a979" fill="none" opacity=".33">
 ${seq(12,i=>`<path transform="rotate(${i*30})" d="M0 -296V-105M-8 -275L0 -288 8 -275 0 -262Z"/>`)}
 ${seq(4,i=>`<path transform="rotate(${i*45})" d="M0 -298V298" stroke="#f7e0b2"/>`)}
 ${[97,102,172,244,247,287,295].map(r=>`<circle r="${r}"/>`).join("")}
 ${seq(72,i=>`<path transform="rotate(${i*5})" d="M0 -296v${i%3?6:12}" stroke-width="2"/>`)}
 </g>
 <path d="M-9 -303 0 -316 9 -303Z" fill="#d5bd86"/>
 <text y="-320" fill="#e9d6af" font-size="16">N</text>
 </g>
 <g class="na-marks">${waymarks.map(([k,x,y,c])=>`<g transform="translate(${x} ${y})" fill="${c}"><path d="M-17 -17H17V17H-17Z" fill="#191614" stroke="${c}" stroke-width="1.6" opacity=".84"/><text y="9" font-size="26">${k}</text></g>`).join("")}</g>
 <g class="na-rays"></g><g class="na-line"></g>
 <g class="na-units">${roles.map(k=>`<g data-unit="${k}"><circle class="na-ring" r="22" fill="none" stroke="#ffe179" stroke-width="3"/><circle r="18.5" fill="${colors[k[0]]}" stroke="#0a0e0f" stroke-width="3"/><circle r="17" fill="none" stroke="#fff" opacity=".72"/><text y="5.3" fill="white" font-size="15">${k}</text></g>`).join("")}</g>
 <g class="na-icons">${roles.map(k=>`<g data-ico="${k}"></g>`).join("")}</g>
 <g class="na-impacts"></g>
 </svg>`
}
function renderClock(svg,model){
 const tokens=new Map(roles.map(r=>[r,[svg.querySelector(`[data-unit="${r}"]`),svg.querySelector(`[data-ico="${r}"]`)]]));
 const pos={},box=[-346,-346,692,692];
 const place=(k,xy)=>{
   pos[k]=xy;
   for(const g of tokens.get(k))g.setAttribute("transform","translate("+xy.join(" ")+")")
 };
 let active,draw;
 return t=>{
   const i=Math.max(0,Math.min(model.moves.length-2,model.moves.findLastIndex(([at])=>at<=t)));
   const [start,from]=model.moves[i],[finish,to]=model.moves[i+1];
   const pct=x=>100*(x-start)/(finish-start);
   if(active!==i){
     const layers=model.effects.filter(e=>e.time<finish&&e.time+e.duration>start).map(e=>({
       ...e.layer,begin:Math.max(0,pct(e.time)),until:Math.min(100,pct(e.time+e.duration))
     }));
     layers.push({type:"foe",size:40,x:0,y:57,angle:0,positional:true});
     const motion=Object.fromEntries(roles.map(r=>[r,[0,100]]));
     const XY=new Map(roles.map(k=>[k,[to[k][0],-to[k][1]]]));
     draw=clockFrame(svg,box,{layers,start:from,motion},new Map(),XY,[],place);
     active=i
   }
   draw(pct(t)/100);
   return pos
 }
}
function highlights(svg,s,t,pos){
 const tether=t>=37&&t<43?s.fire1:t>=52&&t<57?s.fire2:"";
 const line=svg.querySelector(".na-line");
 if(tether){
   const [x,y]=pos[tether];
   const d=`M287 -177L${x} ${y}`;
   line.innerHTML=`<path d="${d}" stroke="#ff6835" stroke-width="7" opacity=".8"/><path d="${d}" stroke="#ffedab" stroke-width="3" stroke-dasharray="13 7" stroke-dashoffset="${-t*60}"/><circle cx="287" cy="-177" r="11" fill="#ff923f" stroke="#fffaab" stroke-width="3"/><text x="285" y="-200" fill="#ffd298" font-size="18">火角</text><circle cx="${x}" cy="${y}" r="23" stroke="#ffb35e" stroke-width="3" fill="none"/>`
 }else if(line.firstChild)line.replaceChildren();
 let light="",sparks="";
 for(const [a,y] of [[39,144],[43,0]]){
   const d=t-a;
   if(d<0||d>=5.45)continue;
   light+=`<g transform="translate(0 ${y})">`;
   if(d<.57)light+=`<path d="M-13 -208H13L6 0H-6Z" fill="url(#na-beam)" opacity="${1-d/.57}"/><circle r="${35+d*75}" fill="url(#na-sun)" opacity="${1-d/.57}"/>`;
   if(d<3)light+=`<circle r="${53-d*14}" fill="none" stroke="#fffce4" stroke-width="2" stroke-dasharray="5 5"/><circle r="53" stroke="#fffee9" fill="#fffade1e" stroke-width="3"/>`;
   else if(d<3.43)light+=`<circle r="${60+(d-3)*90}" fill="url(#na-sun)"/>`;
   else light+=`<circle r="34" fill="url(#na-sun)"/><circle r="21" stroke="white" stroke-width="3" fill="none"/><path d="M0 -15 4 -4 15 0 4 4 0 15 -4 4 -15 0 -4 -4Z" fill="#c39839"/>`;
   light+="</g>"
 }
 for(const [at,ts] of [[35,s.first],[60,s.last]]){
   if(t<at||t>=at+.59)continue;
   for(const k of ts){
     const [x,y]=pos[k];
     sparks+=`<g transform="translate(${x} ${y})" opacity="${1-(t-at)/.6}" fill="none" stroke="#fbe8ff" stroke-width="3">${seq(6,j=>`<path transform="rotate(${60*j+t*26})" d="M0 -23L-7 -45 4 -42 0 -68"/>`)}</g>`
   }
 }
 for(const [at,x,y] of [[43,0,0],[57,0,-114]]){
   if(t<at||t>=at+.68)continue;
   const d=(t-at)/.68;
   light+=`<g transform="translate(${x} ${y})" opacity="${1-d}"><circle r="${60+23*d}" fill="none" stroke="#ffe798" stroke-width="6"/>${seq(12,j=>`<path transform="rotate(${j*30})" d="M0 -42L3 -63 0 ${-80-30*d} -3 -63Z" fill="#ffc35a"/>`)}</g>`
 }
 if(t>=49&&t<53){
   const [x,y]=pos.MT,d=(t-49)%.8;
   if(d<.45)sparks+=`<g transform="translate(${x} ${y})" opacity="${1-d/.46}"><path d="M-28 -18L12 26M-18 -25L22 21M-8 -29L30 13" stroke="#ffc4ab" stroke-width="5"/><circle r="25" stroke="#ff5641" stroke-width="4" fill="none"/></g>`
 }
 svg.querySelector(".na-rays").innerHTML=light;
 svg.querySelector(".na-impacts").innerHTML=sparks
}

const playIcon='<svg width="15" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M3 1 15 8 3 15Z"/></svg>';
const pauseIcon='<svg width="15" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M3 1H7V15H3ZM10 1H14V15H10Z"/></svg>';
function layout(close){
 return `<div class="na-wrap">
  <div class="na-title">
   <div><small>絕巴哈姆特　 /　P2 奈爾　 ·　 三補校對版</small><h2>台詞一到第二次火球</h2></div>
   <div class="na-options">
    <div class="na-segment"><button data-route="stack">月環 → 分攤</button><button data-route="iron">月環 → 鋼鐵</button></div>
    <button class="na-shuffle">重新抽點名</button>
   </div>${close?'<button class="na-exit" aria-label="關閉演練">×</button>':""}
  </div>
  <div class="na-grid">
   <div class="na-timeline"><div class="na-eyebrow">機制時間軸</div><div class="na-stops"></div></div>
   <div class="na-center">
    <div class="na-board">${arena()}<div class="na-phase"></div><button class="na-mini" aria-label="收合小隊" aria-expanded="true"></button></div>
    <div class="na-control">
     <button class="na-play" aria-label="播放">${playIcon}</button>
     <button class="na-reset" title="從頭開始" aria-label="從頭開始">↺</button>
     <output class="na-time"></output>
     <input class="na-seek" type="range" min="30" max="60.65" step=".01" value="30" aria-label="戰鬥時間">
     <select class="na-speed" aria-label="播放速度">${[.25,.5,.75,1,1.5,2].map(x=>`<option value="${x}" ${x===1?"selected":""}>${x}×</option>`).join("")}</select>
    </div>
    <div class="na-call"><button aria-label="上一判定" class="na-prev">‹</button><div><b></b><p></p></div><button aria-label="下一判定" class="na-next">›</button></div>
   </div>
   <div class="na-side">
    <div class="na-panel">
     <div class="na-ph"><b>小隊列表</b><button class="na-sort">調整順序</button></div>
     <div class="na-rows"></div>
     <div class="na-toggle"><label><input type="checkbox" class="na-show" checked>角色狀態</label><label><input class="na-ways" type="checkbox" checked>場標</label></div>
    </div>
    <div class="na-key"><div class="na-eyebrow">狀態判讀</div>
     <div class="na-legend">${Object.keys(icons).map(k=>`<div><img alt="" src="${src(icons[k])}">${k} </div>`).join("")}</div>
     <div class="na-ice"></div>
     <p>雷翼依固定順位，前者左上、後者右上。二火後兩雷分開即可。</p>
     <div class="na-priority">MT ‹ ST ‹ H1 ‹ H2 ‹ H3 ‹ D1 ‹ D2 ‹ D3</div>
    </div>
   </div>
  </div>
  <div class="na-foot">點時間跳到判定，點隊員追蹤走位。點名、距離與爆炸半徑為示意。<span>FINAL FANTASY XIV © SQUARE ENIX CO., LTD.</span></div>
 </div>`
}
export function mountNael(root,{time=30,close=null}={}){
 root.classList.add("na-app");
 root.innerHTML=layout(!!close);
 const $=s=>root.querySelector(s),all=s=>Array.from(root.querySelectorAll(s));
 const svg=$(".na-board svg"),range=$(".na-seek"),play=$(".na-play"),stops=$(".na-stops");
 let s=targeting(),stack=true,model,draw,chapter,active=-1,selected="",sorting=false,order=roles.slice(),cached="";
 let t=time,playing=false,stamp=0,raf=0,speed=1;
 try{
   const pref=JSON.parse(localStorage.getItem("nael-party-order"));
   if(Array.isArray(pref)&&pref.length===8&&roles.every(k=>pref.includes(k)))order=pref
 }catch{}
 function party(){
   $(".na-rows").innerHTML=order.map((k,i)=>`<div class="na-row" data-member="${k}">
    <button class="na-person" data-role="${k}" aria-label="追蹤 ${k}" aria-pressed="${selected===k}"><b style="background:${colors[k[0]]}">${k}</b><span class="na-debuffs"></span></button>
    ${sorting?`<button data-order="-1" aria-label="上移 ${k}" ${i?"":"disabled"}>↑</button><button data-order="1" aria-label="下移 ${k}" ${i===7?"disabled":""}>↓</button>`:""}</div>`).join("");
   $(".na-sort").textContent=sorting?"完成":"調整順序";
   for(const el of all("[data-unit]"))el.classList.toggle("tracked",selected===el.dataset.unit);
   $(".na-mini").innerHTML=order.map(k=>`<span class="na-mrow" data-mini="${k}"><b style="background:${colors[k[0]]}">${k}</b><span class="na-mtags"></span></span>`).join("");
   cached=""
 }
 function badges(){
   const list=conditions(s,t),sig=JSON.stringify(list);
   if(cached===sig)return;
   cached=sig;
   for(const k of roles){
     const row=$(`[data-member="${k}"] .na-debuffs`);
     const group=$(`[data-ico="${k}"]`);
     const val=JSON.stringify(list[k]);
     if(row.dataset.val===val)continue;
     row.dataset.val=val;
     row.innerHTML=list[k].map(([key,left])=>`<span title="${key}${left?" · "+left+" 秒":""}"><img src="${src(icons[key])}" alt="${key}">${left?`<em>${left}</em>`:""}</span>`).join("");
     $(`[data-mini="${k}"] .na-mtags`).innerHTML=row.innerHTML;
     // 右上角固定插槽，秒數只更新小隊列。
     const types=list[k].map(([key])=>key).join();
     if(group.dataset.types!==types){
       group.dataset.types=types;
       group.innerHTML=list[k].map(([key],i)=>`<image x="${12+22*i}" y="-33" width="20" height="26.67" href="${src(icons[key])}"/>`).join("")
     }
   }
 }
 function seek(x){
   t=Math.min(end,Math.max(30,x));
   range.value=t;
   range.style.setProperty("--done",(t-30)/(end-30)*100+"%");
   $(".na-time").textContent=clock(t);
   const idx=chapter.findLastIndex(row=>row[0]<=t);
   if(idx!==active){
     active=idx;
     const [,phase,title,desc]=chapter[idx];
     $(".na-phase").textContent=phase;
     $(".na-call b").textContent=title;
     $(".na-call p").textContent=desc;
     $(".na-prev").disabled=idx===0;
     $(".na-next").disabled=idx===chapter.length-1;
     all("[data-stop]").forEach((b,j)=>b.setAttribute("aria-current",idx===j?"step":"false"));
     const item=stops.children[idx];
     if(stops.scrollWidth>stops.clientWidth){
       stops.scrollLeft=item.offsetLeft-(stops.clientWidth-item.offsetWidth)/2
     }else if(item.offsetTop<stops.scrollTop||item.offsetTop+item.offsetHeight>stops.scrollTop+stops.clientHeight){
       stops.scrollTop=item.offsetTop-stops.clientHeight/3
     }
   }
   const ice=iceTimes.filter(at=>t>=at).length;
   const counter=$(".na-ice");
   if(counter.dataset.n!==String(ice)){
     counter.dataset.n=ice;
     counter.innerHTML=`<div>寒冰球　${ice} / 8　${ice?s.ice[ice-1]:""}</div><div>${seq(8,j=>`<i class="${j<ice?"lit":""}"></i>`)}</div>`;
   }
   const xy=draw(t);
   highlights(svg,s,t,xy);
   badges()
 }
 function prepare(){
   model=sequence(s,stack);draw=renderClock(svg,model);chapter=commentary(s,stack);
   stops.innerHTML=chapter.map(([at,event],i)=>`<button data-stop="${i}"><time>${clock(at)}</time><span>${event}</span></button>`).join("");
   all("[data-route]").forEach(el=>el.setAttribute("aria-pressed",stack===(el.dataset.route==="stack")));
   active=-1;seek(t)
 }
 function pause(){
   playing=false;cancelAnimationFrame(raf);play.innerHTML=playIcon;play.setAttribute("aria-label",t>=end?"重新播放":"播放")
 }
 function frame(now){
   if(!playing||!root.isConnected||document.hidden){pause();return}
   seek(t+Math.max(0,now-stamp)*speed/1000);stamp=now;
   if(t>=end)pause();else raf=requestAnimationFrame(frame)
 }
 function toggle(){
   if(playing){pause();return}
   if(t>=end)seek(30);
   if(matchMedia("(max-width:740px)").matches)$(".na-board").scrollIntoView({block:"nearest"});
   stamp=performance.now();playing=true;play.innerHTML=pauseIcon;play.setAttribute("aria-label","暫停");
   raf=requestAnimationFrame(frame)
 }
 function jump(to){
   seek(to);pause()
 }
 play.onclick=toggle;
 $(".na-reset").onclick=()=>jump(30);
 range.oninput=()=>jump(+range.value);
 $(".na-prev").onclick=()=>jump(chapter[Math.max(0,active-1)][0]);
 $(".na-next").onclick=()=>jump(chapter[Math.min(chapter.length-1,active+1)][0]);
 $(".na-speed").onchange=e=>{speed=+e.target.value};
 $(".na-mini").onclick=e=>{
   const btn=e.currentTarget,visible=btn.getAttribute("aria-expanded")!=="true";
   btn.setAttribute("aria-expanded",String(visible));
   btn.setAttribute("aria-label",visible?"收合小隊":"顯示小隊")
 };
 $(".na-show").onchange=e=>{$(".na-icons").style.display=e.target.checked?"":"none"};
 $(".na-ways").onchange=e=>{$(".na-marks").style.display=e.target.checked?"":"none"};
 $(".na-shuffle").onclick=()=>{pause();t=30;s=targeting(true);prepare()};
 $(".na-sort").onclick=()=>{sorting=!sorting;party();badges()};
 if(close)$(".na-exit").onclick=close;
 root.onclick=e=>{
   const btn=e.target.closest("button");if(!btn)return;
   const {route,stop,role,order:delta}=btn.dataset;
   if(route){stack=route==="stack";prepare()}
   if(stop!=null)jump(chapter[+stop][0]);
   if(role){selected=selected===role?"":role;party();badges()}
   if(delta){
     const i=order.indexOf(btn.closest(".na-row").dataset.member),j=i+Number(delta);
     if(j<0||j>7)return;
     [order[i],order[j]]=[order[j],order[i]];
     try{localStorage.setItem("nael-party-order",JSON.stringify(order))}catch{}
     party();badges()
   }
 };
 root.onkeydown=e=>{
   if(e.target.closest("select,input,button"))return;
   if(e.key===" "){e.preventDefault();toggle()}
   if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();jump(t+(e.key==="ArrowLeft"?-.5:.5))}
 };
 party();prepare();
 return {pause}
}
export function openNael(opts={}){
 if(document.querySelector("dialog.na-app"))return;
 const el=document.createElement("dialog");
 el.setAttribute("aria-label","奈爾台詞一至二火連續演練");
 document.body.append(el);
 const player=mountNael(el,{...opts,close:()=>el.close()});
 el.onclose=()=>{player.pause();el.remove()};
 el.showModal();
 el.querySelector(".na-play").focus({preventScroll:true})
}
