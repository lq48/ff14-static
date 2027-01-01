/* 絕伊甸固定團的 BiS 檢視。沿用飛地的 final 部位、登入身分、權限與即時訂閱。 */
import { esc, safeUrl, JOBS, jobIcon } from "./common.js?v=5";
import { icon } from "./icons.js?v=8";
import { slots, materia, jobSets, routes, gear } from "./fru-bis-data.js?v=2";

const css = document.createElement("link");
css.rel = "stylesheet";
css.href = new URL("./fru-bis.css?v=1", import.meta.url).href;
document.head.append(css);

const keys = ["weapon","shield","head","body","hands","legs","feet","ears","neck","wrists","ring1","ring2","food"];
const jobs = new Map(JOBS.map(j=>[j.k,j.n]));
const byId = new Map(gear.map(g=>[g.id,g]));
const fits = (g,job,i)=>g && g.slot===(i===11?10:i) && g.jobs.includes(job);
const validStone = s=>typeof s==="string" && (s==="" || Object.hasOwn(materia,s));
// 既有分裝表的 raid 專指本期輕量級。次重量級戒指不可列入 M1S 需求或自動分裝。
const source = g=>/^m[1-4]$/.test(g.route) ? "raid" : g.route==="tome" ? "tome" : g.route==="food" ? "craft" : "other";
const legacy = {raid:"零式",tome:"點數",craft:"製作",other:"其他"};
const selected = yes=>yes?" selected":"";
const num = (a,f)=>a.filter(f).length;
const opt = (value,label,on)=>`<option value="${esc(value)}"${selected(on)}>${esc(label)}</option>`;
const ext = (url,label)=>`<a class="fr-link" href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${esc(label)} ${icon("ext",15)}</a>`;

// 優先沿用已建立的輕量級，沒有才提供內建期別。單純查看不會寫入任何文件。
export function prepareTiers(tiers) {
  const id="fru735";
  const existing=tiers.find(t=>t.id===id) || tiers.find(t=>/絕伊甸|光暗未來|\bFRU\b/i.test(t.name))
    || tiers.find(t=>/輕量級/.test(t.name)||/^M1S$/i.test(t.floors?.[0]));
  if(existing)return existing.id;
  tiers.unshift({id,name:"絕伊甸・輕量級",floors:["M1S","M2S","M3S","M4S"],
    drops:{f0:["ears","neck","wrists","ring"],f1:["head","hands","feet","matAcc"],f2:["body","legs","matArmor","matWeapon"],f3:["weapon"]},
    mats:{matArmor:"界雷強化纖維",matAcc:"界雷硬化藥",matWeapon:"武器強化素材"},colls:[],
    kw:{raid:"黑馬冠軍,黑马冠军",aug:"改良型",tome:"綠咬鵑,绿咬鹃"},confirmed:false,builtin:true});
  return id;
}

function parseLink(text,job) {
  let url;
  try { url=new URL(text.trim()); } catch { throw Error("請貼上完整的 XIVTC 分享網址。"); }
  const q=url.searchParams;
  if(url.origin!=="https://bis.xivtc.com"||q.get("duty")!=="FRU")throw Error("請使用 XIVTC 的絕伊甸（FRU）配裝連結。");
  if(q.get("job")!==job||!jobs.has(job))throw Error("連結職業與這位團員的固定團職業不符。");
  const [ver,food,...parts]=(q.get("set")||"").split(".");
  if(ver!=="1"||parts.length!==12)throw Error("需要包含完整 set 參數的 v1 配裝連結。");
  parts.push(/^\d+$/.test(q.get("food")||"")?q.get("food"):food);
  const set=parts.map((part,i)=>{
    if(!/^\d+(?:-[A-Z0_]+)?$/.test(part))throw Error(slots[i]+"格式有誤。");
    const [id,stones]=part.split("-");
    if(id==="0"&&!stones)return null;
    const item=byId.get(Number(id)),melds=stones?stones.split("_").map(x=>x==="0"?"":x):[];
    if(!fits(item,job,i))throw Error(`${slots[i]} #${id} 未收錄或部位不符。`);
    if(melds.length>item.sockets||!melds.every(validStone))throw Error(slots[i]+"的魔晶石不符合孔數或同步限制。");
    return {item,melds};
  });
  if(!set.slice(0,12).some(Boolean))throw Error("連結沒有裝備。");
  if(set[10]&&set[10].item===set[11]?.item)throw Error("兩枚戒指要選不同裝備。");
  return set;
}

