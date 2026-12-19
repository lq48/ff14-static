/* =====================================================================
   全站共用導覽：桌面版頂部列＋手機版底部導覽＋使用者選單
   用法（每頁一行）：
     import { mountNav } from "./nav.js?v=15";
     mountNav({ page:"events", auth });          // auth 可省略（例如莫古試算）
   大廳另外用 setNavUser() 帶入暱稱，用 setNavActive() 切換目前所在位置，
   用 setNavCache() 存下「我的固定團」與置頂工具（只存在這台裝置的 localStorage），其他頁的下拉選單就能直接用。
   這個模組負責顯示與登出；另外檢查「飛地成員核可」：用 Discord 登入、但不在 enclaveMembers 名單的人，
   會看到「等待總團長核可」畫面，並自動送出申請（enclaveReq/{uid}）。真正的權限由 firestore.rules 把關，這裡只是畫面。
   ===================================================================== */
import { mountMusic } from "./bgm.js?v=2";
import { icon } from "./icons.js?v=8";
import { OWNER_EMAIL, OWNER_DISCORD_ID } from "./config.js";
const FB_AUTH="https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js"; // 只有傳入 auth 的頁面才會載入
const FB_FS="https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const ITEMS=[
  {k:"lobby", href:"index.html",       ico:"home",  n:"大廳",   full:"大廳"},
  {k:"team",  href:"index.html#teams", ico:"team",  n:"固定團", full:"固定團"},
  {k:"events",href:"events.html",      ico:"event", n:"揪團",   full:"揪團活動"},
  {k:"away",  href:"away.html",        ico:"cal",   n:"請假",   full:"請假日曆"},
  {k:"news",  href:"news.html",        ico:"note",  n:"情報",   full:"情報", desk:true}, // 飛地最新情報；手機從選單或大廳進入
  {k:"memories",href:"memories.html", ico:"photo", n:"回憶",   full:"回憶", desk:true}, // 只在桌面導覽；手機從大廳進入
  {k:"tools", href:"index.html#tools", ico:"link",  n:"工具",   full:"工具"},
];
const S={page:"",active:"",auth:null,user:null,over:null,open:false,opts:{},bottom:true,dd:"",mopen:false};
const CACHE_K="navCache";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const store={get(k){try{return localStorage.getItem(k)||"";}catch(e){return"";}},set(k,v){try{v?localStorage.setItem(k,v):localStorage.removeItem(k);}catch(e){}}};
function dcAvatar(dc,av){
  if(!dc)return"https://cdn.discordapp.com/embed/avatars/0.png";
  if(av)return"https://cdn.discordapp.com/avatars/"+dc+"/"+av+".png?size=64";
  let i=0;try{i=Number((BigInt(dc)>>22n)%6n);}catch(_){}return"https://cdn.discordapp.com/embed/avatars/"+i+".png";
}

