// 閱讀進度、對照原文與草稿工具只存在瀏覽器。資料寫入沿用 guide.html 的權限檢查與儲存流程。
import {mountPhases} from "./guide-phases.js?v=3";
import {lazyAction} from "./lazy-action.js?v=1";
const loadCopyDesk=lazyAction("草稿工具", retry=>import("./guide-copy.js?v=1"+retry));
const one=(s,p=document)=>p.querySelector(s), all=(s,p=document)=>[...p.querySelectorAll(s)];
const nn=n=>String(n).padStart(2,"0");
const isMap=b=>["xp","xpref"].includes(b.t);
const hasStage=b=>isMap(b)||["fof","lc","burn","swap"].includes(b.t);
const labels={drill:"動態演練",h:"標題",p:"段落",ul:"條列",img:"圖片",video:"影片",xp:"站位圖",xpref:"減傷軸站位",fof:"罪壤斷連線",lc:"生命計數法",swap:"換組",burn:"燃燒擊"};
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
export const templates={note:"> 注意事項",paths:"- [情況 A] 處理方式\n- [情況 B] 處理方式",grid:"| 身分 | 處理方式 |\n| --- | --- |\n| 全員 | 集合 |"};
export function prose(s,rich,esc) {
  const lines=s.trim().split("\n"), cases=lines.map(l=>l.match(/^- \[([^\]]{1,80})\]\s+(.+)/));
  if (lines.length>=2 && cases.every(Boolean)) return '<div class="g-paths">'+cases.map((m,i)=>`<div><button type="button" data-desk="path" aria-pressed="${!i}">${esc(m[1])}</button><div>${rich(m[2])}</div></div>`).join("")+'</div>';
  if (lines.every(x=>x.startsWith("> "))) return '<div class="g-note">'+rich(lines.map(x=>x.slice(2)).join("\n"))+'</div>';
  if (lines.length>=2 && lines.every(x=>/^\|.*\|$/.test(x)) && /^\|(?:\s*:?-{3,}:?\s*\|)+$/.test(lines[1])) {
    return '<div class="g-grid"><table>'+lines.map((line,i)=>i===1?"":"<tr>"+line.slice(1,-1).split("|").map(c=>i?"<td>"+rich(c.trim())+"</td>":"<th>"+rich(c.trim())+"</th>").join("")+"</tr>").join("")+"</table></div>";
  }
  return '<p class="bp blk">'+rich(s)+'</p>';
}
export function cleanMarks(b) {
  if (!Array.isArray(b.marks)) return {};
  const marks=b.marks.slice(0,128).filter(x=>x && /^(MT|ST|H[1-3]|D[1-4])$/.test(x.role) && typeof x.label==="string" && x.label.trim() && Number.isInteger(x.step) && x.step>0 && x.step<=999)
    .map(x=>({role:String(x.role),step:x.step,label:x.label.trim().slice(0,12),v:Number.isInteger(x.v)&&x.v>=0&&x.v<8?x.v:0}));
  return marks.length?{marks}:{};
}
// 保留原文的順序，前置圖文成為導讀。沒有小標題的長串站位圖也能逐張導覽。
function sections(bs) {
  const out=[];
  let part;
  for (const b of bs) {
    if (!part || b.t==="h" || (hasStage(b) && (part.map || !part.heading && part.items.length))) {
      part={items:[],heading:b.t==="h",sub:!!b.sub,title:b.t==="h"?b.text:hasStage(b)?b.cap||labels[b.t]:"章節導讀",id:b.id};
      out.push(part);
    }
    if(hasStage(b))part.map=b;
    part.items.push(b);
  }
  for (let i=0;i<bs.length;i++) {
    const b=bs[i];if(!isMap(b)||!b.side||!b.n)continue;
    for(const s of out)if(!s.map && bs.slice(i+1,i+1+b.n).some(x=>x.id===s.id))s.map=b;
  }
  return out;
}
// 速查範圍：第一個標題前的總覽，以及每個階段標題到第一個子標題之間的內容。影片、演練與前置知識只在通讀出現。
// 沿用原有標題欄位，不另存資料。沒有階段的文章回傳 null。
export function quickBlocks(bs){
  if(!bs.some(b=>b.t==="h"&&b.phase))return null;
  const ids=new Set();let on=true;
  for(const b of bs){
    if(b.t==="h")on=!!b.phase;
    if(on&&!["video","drill"].includes(b.t))ids.add(b.id);
  }
  return ids;
}
export function createDesk(api){
  const {esc,ctx,touch,render,toast}=api;
  let key="",preview=false,mode="full",index=0,parts=[],tab="outline",prevY=0,observer,chosen="",saved=null;
  let closed=new Set(),role="",partyMode="auto",showMarks=true,navY=0,railY=0,mapOnly=false,quick=read("guide-quick",false)===true,brief=null;
  const button=(a,t,c="",more="")=>`<button type="button" class="gd ${c}" data-desk="${a}" ${more}>${t}</button>`;
  const full=()=>{mode="full";index=0};
  function beforeRender(){
    const c=ctx();
    observer?.disconnect();
    scrollWatch?.disconnect();
    scrollWatch=phases=null;
    navY=one(".toc")?.scrollTop||0;railY=one(".g-links")?.scrollTop||0;
    if(key!==c.key||!c.g){key=c.key;full();preview=false;tab="outline";chosen="";closed.clear();saved=null;role="";navY=railY=0;mapOnly=false}
    if(!c.editing){preview=false;saved=null;lastDraft=null}
    if(!c.editing||!c.canWrite)one("dialog.g-dialog")?.close();
  }
  function install(){
    const c=ctx(),art=one("#main .art");if(!art)return;
    const edit=c.editing&&!preview,bs=c.editing?c.draft.blocks:api.cleanBlocks(c.g.blocks);
    brief=quickBlocks(bs);
    parts=sections(bs);
    index=Math.min(index,Math.max(0,parts.length-1));
    decorateNav();
    const stage=c.stage||"攻略手冊";
    const mark=`<div class="g-kicker">CHAPTER　${nn(1+c.list.findIndex(x=>x.id===c.g.id))}<i></i>${esc(stage)}</div>`;
    if(edit)author(art,mark,bs,c);
    else {
      reader(art,mark,bs,c);
      phases=mountPhases(art,bs,{esc,key,study:mode==="study",go:goHeading,read,write,
        refresh:()=>scrollWatch?.refresh(),select:id=>scrollWatch?.select(id)});
      drillHints(art);
      if(phases){
        markToc();
        scrollWatch?.refresh();
      }
    }
    const links=one(".g-links");if(links)links.scrollTop=railY;
    if(role)all(".g-role").forEach(s=>s.value=role);
    if(!edit){
      const maps=bs.filter(isMap);
      art.addEventListener("arena-status",e=>{
        const b=maps.find(b=>b.id===(e.target.dataset.xp||e.target.dataset.xpr));
        if(b)party(b,c);
      });
      observer=new MutationObserver(changes=>{
        if(changes.some(x=>x.type==="attributes"||x.target.matches(".xpv,.pty")))maps.forEach(b=>party(b,c));
      });
      all("[data-xp],[data-xpr]",art).forEach(x=>observer.observe(x,{childList:true,subtree:true,attributes:true,attributeFilter:["aria-current"]}));
    }
  }
  function decorateNav(){
    const nav=one(".toc"),c=ctx();
    if(!nav||!c.g||one(".g-mast",nav))return;
    nav.insertAdjacentHTML("afterbegin",`<div class="g-mast"><small>光之戰士 · 飛地</small><strong>攻略目錄</strong></div><input class="g-search" type="search" placeholder="搜尋章節或機制" aria-label="搜尋章節或機制">`);
    one(".g-search").oninput=e=>{
      const q=e.target.value.trim().toLowerCase();
      all("a,h5",nav).forEach(x=>{
        const row=x.closest(".g-toc-row");
        x.hidden=!!q && !(row||x).textContent.toLowerCase().includes(q) &&
          !(row && all("button",row).some(btn=>btn.title.toLowerCase().includes(q)));
      });
    };
    nav.scrollTop=navY;
  }
  // 閱讀版面固定：左欄目錄、中間文章，不因模式切換改變欄寬。
  // 「逐步閱讀」在同一欄裡一次顯示一節；「只看圖」收起文字，只留標題、站位圖與演練。
  function reader(art,mark,bs,c){
    const has=parts.some(x=>x.map),step=parts[index],show=!!step&&mode!=="full";
    if(!show)mode="full";
    const quickOn=!show&&quick&&!!brief;
    const opts=c.roles.map(x=>`<option>${x}</option>`).join("");
    const picker=has?`<div class="g-picker"><label>視角 <select class="g-role" aria-label="站位視角"><option value="">依團隊設定</option><option value="all">全隊</option>${opts}</select></label><label>小隊列表 <select class="g-partymode" aria-label="小隊列表">${[["auto","有狀態時顯示"],["on","一律顯示"],["off","隱藏"]].map(([k,t])=>`<option value="${k}"${k===partyMode?" selected":""}>${t}</option>`).join("")}</select></label></div>`:"";
    const switcher=!show&&brief?`<div class="g-mode" role="group" aria-label="閱讀模式">${[["long","通讀","開打前完整看一遍"],["quick","速查","打本時只看口訣、分工與站位圖"]].map(([k,t,tip])=>button(k,t,(k==="quick")===quick?"sel":"",`title="${tip}" aria-pressed="${(k==="quick")===quick}"`)).join("")}</div>`:"";
    const tools=switcher+(quickOn?"":parts.length?(show?button("full","✕ 結束逐步閱讀","sel"):button("study","逐步閱讀","",'title="從目前讀到的段落開始，一次一節（← → 切換、Esc 結束）"')):"")
      +(!show&&!quickOn&&bs.some(b=>hasStage(b)||b.t==="drill")?button("maponly",mapOnly?"顯示全文":"只看圖",mapOnly?"sel":"",'aria-pressed="'+mapOnly+'"'):"");
    art.insertAdjacentHTML("afterbegin",`<div class="g-head">${mark}<div class="g-tools">${tools}${picker}</div></div>`);
    if(preview)art.insertAdjacentHTML("afterbegin",`<div class="g-preview">團員預覽 · 尚未發布${button("back","返回編輯","solid")}</div>`);
    if(!parts.length)return;
    const shell=document.createElement("div");shell.className="g-shell g-read"+(art.classList.contains("wide")?" g-wide":"");
    art.before(shell);shell.append(art);
    if(!show){
      const kinds=new Map(bs.map(b=>[b.id,b.t]));
      all(".vb",art).forEach(el=>el.classList.toggle("g-txt",["p","ul"].includes(kinds.get(el.dataset.vb))));
      art.classList.toggle("g-maponly",mapOnly&&!quickOn);
      if(quickOn){
        art.classList.add("g-quick");
        all(".vb",art).forEach(el=>{if(!brief.has(el.dataset.vb))el.classList.add("g-detail")});
        all(".toc a.sub,.tocm a.sub").forEach(a=>{if(!brief.has(a.hash.slice(3)))a.classList.add("g-quick-off")});
      }
      // 捲動時記住讀到哪一節（標題已捲過視窗上方三成的最後一節），左欄目錄同步標示；「逐步閱讀」從這一節開始。
      const heads=parts.map(p=>one('[data-vb="'+p.id+'"]',art));
      let raf=0,selected;
      const spy=()=>{raf=0;if(mode!=="full"||!shell.isConnected)return;
        // 末段太短時無法捲到視窗上方三成，抵達頁底就同步到最後一節。
        const atEnd=phases && scrollY>0 && scrollY+innerHeight>=document.documentElement.scrollHeight-1;
        const line=atEnd?innerHeight:innerHeight*.3;let i=0;
        heads.forEach((el,j)=>{if(el&&(!phases||el.getClientRects().length)&&el.getBoundingClientRect().top<=line)i=j});
        // 高視窗或短章節可同時看到下一節。明確跳轉時優先停在點選的段落。
        if(selected){
          selected.y??=scrollY;
          const rect=heads[selected.index]?.getBoundingClientRect();
          if(Math.abs(scrollY-selected.y)>16 || !rect?.height || rect.bottom<=0 || rect.top>=innerHeight)selected=null;
          else i=selected.index;
        }
        if(i!==index){index=i;markToc()}};
      const onScroll=()=>{if(!raf)raf=requestAnimationFrame(spy)};
      addEventListener("scroll",onScroll,{passive:true});
      if(bs.some(b=>b.t==="h"&&b.phase))addEventListener("resize",onScroll);
      scrollWatch={refresh:onScroll,select(id){
        const target=parts.findIndex(p=>p.id===id);
        selected=target<0?null:{index:target};
        onScroll();
      },disconnect(){
        removeEventListener("scroll",onScroll);removeEventListener("resize",onScroll);cancelAnimationFrame(raf)
      }};
      spy();
      markToc();
      return;
    }
    shell.classList.add("g-study");
    const entries=parts.map((s,i)=>`<option value="${i}" ${i===index?"selected":""}>${nn(i+1)}　${esc(s.title||"未命名")}${s.map?"　· 站位":""}</option>`).join("");
    const move=`<div class="g-move">${button("prev","‹ 上一節","",index>0?"":"disabled")}<select aria-label="閱讀段落" class="g-jump">${entries}</select>${index+1<parts.length?button("next","下一節 ›","solid"):button("full","回全文","solid")}</div>`;
    const blocks=new Map(all(".vb",art).map(el=>[el.dataset.vb,el]));
    const page=document.createElement("section");page.className="g-lesson";
    page.innerHTML=`<div class="g-in">${move}<div class="g-count">${nn(index+1)} / ${nn(parts.length)}　逐步閱讀</div><div class="g-prose"></div></div>`;
    const text=one(".g-prose",page);
    if(!step.heading)text.innerHTML=`<h3>${esc(step.title)}</h3>`;
    for (const b of step.items)if(b!==step.map&&blocks.has(b.id))text.append(blocks.get(b.id));
    if(step.map&&blocks.has(step.map.id)){
      const side=document.createElement("aside"); side.className="g-arena";
      side.append(blocks.get(step.map.id));page.append(side);
      page.classList.add("with-map");
    }
    // 章節切換時只掛載當前段落，減少同時解碼的站位圖。
    for(const n of [...art.children])if(!n.matches(".g-preview,.g-head,h2,.meta"))n.remove();
    art.append(page);
    if(!step.map)shell.classList.add("text-only");
    markToc();
  }
  // 桌機與手機使用同一套演練定位。逐步閱讀先掛載演練所在節。
  function drillHints(art){
    const marked=new Set(), groups=new Map();
    let heading,anchor;
    for(const [i,part] of parts.entries()){
      if(part.heading)heading=part.id;
      for(const b of part.items){
        if(b.t!=="drill")continue;
        const name=b.cap?.trim()||api.drillName(b);
        const open=()=>{
          const drawer=one(".tocm");
          if(drawer?.open)drawer.open=false;
          if(mode==="study"&&index!==i)jump(i);
          reveal(b.id,part.id);
          const card=one(`[data-vb="${CSS.escape(b.id)}"] .g-drill`);
          card?.scrollIntoView({block:"start"});
          card?.querySelector(".na-inline")?.focus({preventScroll:true});
        };
        const links=phases?.linksFor(b.id);
        if(links){
          for(const link of links){
            if(!groups.has(link))groups.set(link,[]);
            groups.get(link).push({name,open,block:b});
          }
          continue;
        }
        // 未分階段的舊攻略沿用段落預告。
        if(heading)marked.add("#b-"+heading);
        const current=mode==="study" && i===index;
        const header=current&&!part.heading?one(".g-prose>h3",art):
          heading?document.getElementById("b-"+heading):one(".meta",art);
        if(!header || (mode==="study"&&!current&&parts[index].id!==heading))continue;
        const hint=document.createElement("div");
        hint.className="g-drill-hint";
        hint.innerHTML=`<span>本段有動態演練：${esc(name)}</span> · 讀完可在段落中練習 <button type="button" aria-label="捲到演練">▶</button>`;
        one("button",hint).onclick=open;
        (anchor?.header===header?anchor.hint:header).after(hint);
        anchor={header,hint};
      }
    }
    for(const [link,drills] of groups){
      const row=document.createElement("div");
      row.className="g-toc-row";
      link.before(row);
      row.append(link);
      const practice=new Set();
      for(const [i,{name,open,block}] of drills.entries()){
        const btn=document.createElement("button");
        btn.type="button";
        btn.className="g-toc-drill";
        btn.textContent="▶ 演練"+(drills.length>1?" "+(i+1):"");
        btn.title=name;
        btn.setAttribute("aria-label",link.textContent+" "+btn.textContent.slice(2)+" · "+name);
        btn.onclick=open;
        row.append(btn);
        const extra=api.practiceLink?.(block);
        if(extra)practice.add(extra);
      }
      for(const html of practice)row.insertAdjacentHTML("beforeend",html);
    }
    for(const link of all(".toc a.sub,.tocm a.sub")){
      if(marked.has(link.hash))link.insertAdjacentHTML("beforeend",'<span class="g-drill-tag">演練</span>');
    }
  }
  // 左欄目錄（含手機抽屜）標出目前這一節。
  function markToc(){
    const id=parts[index]?.heading?parts[index].id:parts.slice(0,index+1).findLast(p=>p.heading)?.id;
    phases?.sync(parts[index]?.id);
    all(".toc a.sub,.tocm a.sub").forEach(a=>a.classList.toggle("cur",!!id&&a.hash==="#b-"+id));
  }
  let scrollWatch,lastDraft,entry=null,phases=null;
  // 從目錄、連結或演練按鈕前往速查沒有的內容時，先回到通讀。
  function reveal(id,section=id){
    if(quick&&mode==="full"&&brief&&!brief.has(id)&&parts.some(p=>p.items.some(b=>b.id===id)))setQuick(false);
    if(!phases)return;
    phases.reveal(id);
    scrollWatch?.select(section);
  }
  function setQuick(on){quick=on;write("guide-quick",on);render()}
  function goHeading(id){
    if(mode==="study"){
      const i=parts.findIndex(p=>p.id===id);
      if(i>=0)jump(i);
      return;
    }
    reveal(id);
    document.getElementById("b-"+id)?.scrollIntoView({block:"start"});
  }


  function ranks(c){
    const pref=read("guide-ranks:"+c.user,[]);
    return Array.isArray(pref)&&pref.length===8&&c.roles.every(k=>pref.includes(k))?pref:c.roles.slice();
  }
  function party(b,c){
    const el=one(`[data-xp="${b.id}"],[data-xpr="${b.id}"]`);
    if(!el||!one(".pty",el))return;
    const step=1+Number(one('[data-xi][aria-current="step"]',el)?.dataset.xi||0),v=c.xpState[b.id]?.v||0;
    const marks=(b.marks||[]).filter(x=>x.step===step&&x.v===v).concat(el.arenaTags||[]);
    const order=ranks(c),sig=JSON.stringify([step,v,marks,order,partyMode,showMarks]);
    if(el._party===sig&&el._board===one(".pty",el))return;
    el._party=sig;el._board=one(".pty",el);
    const fig=el.closest("figure");if(!fig)return;
    one(".g-party",fig)?.remove();
    all(".g-tag",el).forEach(x=>x.remove());
    let rows="";
    order.forEach((r,i)=>{
      const tags=marks.filter(x=>x.role===r);
      rows+=`<div><b class="r-${r[0]}">${r}</b><span>${tags.map(x=>`<i>${esc(x.label)}</i>`).join("")}</span>${button("up","↑","",`aria-label="上移 ${r}" data-i="${i}" ${i?"":"disabled"}`)}${button("down","↓","",`aria-label="下移 ${r}" data-i="${i}" ${i===7?"disabled":""}`)}</div>`;
      const token=one(`.tok[data-k="${r}"]`,el);
      if(!token||!showMarks||!tags.length)return;
      const tag=document.createElementNS("http://www.w3.org/2000/svg","text");
      tag.setAttribute("class","g-tag");tag.setAttribute("x","15");tag.setAttribute("y","-18");
      tag.textContent=tags.map(x=>x.label).join("  ");token.append(tag);
    });
    if(partyMode!=="off"&&(marks.length||partyMode==="on")){
      fig.insertAdjacentHTML("afterbegin",`<div class="g-party"><header>小隊　${nn(step)}${button("tags",showMarks?"隱藏圖上狀態":"顯示圖上狀態")}</header>${rows}</div>`);
    }
  }
  function author(art,mark,bs,c){
    const shell=document.createElement("div");shell.className="g-shell g-author";
    art.before(shell);shell.append(art);
    const side=document.createElement("aside");side.className="g-rail";
    shell.append(side);
    one(".savebar",art).insertAdjacentHTML("beforeend",button("preview","團員預覽"));
    one(".ed-top",art).insertAdjacentHTML("beforebegin",mark+`<div class="g-actions">${button("draft","＋ 帶入草稿")}${button("send","AI 潤稿")}${button("review","比對回稿")}${saved?button("undo","復原套用"):""}${button("tools","編輯工具","g-mob")}</div>`);
    if(c.draft!==lastDraft){
      closed=new Set(bs.filter(b=>isMap(b)||b.t==="img").map(b=>b.id));
      lastDraft=c.draft;tab="outline";
    }
    const blocks=all(".eb",art);
    blocks.forEach((row,i)=>{
      const b=bs[i];if(!b)return;
      one(".eb-h b",row).insertAdjacentHTML("beforebegin",`<small class="g-number">${nn(i+1)}</small>`);
      if(isMap(b)){
        one(".eb-h .sp",row).insertAdjacentHTML("afterend",button("status","小隊狀態"+(b.marks?.length?" · "+b.marks.length:""),"",`data-id="${b.id}"`));
      }
      let media=one(".bxp,[data-thumb]",row);
      if(media){
        if(media.hasAttribute("data-thumb")){
          const holder=document.createElement("div");media.before(holder);holder.append(media);media=holder;
        }
        media.classList.add("g-media");
        media.hidden=closed.has(b.id);
        media.insertAdjacentHTML("beforebegin",button("fold",media.hidden?"展開"+labels[b.t]:"收起"+labels[b.t]));
      }
      const a=one("textarea",row);
      if(a){const adjust=()=>{a.style.height="auto";a.style.height=Math.min(a.scrollHeight+6,650)+"px"};adjust();a.addEventListener("input",adjust)}
    });
    if(!bs.some(x=>x.id===chosen))chosen=bs[0]?.id;
    side.innerHTML=`<div class="g-tabs">${["大綱","原文","設定"].map((t,i)=>button(["outline","source","settings"][i],t,tab===["outline","source","settings"][i]?"sel":"")).join("")}${button("hide","關閉","g-mob")}</div><div class="g-panel"></div>`;
    const panel=one(".g-panel",side);
    function paint(){
      if(tab==="source"){
        const k="guide-ref:"+key,old=read(k,{});
        panel.innerHTML=`<h3>原文對照</h3><p class="hint">只存在這個瀏覽器，不會發布或附在潤稿檔。</p><label>參考網址<input class="f" aria-label="參考網址" value="${esc(old.url)}"></label><label>原文與個人筆記<textarea class="f" aria-label="原文與個人筆記">${esc(old.text)}</textarea></label><small></small>`;
        panel.oninput=()=>{one("small",panel).textContent=write(k,{url:one("input",panel).value,text:one("textarea",panel).value})?"已存於本機":"瀏覽器無法儲存，離開前請複製備份"};
      }else if(tab==="settings"){
        panel.innerHTML=`<h3>段落設定</h3><p>${button("foldall","收合圖像")} ${button("openall","展開圖像")}</p><p>${button("current","預覽目前段落","solid")}</p><p class="hint">小標題會自動分成預習步驟。每張站位圖可在區塊上方設定小隊狀態。</p><p class="hint">用底部工具插入提醒、分支或表格。每行一個分支，方括號內寫條件。</p>`;
      }else{
        panel.innerHTML=`<div class="g-rt">本篇大綱 <small>${bs.length} 段</small></div><div class="g-links">${bs.map((b,i)=>button("goto",`<small>${nn(i+1)}</small><span>${esc(b.text||b.cap||b.items?.[0]||labels[b.t])}</span>`,(b.t==="h"?"":"sub ")+(b.id===chosen?"active":""),`data-id="${b.id}"`)).join("")}</div>${button("current","預覽目前段落","solid")}`;
      }
    }
    paint();
    art.onfocusin=e=>{
      const row=e.target.closest(".eb");if(!row)return;
      chosen=row.dataset.bid;
      all("[data-id]",side).forEach(btn=>btn.classList.toggle("active",btn.dataset.id===chosen));
    };
    art.oninput=e=>{
      const row=e.target.closest(".eb");if(!row||!["text","items","cap"].includes(e.target.dataset.bf))return;
      const link=one(`[data-id="${row.dataset.bid}"] span`,side);if(link)link.textContent=e.target.value||"未命名";
    };
  }
  // 逐步閱讀每次切換都回到文章頂端（章節標題＋切換列），不論段落長短，畫面位置一致。
  function jump(n,what="study"){
    if(mode==="full"&&what!=="full")entry={y:scrollY,index:Math.min(parts.length-1,Math.max(0,n))};
    index=Math.min(parts.length-1,Math.max(0,n));mode=what;
    render();
    one(".g-jump")?.focus({preventScroll:true});
    scrollTo(0,0);
    const s=parts[index];if(what!=="full"&&s?.heading&&!preview)history.replaceState(null,"","#b-"+s.id);
  }
  function follow(btn){
    if(mode==="full")return false;
    if(isMap(parts[index]?.map||{}))return false;
    const n=parts.findIndex((p,i)=>i>=index&&isMap(p.map||{}));
    const dest=n<0?parts.findLastIndex(p=>isMap(p.map||{})):n;
    if(dest<0)return false;
    const id=parts[dest].map.id,c=ctx();
    const state=c.xpState[id]||(c.xpState[id]={v:parts[dest].map.v||0,mine:true});
    state.i=Math.max(0,+btn.dataset.n-1);jump(dest);return true;
  }
  function apply(fn){
    const c=ctx();if(!c.draft||!c.canWrite||!c.editing||preview)return;
    const before=structuredClone(c.draft);
    fn(c.draft);saved={before,after:JSON.stringify(c.draft)};
    touch();render();
    toast("已套用至草稿，儲存後團員才會看到");
  }
  async function onDesk(e){
    const el=e.target.closest("[data-desk]");if(!el)return;
    const a=el.dataset.desk,c=ctx(),n=+el.dataset.n;
    if(!c.g)return;
    if(a==="full"){if(mode!=="full")exitStudy();return}
    if(a==="part"||a==="start"||a==="study")return jump(a==="part"?n:a==="start"?0:index);
    if(a==="prev"||a==="next")return step(a==="next"?1:-1);
    if(a==="long"||a==="quick"){
      if((a==="quick")===quick)return;
      // 切換後停在同一個階段，還沒讀到第一階段就回到文章開頭。
      const line=innerHeight*.3;
      const phase=all("#main .art .vb").filter(el=>el.querySelector(".bh")&&c.g.blocks.some(b=>b.phase&&b.id===el.dataset.vb)&&el.getBoundingClientRect().top<=line).at(-1)?.dataset.vb;
      setQuick(a==="quick");
      if(phase)goHeading(phase);else scrollTo(0,0);
      one(`[data-desk="${a}"]`)?.focus({preventScroll:true});
      return;
    }
    if(a==="maponly"){
      // 以畫面上第一個切換後仍會顯示的區塊（標題、圖、演練）為錨點，切換後維持它在畫面上的位置。
      const vbs=all("#main .art .vb"),top=96;
      let anchor=vbs.find(x=>!x.classList.contains("g-txt")&&x.getBoundingClientRect().bottom>top);
      const pos=anchor?.getBoundingClientRect().top;const id=anchor?.dataset.vb;
      mapOnly=!mapOnly;render();
      // 站位圖重新掛載時高度會晚一點才撐開，所以隔一幀、250ms 後再校正一次。
      const fix=()=>{const el=id&&one('[data-vb="'+id+'"]');if(el)scrollBy(0,el.getBoundingClientRect().top-pos)};
      fix();requestAnimationFrame(fix);setTimeout(fix,250);
      return;
    }
    if(a==="path"){
      const list=all("button[data-desk=path]",el.closest(".g-paths"));
      list.forEach(x=>x.setAttribute("aria-pressed",x===el));
      const map=el.closest(".g-lesson")?.querySelector(".xpv")||el.closest(".sg")?.querySelector(".xpv");
      const match=map&&all("[data-xv]",map).find(b=>b.textContent.trim()===el.textContent.trim());
      if(match)match.click();return;
    }
    if(a==="party"){partyMode=({auto:"on",on:"off",off:"auto"})[partyMode];const y=scrollY;render();scrollTo(0,y);return}
    if(["tags","up","down"].includes(a)){
      if(a==="tags")showMarks=!showMarks;
      else{const r=ranks(c),i=+el.dataset.i,j=i+(a==="up"?-1:1);if(!r[j])return;[r[i],r[j]]=[r[j],r[i]];write("guide-ranks:"+c.user,r)}
      for(const b of parts.flatMap(s=>s.items).filter(isMap))party(b,c);return;
    }
    if(a==="back"){preview=false;full();render();scrollTo(0,prevY);return}
    if(!c.canWrite||!c.editing||preview)return;
    if(a==="current"||a==="preview"){
      prevY=scrollY;preview=true;
      if(a==="current")jump(parts.findIndex(p=>p.items.some(b=>b.id===chosen)));
      else{full();render();scrollTo(0,0)}
    }else if(a==="tools"||a==="hide")one(".g-rail").classList.toggle("popped",a==="tools");
    else if(["outline","source","settings"].includes(a)){
      const popped=one(".g-rail").classList.contains("popped");
      tab=a;railY=0;render();if(popped)one(".g-rail").classList.add("popped");
    }else if(a==="goto"){
      chosen=el.dataset.id;one(".g-rail").classList.remove("popped");
      const row=document.getElementById("b-"+chosen);row?.scrollIntoView({block:"center"});one("input,textarea",row)?.focus({preventScroll:true});
    }else if(a==="fold"){
      const row=el.closest(".eb"),media=one(".g-media",row);
      if(media.hidden)closed.delete(row.dataset.bid);else closed.add(row.dataset.bid);
      media.hidden=!media.hidden;el.textContent=el.textContent.replace(/^../,media.hidden?"展開":"收起");
    }else if(a==="openall"||a==="foldall"){
      closed=new Set(a==="openall"?[]:c.draft.blocks.map(x=>x.id));render();
    }else if(a==="undo"){
      if(JSON.stringify(c.draft)!==saved.after)return toast("草稿已繼續修改，為了保留新內容，無法整批復原");
      Object.assign(c.draft,saved.before);saved=null;touch();render();
    }else if(["draft","send","review","status"].includes(a)){
      const tools=await loadCopyDesk(el,toast), current=ctx();
      if(tools&&el.isConnected&&current.draft===c.draft&&current.canWrite&&current.editing&&!preview)
        tools.openCopyDesk(api,a,current,apply,el.dataset.id);
    }
  }
  function step(dir){
    const dest=index+dir;
    if(!parts[dest]){if(dir>0)exitStudy();return}
    jump(dest);
  }
  // 結束逐步閱讀：沒換過段落就回到按下前的捲動位置；換過就停在目前這一節。
  function exitStudy(){
    const target=parts[index]?.id,i=index,back=entry&&entry.index===i?entry.y:null;
    entry=null;full();index=Math.max(0,i);mode="full";render();
    // 站位圖會非同步撐開高度，稍後再補一次，避免被頁面高度截斷。
    if(back!=null){scrollTo(0,back);requestAnimationFrame(()=>scrollTo(0,back));setTimeout(()=>scrollTo(0,back),250);return}
    reveal(target);
    const el=target&&one('[data-vb="'+target+'"]');if(el)el.scrollIntoView({block:"start"});else scrollTo(0,0);
  }
  // 逐步閱讀的快捷鍵：← → 上／下一節，Esc 結束。輸入框、選單、站位圖與演練視窗保留自己的按鍵。
  document.addEventListener("keydown",e=>{
    if(mode==="full"||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    const c=ctx();if(!c.g||(c.editing&&!preview))return;
    if(e.target.closest?.("input,select:not(.g-jump),textarea,dialog,[data-xp],[data-xpr],.xpv,.g-drill")||one("dialog[open]"))return;
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();step(e.key==="ArrowRight"?1:-1)}
    else if(e.key==="Escape"){e.preventDefault();exitStudy()}
  });
  // 手機目錄每次重繪都會換節點，捲動監聽只在手機寬度掛一次。
  const mobile=matchMedia("(max-width:860px)");
  let lastY=scrollY;
  function scrollToc(){
    const toc=one(".tocm"),y=Math.max(0,scrollY);
    const down=y>lastY;
    lastY=y;
    if(!toc)return;
    const atEnd=y+innerHeight>=document.documentElement.scrollHeight-1;
    toc.classList.toggle("toc-hidden",down&&!atEnd&&!toc.open);
  }
  function watchToc(){
    lastY=scrollY;
    if(mobile.matches)addEventListener("scroll",scrollToc,{passive:true});
    else{
      removeEventListener("scroll",scrollToc);
      one(".tocm")?.classList.remove("toc-hidden");
    }
  }
  mobile.addEventListener("change",watchToc);
  watchToc();
  document.addEventListener("click",e=>{
    if(e.target.closest(".tocm a"))e.target.closest(".tocm").open=false;
    if(e.target.closest("#app"))onDesk(e);
    const link=e.target.closest('.toc a.sub,.tocm a.sub');
    if(link && mode==="full" && !e.ctrlKey && !e.metaKey)reveal(link.hash.slice(3));
    if(link&&mode!=="full"&&!e.ctrlKey&&!e.metaKey){
      const i=parts.findIndex(p=>p.id===link.hash.slice(3));
      if(i>=0){e.preventDefault();jump(i)}
    }
  });
  document.addEventListener("change",e=>{
    if(e.target.matches(".g-jump"))jump(+e.target.value);
    if(e.target.matches(".g-role")){role=e.target.value;render()}
    if(e.target.matches(".g-partymode")){partyMode=e.target.value;const y=scrollY;render();scrollTo(0,y)}
  });
  return {install,reveal,decorateNav,beforeRender,full,follow,get preview(){return preview},get role(){return role}};
}