const presets=new Map(),localIcons=new Set();
for(const [job,{gcd,food,pieces}] of Object.entries(jobSets)){
  const link="https://bis.xivtc.com/?"+new URLSearchParams({
    job,duty:"FRU",clan:"0",ilvl:"735",lv:"100",food,patch:"7.31",tg:gcd,mode:"priority",
    ...(job==="PLD"?{pri:"CRT.DH.DET.TEN.PIE.SKS"}:{}),set:"1.0."+pieces
  });
  const set=parseLink(link,job);
  for(const part of set)if(part)localIcons.add(part.item.id);
  presets.set(job,{set,link,gcd,food:String(food),pieces});
}
function slotValue(g,melds,st="none") {
  return {name:g.name,src:source(g),aug:g.route==="tome",st,fruId:g.id,melds};
}
export function withPreset(raw,job) {
  const preset=presets.get(job);
  if(!preset)return raw;
  const final={...raw.final};
  preset.set.forEach((part,i)=>{
    if(!part||Object.hasOwn(final,keys[i]))return;
    // 兩枚戒指順序可以對調。已手填其中一枚時，不能再預填相同的唯一裝備。
    if(i===10||i===11){
      const other=i===10?11:10;
      if(resolve(final[keys[other]]||{},job,other).g===part.item)part=preset.set[other];
    }
    final[keys[i]]=slotValue(part.item,part.melds);
  });
  return {...raw,final};
}