/* 下拉選單的快捷入口。固定團與置頂工具來自大廳存下的快取，連結在這裡組，不直接用快取裡的網址 */
function readCache(){try{const c=JSON.parse(store.get(CACHE_K)||"null");return c&&typeof c==="object"?c:null;}catch(_){return null;}}
const httpUrl=u=>/^https?:\/\//i.test(String(u||""))?String(u):"";
const enc=encodeURIComponent;
function subLinks(k){
  const c=(S.user||!S.auth)?readCache():null,L=[];
  if(k==="team"){
    (Array.isArray(c&&c.t)?c.t:[]).slice(0,4).forEach(t=>{if(!t||!t.id)return;
      L.push({h:"index.html?team="+enc(t.id),n:t.n||"固定團",grp:1,tid:t.id});
      if(t.sv)L.push({h:"schedule.html?team="+enc(t.id),n:"出席調查",sub:1});
      if(t.bis)L.push({h:"index.html?team="+enc(t.id)+"&mod=bis",n:"裝備進度",sub:1,tid:t.id,mod:"bis"});
      if(t.mit)L.push({h:"mit.html?team="+enc(t.id),n:"減傷軸",sub:1});});
    L.push({h:"index.html#teams",n:"全部固定團",all:1,navk:"team"});
  }else if(k==="events"){L.push({h:"events.html",n:"全部揪團活動"},{h:"events.html?new=1",n:"＋ 發起揪團"});}
  else if(k==="away"){L.push({h:"away.html",n:"請假行事曆"},{h:"away.html?new=1",n:"＋ 我要請假"});}
  else if(k==="news"){L.push({h:"news.html",n:"全部情報"},{h:"news.html?new=1",n:"＋ 投稿情報"});}
  else if(k==="memories"){L.push({h:"memories.html",n:"全部回憶"},{h:"memories.html?new=1",n:"＋ 新增回憶"});}
  else if(k==="tools"){
    (Array.isArray(c&&c.p)?c.p:[]).slice(0,5).forEach(x=>{const u=x&&httpUrl(x.u);if(u)L.push({h:u,n:x.t||u,ext:1,pin:1});});
    L.push({h:"schedule.html",n:"出席時間調查"},{h:"moogle.html",n:"莫古莫古大收集試算"},{h:"index.html#tools",n:"冒險工具箱",all:1,navk:"tools"});
  }
  return L;
}
function subHTML(k){
  return subLinks(k).map(x=>'<a href="'+esc(x.h)+'" class="'+(x.grp?"g":x.sub?"s":x.all?"all":"")+'"'+
    (x.ext?' target="_blank" rel="noopener noreferrer"':'')+(x.navk?' data-navk="'+x.navk+'"':'')+
    (x.tid?' data-navk="tm" data-tid="'+esc(x.tid)+'"'+(x.mod?' data-mod="'+x.mod+'"':''):'')+'>'+
    (x.pin?icon("pin",14):x.grp?icon("team",15):'')+'<span>'+esc(x.n)+'</span>'+(x.ext?'<small>↗</small>':'')+'</a>').join("");
}
/* 大廳登入後存下我的固定團（名稱與可用的功能）與置頂工具；傳 null 清除（登出） */
export function setNavCache(c){const v=c?JSON.stringify(c):"";if(v===store.get(CACHE_K))return;store.set(CACHE_K,v);paint();}

export function mountNav(opts={}){
  S.opts=opts;S.page=opts.page||"";S.active=opts.active||S.page;S.auth=opts.auth||null;S.bottom=opts.bottom!==false;
  let bar=document.getElementById("sitebar");
  if(!bar){bar=document.createElement("header");bar.id="sitebar";document.body.prepend(bar);}
  bar.className="sitebar";
  if(!document.getElementById("bnav")){const b=document.createElement("nav");b.id="bnav";b.className="bnav";b.setAttribute("aria-label","主要導覽");document.body.appendChild(b);}
  document.body.classList.toggle("has-bnav",S.bottom);
  paint();
  if(S.auth)import(FB_AUTH).then(({onAuthStateChanged})=>{
    onAuthStateChanged(S.auth,async u=>{
      if(!u){S.user=null;paint();showPending(null);return;}
      let c={};try{c=(await u.getIdTokenResult()).claims||{};}catch(_){}
      const owner=!!((u.email&&u.email.toLowerCase()===OWNER_EMAIL.toLowerCase())||c.dc===OWNER_DISCORD_ID);
      S.user={name:c.dcn||u.email||"已登入",avatar:c.dc?dcAvatar(c.dc,c.dca):"",owner};paint();
      if(!owner&&c.dc)checkApproval(u,c);else showPending(null);
    });
  }).catch(e=>console.warn("nav auth",e));
  document.addEventListener("click",onDocClick);
  document.addEventListener("keydown",e=>{if(e.key!=="Escape")return;
    if(S.open){S.open=false;paint();const b=document.getElementById("sbUbtn");if(b)b.focus();return;}
    if(S.dd){const k=S.dd;S.dd="";paint();const b=document.querySelector('[data-dd="'+k+'"]');if(b){b.focus();
      /* 滑鼠還停在上面時也要收起，移開後才恢復滑過展開 */
      const w=b.closest(".sb-dd");w.classList.add("nohover");w.addEventListener("mouseleave",()=>w.classList.remove("nohover"),{once:true});}return;}
    if(S.mopen){S.mopen=false;paint();const b=document.getElementById("sbMbtn");if(b)b.focus();}});
}
/* ===== 飛地成員核可 =====
   讀不到名單（例如規則還沒發布）時不擋畫面，避免誤把所有人鎖在外面；真正的限制在 firestore.rules */
async function checkApproval(u,c){
  try{
    const fs=await import(FB_FS),db=fs.getFirestore(S.auth.app);
    const ok=(await fs.getDoc(fs.doc(db,"enclaveMembers",u.uid))).exists();
    if(ok){showPending(null);return;}
    const req={dc:String(c.dc),dcName:String(c.dcn||"").slice(0,40),avatar:String(c.dca||"").slice(0,64),at:Date.now()};
    let sent=false;
    try{const old=await fs.getDoc(fs.doc(db,"enclaveReq",u.uid));
      if(old.exists())sent=true;else{await fs.setDoc(fs.doc(db,"enclaveReq",u.uid),req);sent=true;}}catch(e){console.warn("enclaveReq",e&&e.code);}
    showPending({name:req.dcName||"Discord 使用者",avatar:dcAvatar(req.dc,req.avatar),sent});
  }catch(e){console.warn("enclave check",e&&e.code);showPending(null);}
}
function showPending(p){
  let el=document.getElementById("enclavePending");
  if(!p){if(el)el.remove();document.documentElement.classList.remove("enclave-pending");return;}
  if(!document.getElementById("enclavePendingCss")){const st=document.createElement("style");st.id="enclavePendingCss";
    st.textContent="#enclavePending{position:fixed;inset:0;z-index:200;display:grid;place-items:center;padding:20px;background:var(--bg,#f4efe6)}"+
      "#enclavePending .ep-card{max-width:420px;width:100%;text-align:center;padding:28px 24px;border-radius:20px;background:var(--surface,#fff);color:var(--ink,#222);box-shadow:0 12px 40px -18px #0005}"+
      "#enclavePending img{width:64px;height:64px;border-radius:50%}#enclavePending h2{margin:12px 0 8px;font-size:20px}"+
      "#enclavePending p{margin:0 0 10px;line-height:1.7}#enclavePending .ep-s{font-size:13.5px;color:var(--muted,#666)}"+
      "#enclavePending .ep-a{display:flex;gap:10px;justify-content:center;margin-top:14px}"+
      "#enclavePending .ep-btn{min-height:40px;padding:0 18px;border-radius:999px;border:1px solid var(--accent,#2F63C9);background:var(--accent,#2F63C9);color:var(--accent-ink,#fff);font:inherit;font-weight:700;cursor:pointer}"+
      "#enclavePending .ep-btn.ghost{background:transparent;color:var(--ink,#222);border-color:var(--line,#ccc)}"+
      "html.enclave-pending body{overflow:hidden}";
    document.head.appendChild(st);}
  if(!el){el=document.createElement("div");el.id="enclavePending";el.setAttribute("role","dialog");el.setAttribute("aria-modal","true");el.setAttribute("aria-labelledby","enclavePendingH");document.body.appendChild(el);}
  document.documentElement.classList.add("enclave-pending");
  el.innerHTML='<div class="ep-card"><img src="'+esc(p.avatar)+'" alt=""><h2 id="enclavePendingH">等待總團長核可</h2>'+
    '<p>你已用 Discord 登入（<b>'+esc(p.name)+'</b>）。<br>光之戰士飛地需要總團長核可後，才能看到飛地的內容。</p>'+
    '<p class="ep-s">'+(p.sent?'申請已送出，核可後重新整理頁面即可使用。':'申請暫時無法送出，請稍後重新整理，或直接在 Discord 聯絡總團長。')+'</p>'+
    '<div class="ep-a"><button type="button" class="ep-btn" data-ep="reload">重新檢查</button><button type="button" class="ep-btn ghost" data-nav="logout">登出</button></div></div>';
  el.querySelector('[data-ep="reload"]').onclick=()=>location.reload();
}