function resolve(sl,job,i) {
  const identified=byId.get(sl.fruId);
  const matches=g=>fits(g,job,i)&&(sl.name===g.name||sl.name===g.chs);
  const g=matches(identified)?identified:gear.find(matches);
  const melds=g && g===identified && Array.isArray(sl.melds) ?
    sl.melds.slice(0,g.sockets).map(s=>validStone(s)?s:"") : [];
  return {g,melds};
}
function xivLink(job,rows) {
  if(!jobs.has(job)||!rows.some(r=>r.g&&r.i<12)||rows.some(r=>!r.g&&(r.sl.name||r.sl.src)))return "";
  const parts=Array(12).fill("0");
  for(const {i,g,melds} of rows)if(g&&i<12)parts[i]=String(g.id)+(melds.length?"-"+melds.map(x=>x||"0").join("_"):"");
  const food=String(rows.find(r=>r.i===12)?.g?.id||"auto");
  const set=["1","0",...parts].join(".");
  const preset=presets.get(job);
  if(preset&&food===preset.food&&parts.join(".")===preset.pieces)return preset.link;
  return "https://bis.xivtc.com/?"+new URLSearchParams({job,duty:"FRU",clan:"0",ilvl:"735",lv:"100",food,patch:"7.31",mode:"priority",set});
}
function itemIcon(g,i) {
  const fallback=icon(i===0?"sword":i===12?"gift":"shield",19);
  if(!g)return `<span class="fr-icon">${fallback}</span>`;
  const file=String(g.icon).padStart(6,"0"),folder=file.slice(0,-3)+"000";
  const url=localIcons.has(g.id)?`./icons/fru/${g.id}.png`:`https://v2.xivapi.com/api/asset/ui/icon/${folder}/${file}_hr1.tex?format=png`;
  return `<span class="fr-icon">${fallback}<span style="background-image:url(${url})"></span></span>`;
}
function gem(s,qty="") {
  const m=materia[s];
  return `<span class="fr-gem fr-${s}" title="${esc(m.name)}">${esc(m.stat)}${qty||" +"+m.value}</span>`;
}
function routeText({g,i,sl}) {
  if(!g)return esc(legacy[sl.src]||"尚未設定");
  const r=routes[g.route];
  const txt=r.book?(i===0||i===1?"武器箱":i>=7?"飾品箱":"防具箱")+"／斷章 ×"+r.count
    :g.route==="tome"?"天道 "+g.cost+" ＋ "+g.upgrade:r.label;
  return `<span class="fr-badge fr-${g.route}">${esc(r.badge)}</span><span>${esc(txt)}</span>`;
}
function check(r,edit) {
  const text=r.g?.name||r.sl.name||slots[r.i];
  return `<label class="fr-check"><input type="checkbox" data-fr-got="${r.k}" aria-label="${esc(text)} 已取得"${r.done?" checked":""}${edit&&r.sl.src?"":" disabled"}><span></span></label>`;
}
function row(r,edit) {
  const {i,g,sl,k,melds}=r;
  const stones=melds.filter(Boolean);
  const name=g?.name||sl.name||(sl.src?legacy[sl.src]+"裝備":edit?"選擇裝備":"尚未設定");
  return `<tr class="fr-row${r.done?" fr-done":""}${i===12?" fr-meal":""}" data-fr-row="${k}">
    <td class="fr-status">${check(r,edit)}</td>
    <th scope="row" class="fr-slot">${slots[i]}</th>
    <td class="fr-item"><button type="button" data-fr-detail="${k}">${itemIcon(g,i)}<span>${esc(name)}${g&&i===12?' <small class="fr-hq">HQ</small>':""}${r.part?'<small class="fr-part">待強化</small>':""}</span></button></td>
    <td class="fr-level">${g?"i"+g.ilvl:"—"}</td>
    <td class="fr-src"><div>${routeText(r)}</div></td>
    <td class="fr-stones"><div>${stones.length?stones.map(s=>gem(s)).join(""):g?.route==="food"?"高品質":g?.ilvl>735?"同步後無效":"—"}</div></td>
    <td class="fr-arrow">${icon("right",16)}</td>
  </tr>`;
}
function gearHTML(rows,edit) {
  return `<table class="fr-table" aria-label="畢業裝備清單"><thead><tr>${["取得","部位","裝備名稱","裝等","取得途徑","魔晶石",""].map(t=>`<th scope="col">${t}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(r=>row(r,edit)).join("")}</tbody></table>`;
}
function routesHTML(rows,edit) {
  const groups=new Map();
  for(const r of rows){
    const k=r.g?.route||"legacy";
    if(!groups.has(k))groups.set(k,[]);
    groups.get(k).push(r);
  }
  return `<div class="fr-groups">${[...Object.keys(routes),"legacy"].filter(k=>groups.has(k)).map(k=>{
    const list=groups.get(k),s=routes[k];
    return `<section><div class="fr-group-head">${s?`<span class="fr-badge fr-${k}">${esc(s.badge)}</span>`:""}<strong>${esc(s?.label||"手動配裝")}</strong><small>${num(list,r=>r.done)} / ${list.length}</small></div>
      ${list.map(r=>`<div class="fr-line">${check(r,edit)}<button type="button" data-fr-detail="${r.k}">${itemIcon(r.g,r.i)}<span>${esc(r.g?.name||r.sl.name||slots[r.i])}</span>${icon("right",15)}</button></div>`).join("")}
      ${s?`<p>${esc(s.steps.at(-1))}</p>`:""}</section>`;
  }).join("")}</div>`;
}

export function heading() {
  return `<div class="fr-banner"><div><div class="fr-over">FUTURES REWRITTEN <span>ULTIMATE</span></div>
    <h1>BiS 裝備一覽</h1><div class="fr-meta">絕 光暗未來殲滅戰 <span>同步裝等 <b>735</b></span><span>Patch 7.31</span></div></div></div>`;
}

export function createTracker(api) {
  let missing=false,filter="",modal,exampleJob="PLD";
  const close=()=>{if(modal){modal.close();modal.remove();modal=null;}};
  function current(){
    const ms=api.members(),me=ms.find(m=>m.id===api.me);
    let member=ms.find(m=>m.id===api.who());
    if(!member && api.who()!==""){
      // 包括尚未選裝的 D3 都先看到自己的進度。職業範例與真正的團員分開。
      member=me||ms.find(m=>keys.some(k=>m.rec.final?.[k]?.src));
      api.select(member?.id||"");
    }
    const m=member||{id:"",name:jobs.get(exampleJob)+"範例",job:exampleJob,rec:withPreset({},exampleJob),edit:false};
    const rows=keys.map((k,i)=>{
      const sl=m.rec.final?.[k]||{};
      return {i,k,sl,done:api.done(sl),part:api.partial(sl),...resolve(sl,m.job,i)};
    }).filter(r=>r.i!==1||m.job==="PLD");
    return {...m,ms,me,rows};
  }

  function html(byRoute) {
    const {id,ms,me,job,edit,rows}=current();
    const armor=rows.filter(r=>r.i<12),got=num(armor,r=>r.done);
    const choices=[...new Set(rows.map(r=>r.g?.route||"manual"))];
    if(!choices.includes(filter))filter="";
    const shown=rows.filter(r=>(!missing||!r.done)&&(!filter||filter===(r.g?.route||"manual")));
    const tally={};
    rows.forEach(r=>r.melds.filter(Boolean).forEach(s=>tally[s]=(tally[s]||0)+1));
    const link=xivLink(job,rows),preset=presets.get(job);
    const status=!id?"範例僅供檢視，從上方選擇團員即可查看個人進度。":!edit?"":
      !jobs.has(job)?"請先在固定團設定職業，或使用「手動配裝」。":
      !rows.some(r=>r.sl.src)?"還沒有配裝。可匯入 XIVTC 的絕伊甸連結，或點部位逐件挑選。":"";
    return `<section class="panel fr-panel" aria-label="絕伊甸裝備">
      <div class="fr-tools">
        <div class="fr-member">${jobs.has(job)?jobIcon(job,30):icon("users",25)}
          <select class="sel" data-fr-member aria-label="選擇團員">${ms.map(m=>opt(m.id,
            [m.slot||"替補",m.name,jobs.get(m.job)].filter(Boolean).join(" ・ ")+(m.id===api.me?"（我）":""),id===m.id)).join("")}
            <optgroup label="職業範例（唯讀）">${[...presets].map(([code,p])=>opt("preview/"+code,jobs.get(code)+"範例 ・ "+p.gcd+"s",!id&&job===code)).join("")}</optgroup></select>
        </div>
        ${me&&me.id!==id?'<button class="linkbtn" data-fr-self>我的配裝</button>':""}
        <div class="fr-progress"><span>裝備進度 <b>${got}</b> / ${armor.length}</span><progress value="${got}" max="${armor.length}" aria-label="裝備進度"></progress></div>
        <div class="fr-filters">
          <select class="sel" data-fr-filter aria-label="篩選取得途徑">${opt("","全部途徑",!filter)}${choices.map(k=>opt(k,routes[k]?.label||"手動配裝",filter===k)).join("")}</select>
          <label class="fr-toggle"><input type="checkbox" data-fr-missing${missing?" checked":""}>只看未取得</label>
          ${edit&&jobs.has(job)?`<button class="btn sm" data-fr-import>${icon("link",16)} 匯入配裝</button>`:
            !edit?`<span class="fr-read">${icon("lock",14)} 唯讀</span>`:""}
        </div>
      </div>
      ${status?`<p class="fr-hint">${esc(status)}</p>`:""}
      ${!shown.length?`<div class="fr-clear">${icon("check",22)} 此篩選下沒有裝備 <button class="linkbtn" data-fr-reset>顯示全部</button></div>`:
        byRoute?routesHTML(shown,edit):gearHTML(shown,edit)}
      <footer class="fr-foot"><div>${preset&&link===preset.link?`<b>GCD ${preset.gcd}s</b>`:""}${Object.keys(tally).length?"整套魔晶石 "+Object.entries(tally).map(([s,n])=>gem(s," ×"+n)).join(""):""}</div>
        ${link?ext(link,"在 XIVTC 開啟"):""}</footer>
    </section><p class="fr-note">${job==="PLD"?"個人進度含盾牌，全團總表依共通的 11 個部位統計。":""}食物另計。點裝備查看取得步驟${edit?"或修改配裝":""}。</p>`;
  }

  function dialog(title,content) {
    close();
    const d=document.createElement("dialog");
    d.className="fr-dialog";d.setAttribute("aria-labelledby","fr-heading");
    d.innerHTML=`<div class="fr-dialog-title"><h2 id="fr-heading">${esc(title)}</h2><button type="button" aria-label="關閉" data-fr-close>×</button></div>${content}<p class="fr-error" role="alert"></p>`;
    document.body.append(d);
    d.querySelector("[data-fr-close]").onclick=close;
    d.addEventListener("close",()=>{d.remove();if(modal===d)modal=null;});
    d.addEventListener("click",e=>{if(e.target===d && (e.clientX<d.getBoundingClientRect().left||e.clientX>d.getBoundingClientRect().right||e.clientY<d.getBoundingClientRect().top||e.clientY>d.getBoundingClientRect().bottom))close();});
    modal=d;d.showModal();
    return d;
  }

  // 彈窗開啟期間即時訂閱仍會更新。儲存前檢查成員、權限、職業與所改的部位。
  async function save(d,m,patch,msg) {
    const now=current();
    if(!api.active()||!m.id||!now.edit||now.id!==m.id||now.job!==m.job)throw Error("團員或權限已變更，請重新開啟。");
    const changed=Object.keys(patch).some(path=>{
      const k=path.split(".")[1];
      return JSON.stringify(m.rec.final?.[k])!==JSON.stringify(now.rec.final?.[k]);
    });
    if(changed)throw Error("這個部位剛有更新，請重新檢查配裝。");
    await api.save(m.id,patch,msg);
    if(d&&modal===d)close();
  }
  function action(d,selector,handler) {
    const btn=d.querySelector(selector);
    if(!btn)return;
    btn.onclick=async()=>{
      if(d.hasAttribute("aria-busy"))return;
      d.setAttribute("aria-busy","true");btn.disabled=true;
      const err=d.querySelector(".fr-error");err.textContent="";
      try{await handler(btn);}catch(e){err.textContent=e.code?"儲存失敗，請檢查權限與連線。":e.message;}
      finally{btn.disabled=false;d.removeAttribute("aria-busy");}
    };
  }

  function importDialog(m) {
    const d=dialog("匯入 XIVTC 配裝",`<p>${esc(m.name)} ・ ${esc(jobs.get(m.job))} ・ 絕伊甸</p>
      <label>分享網址<textarea class="sel" rows="4" maxlength="4096" placeholder="https://bis.xivtc.com/?job=…" aria-label="XIVTC 分享網址"></textarea></label>
      <p class="muted small">先預覽再套用。只更新網址裡有裝備的部位，同一件裝備保留進度，換裝後重新計算。</p>
      <div class="fr-preview"></div><div class="fr-actions">${presets.has(m.job)?`<button class="btn sm" data-fr-preset>填入${esc(jobs.get(m.job))}範例</button>`:""}
      <button class="btn primary" data-fr-apply>預覽配裝</button></div>`);
    const text=d.querySelector("textarea"),preview=d.querySelector(".fr-preview"),btn=d.querySelector("[data-fr-apply]");
    let patch=null;
    text.oninput=()=>{patch=null;preview.textContent="";btn.textContent="預覽配裝";};
    const fill=d.querySelector("[data-fr-preset]");
    if(fill)fill.onclick=()=>{text.value=presets.get(m.job).link;text.oninput();};
    action(d,"[data-fr-apply]",async()=>{
      if(patch)return save(d,m,patch,"已匯入 "+Object.keys(patch).length+" 件配裝");
      const set=parseLink(text.value,m.job),next={};
      const rings=[10,11].map(i=>set[i]?.item||m.rows.find(r=>r.i===i)?.g);
      if(rings[0]&&rings[0]===rings[1])throw Error("兩枚戒指要選不同裝備。");
      preview.innerHTML=m.rows.map(r=>{
        const p=set[r.i];if(!p)return "";
        next["final."+r.k]=slotValue(p.item,p.melds,r.g===p.item?r.sl.st:"none");
        return `<div>${slots[r.i]}　${esc(p.item.name)}${r.g!==p.item&&r.done?"（重設進度）":""}</div>`;
      }).join("");
      patch=next;btn.textContent="套用 "+Object.keys(next).length+" 件";
    });
  }

  function detail(m,r) {
    const {g,i,sl,k}=r,s=g&&routes[g.route],canChoose=m.edit&&jobs.has(m.job);
    const choices=canChoose?gear.filter(x=>fits(x,m.job,i)):[];
    const d=dialog(g?.name||sl.name||slots[i],`<div class="fr-detail">${itemIcon(g,i)}<b>${slots[i]}${g?" ・ i"+g.ilvl:""}</b>
      ${g?`<button class="linkbtn" data-fr-copy>複製名稱</button>`:""}</div>
      ${g?`<div class="fr-stats">${Object.entries(g.stats).map(([n,v])=>`<span>${esc(n)} <b>${esc(v)}</b></span>`).join("")}</div>
        ${g.ilvl>735&&i!==12?'<p class="small muted">上方為原始能力。同步至 i735 後，魔晶石無效。</p>':""}
        ${r.melds.filter(Boolean).map(x=>`<div class="fr-detail-gem">${gem(x)} ${esc(materia[x].name)}</div>`).join("")}
        <h3>${esc(s.title)}</h3>${g.coffer?`<p>${esc(g.coffer)}</p>`:""}
        ${g.cost?`<p>天道神典石 ×${g.cost} ＋ ${esc(g.upgrade)} ×1</p>`:""}
        <ol>${s.steps.map(x=>`<li>${esc(x)}</li>`).join("")}</ol>
        ${g.route==="food"?ext(s.link+g.id,"查看料理資料"):s.link?ext(s.link,"版本更新說明"):""}`:
        `<p>${sl.src?"取得途徑 ・ "+esc(legacy[sl.src]):"尚未指定裝備。"}${m.edit?"也可以在「手動配裝」編輯。":""}</p>`}
      ${m.edit&&sl.src==="tome"&&sl.aug?`<button class="btn sm fr-augment" data-fr-part>${r.part?"取消待強化":"標記為已取得原裝，待強化"}</button>`:""}
      ${choices.length?`<details class="fr-change"${g?"":" open"}><summary>${g?"更換裝備與魔晶石":"選擇裝備"}</summary>
        <select class="sel" aria-label="選擇裝備" data-fr-item>${g?"":opt("","選擇裝備…",true)}${choices.map(x=>opt(x.id,`i${x.ilvl} ・ ${x.name}`,g===x)).join("")}</select>
        <div class="fr-sockets"></div><p class="small muted">更換裝備會重設這個部位的取得狀態。</p><button class="btn primary" data-fr-save>儲存配裝</button></details>`:""}`);
    action(d,"[data-fr-copy]",async btn=>{await navigator.clipboard.writeText(g.name);btn.textContent="已複製";});
    action(d,"[data-fr-part]",()=>save(d,m,{["final."+k]:{...sl,st:r.part?"none":"got"}},"已更新強化進度"));
    if(!choices.length)return;
    const picker=d.querySelector("[data-fr-item]");
    const item=()=>choices.find(x=>x.id===Number(picker.value));
    picker.onchange=()=>{
      const x=item();
      d.querySelector(".fr-sockets").innerHTML=Array.from({length:x?.sockets||0},(_,n)=>`<select class="sel" aria-label="魔晶石 ${n+1}">${opt("","不鑲嵌",true)}
        ${Object.entries(materia).map(([code,v])=>opt(code,v.stat+" +"+v.value,x===g&&r.melds[n]===code)).join("")}</select>`).join("");
    };
    picker.onchange();
    action(d,"[data-fr-save]",()=>{
      const x=item();
      if(!x)throw Error("請先選擇裝備。");
      if(x.slot===10&&current().rows.some(a=>a.k!==k&&a.g===x))throw Error("兩枚戒指要選不同裝備。");
      const stones=[...d.querySelectorAll(".fr-sockets select")].map(el=>el.value);
      return save(d,m,{["final."+k]:slotValue(x,stones,x===g?sl.st:"none")},"已更新"+slots[i]);
    });
  }

  function click(t){
    if(!t.closest(".fr-panel")||t.closest("label,select,a,input"))return false;
    const m=current(),el=t.closest("[data-fr-detail],[data-fr-row]");
    if(el){
      const r=m.rows.find(x=>x.k===(el.dataset.frDetail||el.dataset.frRow));
      if(r)detail(m,r);
    }else if(t.closest("[data-fr-import]")&&m.edit)importDialog(m);
    else if(t.closest("[data-fr-self]")&&m.me){api.select(api.me);reset();}
    else if(t.closest("[data-fr-reset]"))reset();
    else return false;
    return true;
  }
  function reset(){missing=false;filter="";api.render();}
  async function change(t){
    if(!t.closest(".fr-panel"))return false;
    if(t.hasAttribute("data-fr-member")){
      if(t.value.startsWith("preview/")&&presets.has(t.value.slice(8))){
        exampleJob=t.value.slice(8);api.select("");
      }else api.select(t.value);
      reset();
    }
    else if(t.hasAttribute("data-fr-filter")){filter=t.value;api.render();}
    else if(t.hasAttribute("data-fr-missing")){missing=t.checked;api.render();}
    else if(t.dataset.frGot){
      const m=current(),r=m.rows.find(x=>x.k===t.dataset.frGot);
      if(!m.edit||!r?.sl.src){api.render();return true;}
      t.disabled=true;
      const sl=r.sl,st=t.checked?(sl.aug&&sl.src==="tome"?"aug":"got"):"none";
      try{await save(null,m,{["final."+r.k]:{...sl,st}},slots[r.i]+(t.checked?"已取得":"已取消取得"));}
      catch(e){api.render();throw e;}
    }else return false;
    return true;
  }
  return {html,click,change,close,reset};
}