/* 大廳登入後帶入暱稱與頭像（比 Discord 名稱更像自己） */
export function setNavUser(over){const k=JSON.stringify(over||null);if(k===S.overKey)return;S.overKey=k;S.over=over||null;paint();}
export function setNavActive(k){if(S.active===k)return;S.active=k;paint();}

function navLinks(cls){
  return ITEMS.filter(it=>cls!=="b"||!it.desk).map(it=>{const cur=it.k===S.active;
    const a='<a href="'+it.href+'"'+(cur?' aria-current="page"':'')+' data-navk="'+it.k+'">'+
      (cls==="b"?'<span class="bi">'+icon(it.ico,22)+'</span><span>'+it.n+'</span>':icon(it.ico,18)+'<span>'+it.full+'</span>')+'</a>';
    if(cls==="b"||it.k==="lobby")return a;
    const op=S.dd===it.k;
    /* 桌面：滑鼠移上去就展開；鍵盤或觸控按旁邊的小箭頭 */
    return'<div class="sb-dd'+(op?' open':'')+'">'+a+'<button type="button" class="sb-ddbtn" data-dd="'+it.k+'" aria-expanded="'+op+'" aria-controls="sbDrop-'+it.k+'" aria-label="'+it.full+'的快捷入口">'+icon("down",14)+'</button>'+
      '<div class="sb-drop" id="sbDrop-'+it.k+'">'+subHTML(it.k)+'</div></div>';}).join("");
}
/* 手機：右上角「選單」展開全部分類與快捷入口 */
function mobileHTML(){
  return'<div class="sb-mpanel" id="sbMpanel"'+(S.mopen?'':' hidden')+'>'+ITEMS.map(it=>{const cur=it.k===S.active,sub=it.k==="lobby"?"":subHTML(it.k);
    return'<div class="sb-mg"><a class="sb-mh" href="'+it.href+'" data-navk="'+it.k+'"'+(cur?' aria-current="page"':'')+'>'+icon(it.ico,18)+'<span>'+it.full+'</span></a>'+(sub?'<div class="sb-ms">'+sub+'</div>':'')+'</div>';}).join("")+'</div>';
}
function userHTML(){
  const u=S.user?{...S.user,...(S.over||{})}:null;
  if(!u)return (!S.auth||S.page==="lobby")?"":'<a class="sb-login" href="index.html">登入</a>';
  const theme=store.get("themePref"),D=document.documentElement,sAvail=D.getAttribute("data-season-avail"),sOn=!!D.getAttribute("data-season");
  let h='<button type="button" class="sb-ubtn" id="sbUbtn" aria-expanded="'+S.open+'" aria-controls="sbMenu">'+
    (u.avatar?'<img src="'+esc(u.avatar)+'" alt="">':icon("users",20))+'<span class="nm">'+esc(u.name)+'</span>'+icon("down",16)+'</button>';
  if(S.open){
    h+='<div class="sb-menu" id="sbMenu">'+
      '<div class="mh">'+esc(u.name)+(u.owner?'・總團長':'')+'</div>'+
      '<a href="index.html#profile" data-nav="profile">'+icon("users")+'我的靈魂水晶</a>'+
      (u.owner?'<a href="members.html">'+icon("team")+'飛地成員核可</a>':'')+
      '<hr><div class="mh">深淺色</div><div class="sb-seg" role="group" aria-label="深淺色">'+
        [["","跟隨系統"],["light","淺色"],["dark","深色"]].map(([v,n])=>'<button type="button" data-theme-set="'+v+'" aria-pressed="'+(theme===v)+'">'+n+'</button>').join("")+'</div>'+
      (sAvail?'<div class="mh">季節主題</div><div class="sb-seg" role="group" aria-label="星芒節限定主題"><button type="button" data-season-set="on" aria-pressed="'+sOn+'">星芒節</button><button type="button" data-season-set="off" aria-pressed="'+!sOn+'">原本外觀</button></div>':'')+
      '<hr><button type="button" class="mi" data-nav="logout">'+icon("logout")+'登出</button></div>';
  }
  return h;
}
function paint(){
  const bar=document.getElementById("sitebar");if(!bar)return;
  bar.innerHTML='<div class="sb-in"><a class="sb-brand" href="index.html" data-navk="lobby"><span class="sb-logo">'+icon("home",20)+'</span><span>光之戰士．飛地</span></a>'+
    '<nav class="sb-nav" aria-label="主要導覽">'+navLinks("t")+'</nav><span data-music-slot></span><div class="sb-user">'+userHTML()+'</div>'+
    '<button type="button" class="sb-mbtn" id="sbMbtn" aria-expanded="'+S.mopen+'" aria-controls="sbMpanel" aria-label="選單"><span class="bars" aria-hidden="true"><i></i><i></i><i></i></span></button></div>'+
    '<nav class="sb-mnav" aria-label="選單">'+mobileHTML()+'</nav>';
  mountMusic(bar.querySelector("[data-music-slot]"));
  const b=document.getElementById("bnav");if(b)b.innerHTML=S.bottom?navLinks("b"):"";
}
async function onDocClick(e){
  const t=e.target;
  if(t.closest("#sbUbtn")){S.open=!S.open;paint();if(S.open){const f=document.querySelector("#sbMenu a,#sbMenu button");if(f)f.focus();}return;}
  if(S.open&&!t.closest("#sbMenu")){S.open=false;paint();}
  const dd=t.closest("[data-dd]");
  if(dd){const k=dd.dataset.dd;S.dd=S.dd===k?"":k;paint();const b=document.querySelector('[data-dd="'+k+'"]');if(b)b.focus();
    if(S.dd){const f=document.querySelector("#sbDrop-"+k+" a");if(f)f.focus();}return;}
  if(S.dd&&!t.closest(".sb-drop")){S.dd="";paint();}
  if(t.closest("#sbMbtn")){S.mopen=!S.mopen;paint();const b=document.getElementById("sbMbtn");if(b)b.focus();return;}
  if(S.mopen&&!t.closest("#sbMpanel")){S.mopen=false;paint();}
  const th=t.closest("[data-theme-set]");
  if(th){const v=th.dataset.themeSet;store.set("themePref",v);
    if(v)document.documentElement.setAttribute("data-theme",v);else document.documentElement.removeAttribute("data-theme");
    paint();const nb=document.querySelector('[data-theme-set="'+v+'"]');if(nb)nb.focus();return;}
  const ss=t.closest("[data-season-set]");
  if(ss){const on=ss.dataset.seasonSet==="on",D=document.documentElement;store.set("seasonPref",on?"on":"off");
    if(on)D.setAttribute("data-season",D.getAttribute("data-season-avail"));else D.removeAttribute("data-season");
    paint();const nb=document.querySelector('[data-season-set="'+(on?"on":"off")+'"]');if(nb)nb.focus();return;}
  const a=t.closest("[data-nav]");if(!a)return;
  const k=a.dataset.nav;
  if(k==="profile"&&S.opts.onProfile){e.preventDefault();S.open=false;paint();S.opts.onProfile();return;}
  if(k==="logout"&&S.auth){S.open=false;store.set(CACHE_K,"");paint();try{const {signOut}=await import(FB_AUTH);await signOut(S.auth);}catch(err){console.error(err);}if(S.opts.onLogout)S.opts.onLogout();}
  /* 大廳內部跳到區塊：同一頁時交給大廳處理，不重新載入 */
}
document.addEventListener("click",e=>{
  const a=e.target.closest("[data-navk]");if(!a)return;
  if(a.closest(".sb-drop,.sb-mpanel")&&(S.dd||S.mopen)){S.dd="";S.mopen=false;setTimeout(paint);}
  if(!S.opts.onNavigate)return;
  if(S.opts.onNavigate(a.dataset.navk,a.getAttribute("href"),a.dataset)===true)e.preventDefault();
});
