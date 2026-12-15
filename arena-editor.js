// 只有調整站位時才掛載。播放器保留共用的畫布、時鐘及座標運算。
import {encodeArena,slotOf,arrowOwners} from "./arena-data.js?v=2";
import {esc,name,cue,choose,button,distinct,testable} from "./arena-branches.js?v=2";

const editorCSS=`.xpv-edit{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:18px;align-items:start}
.xpv-edit .xpv-stage svg{touch-action:none}
.xpv-edit .tok,.xpv-edit .xm{cursor:grab}.xpv-edit .tok:focus-visible{outline:none}.xpv-edit .tok:focus-visible .ring{display:inline!important;stroke:#7cc4ff}
.xpv-edit .dragging{cursor:grabbing}
.xpv-side{display:grid;gap:12px;font-size:14px}
.xpv-side .row{display:flex;gap:6px;flex-wrap:wrap}
.xpv-side button{min-height:38px;padding:0 12px;border:1px solid var(--line,#ddd);background:var(--surface,#fff);border-radius:10px;font:inherit;font-weight:700;cursor:pointer;color:var(--ink,#222)}
.xpv-side button.pri{background:var(--accent,#b44);border-color:var(--accent,#b44);color:#fff}
.xpv-side button:disabled{opacity:.45;cursor:default}
.xpv-side label{display:grid;gap:4px;font-weight:700;font-size:13px;color:var(--muted,#666)}
.xpv-side input{min-height:38px;border:1px solid var(--line,#ddd);border-radius:10px;padding:0 10px;font:inherit;background:var(--surface,#fff);color:var(--ink,#222)}
.xpv-side .hint{margin:0;color:var(--muted,#666);font-size:13px;line-height:1.6}
.xpv .att{cursor:pointer}.xpv .att text{font:700 15px system-ui,sans-serif;fill:#1d1d1d}
`;
let styled=false;
function swap(sc,a,b){
 const change=k=>k===a?b:k===b?a:k;
 for(const s of sc.steps){
   for(const player of s.objects){
     if(player.type!=="party")continue;
     const slot=slotOf(player.name);
     if(slot===a||slot===b)player.name=change(slot)
   }
   for(const o of s.layers){
     if(o.a)o.a=change(o.a);
     if(o.b)o.b=change(o.b)
   }
   for(const status of s.status)status.role=change(status.role);
   for(const dict of [s.start,s.paths,s.motion]){
     if(!dict)continue;
     const left=dict[a],right=dict[b];
     delete dict[a];delete dict[b];
     if(right)dict[a]=right;
     if(left)dict[b]=left
   }
 }
}
function branchEditor(el,st,{select,snap}){
 const panel=el.querySelector(".arena-branch-editor"),{book,branch:i,sc}=st;
 const roles=[...new Set(sc.steps.flatMap(s=>s.objects.filter(o=>o.type==="party").map(o=>slotOf(o.name)).filter(Boolean)))];
 const roleOpts=roles.map(x=>`<option>${x}</option>`).join("");
 panel.innerHTML=`<div class="arena-branch-switch"><select data-case-select aria-label="編輯分支">${book.map((s,j)=>`<option value="${j}" ${i===j?"selected":""}>${j+1} · ${esc(name(s,j))}</option>`).join("")}</select>
   ${button("clone","＋ 複製分支",book.length>=32?"disabled":"")}</div>
   <details ${st.caseOpen?"open":""}><summary>情境與出題 <small>${book.length} 個分支</small></summary>
    <label>分支名稱（作答選項）<input data-case-field="label" maxlength="32" value="${esc(sc.scenario?.label)}" placeholder="例如 分攤後靠近"></label>
    <label>出題線索<input data-case-field="cue" maxlength="140" value="${esc(cue(sc))}" placeholder="例如 台詞或點名條件"></label>
    <small data-ready></small>
    ${roles.length>1?`<div class="arena-branch-swap"><select data-left aria-label="交換隊員一">${roleOpts}</select><span>⇄</span><select data-right aria-label="交換隊員二">${roleOpts}</select>${button("swap","互換走位")}</div>
    <small>只交換這個分支內所有步驟的站位、動線、目標和狀態。請另行核對文字、頭標內容與攻略註記。</small>`:""}
    <div class="arena-branch-actions">${button("test","試抽一題")}${book.length>1?button("delete","刪除分支"):""}</div><div data-demo></div>
   </details>`;
 const one=s=>panel.querySelector(s);
 const details=one("details");
 details.ontoggle=()=>{if(details.isConnected)st.caseOpen=details.open};
 const ready=()=>{
   const count=testable(book).length;
   one("[data-ready]").textContent=count?`可抽 ${count} 個情境，沒有線索的分支只供手動選讀。`:!distinct(book)?"同一線索有不同答案，請修改線索。":"至少兩個分支填入不同線索與答案，即可隨機出題。";
   one('[data-case="test"]').disabled=!count
 };
 ready();
 if(one("[data-right]"))one("[data-right]").selectedIndex=1;
 one("[data-case-select]").onchange=e=>{if(!st.saving)select(+e.target.value,st.i)};
 panel.oninput=e=>{
   const field=e.target.dataset.caseField;if(!field||st.saving)return;
   if(!e.target.dataset.before){snap();e.target.dataset.before="1"}
   sc.scenario??={};sc.scenario[field]=e.target.value;
   one("[data-case-select]").options[i].textContent=(i+1)+" · "+name(sc,i);
   el.querySelector('[data-xe="undo"]').disabled=false;
   ready();one("[data-demo]").replaceChildren()
 };
 panel.onclick=e=>{
   const b=e.target.closest("[data-case]");if(!b||st.saving)return;
   const k=b.dataset.case;
   if(k==="clone"&&book.length<32){
     snap(true);
     const cp=structuredClone(sc);
     let n=book.length+1;while(book.some((s,j)=>name(s,j)==="情境 "+n))n++;
     cp.scenario={label:"情境 "+n,cue:""};book.push(cp);
     st.caseOpen=true;select(book.length-1,st.i);
     const input=el.querySelector("[data-case-field=label]");input.focus({preventScroll:true});input.select()
   }else if(k==="delete"&&book.length>1){
     if(!b.dataset.confirm){
       b.dataset.confirm="1";b.textContent="再按一次刪除";
       setTimeout(()=>{b.textContent="刪除分支";delete b.dataset.confirm},3000);return
     }
     snap(true);book.splice(i,1);select(Math.min(i,book.length-1),0)
   }else if(k==="swap"){
     const a=one("[data-left]").value,c=one("[data-right]").value;
     if(a===c)return;
     snap();swap(sc,a,c);st.caseOpen=true;select(i,st.i);
     el.querySelector("[data-demo]").textContent=`已互換 ${a} 和 ${c}，可按復原。`
   }else if(k==="test"){
     const j=choose(testable(book));if(j==null)return;
     one("[data-demo]").textContent=cue(book[j])+" → "+name(book[j],j)
   }
 }
}

export function createEditor(player, view, tools) {
  const {el,st,entries,opts,stop,draw,activate,mountClock,tickAt,timeline,now,resetClock}=player;
  const {NS,ME_RING,VB,viewBox,floorSVG,arenaInfo,num,isCap,captions,stepLabel,stepHTML,
         partyOf,spread,followZones,sceneLayers,attachments,near}=view;
  if(!styled){
    const node=document.createElement("style");
    node.textContent=editorCSS;
    document.head.appendChild(node);
    styled=true
  }
  for(const scene of st.book){
    const owned=arrowOwners(scene);
    for(const step of scene.steps)step.objects=step.objects.filter(o=>!owned.has(o))
  }
  function maxId(sc) { let m = num(sc.nextId, 1); sc.steps.forEach(s => (s.objects || []).forEach(o => { if (o && num(o.id) >= m) m = num(o.id) + 1; })); return m; }
  function setCaption(sc, step, which, text) {
    const { w, h, circle, R } = arenaInfo(sc), caps = (step.objects || []).filter(o => o && isCap(o, sc)).sort((a, b) => num(b.y) - num(a.y));
    const o = caps[which], t = String(text || "").slice(0, 60);
    if (!t.trim()) { if (o) step.objects = step.objects.filter(x => x !== o); return; }
    if (o) { o.text = t; return; }
    const y = (which === 0 ? 1 : -1) * (circle ? R : h / 2) * .94;
    step.objects.push({ type: "text", id: maxId(sc), text: t, x: 0, y: Math.round(y), rotation: 0, style: "outline", stroke: "#000000", fontSize: which === 0 ? 22 : 17, align: "center", color: which === 0 ? "#ffffff" : "#ffe9a8", opacity: 100 });
    sc.nextId = maxId(sc);
  }
  let studio=null;
  function buildEdit() {
    const scroll=el.querySelector(".xpv-side")?.scrollTop||0;
    studio=null;
    st.adjusting=false;
    VB.delete(st.sc);
    const sc = st.sc, vb = viewBox(sc), n = sc.steps.length, caps = captions(sc, sc.steps[st.i]);
    let h = '<div class="xpv-edit"><div class="arena-editor-workspace"><div class="arena-editor-toolbar"><b>STEP　' + String(st.i+1).padStart(2,"0")+' / '+String(n).padStart(2,"0")+'</b><span class="arena-editor-hint"></span><button type="button" data-route-mode aria-pressed="false"><svg width="17" height="17" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.7" fill="none"><path d="M5 15h9a3 3 0 0 0 0-6H6a3 3 0 0 1 0-6h7"/><circle cx="3" cy="15" r="2"/><circle cx="15" cy="3" r="2"/></svg><span>畫動線</span></button><button type="button" data-guides aria-pressed="'+(st.guides!==false)+'">操作點</button></div><div class="xpv-stage"><svg xmlns="' + NS + '" viewBox="' + vb.map(v => v.toFixed(1)).join(" ") + '" tabindex="0" role="application" aria-label="站位圖編輯：拖曳隊員或場地標記"><g class="flr">' + floorSVG(sc) + '</g><g class="lay"></g><g class="trls"></g><g class="arena-layer-controls"></g><g class="arena-route-lines"></g><g class="pty"></g><g class="atts"></g><g class="arena-layer-handles"></g><g class="arena-route-handles"></g></svg></div>';
    h+=timeline(true)+'<div class="arena-timeline"></div>';
    if(n>1)h += '<div class="xpv-nav"><div class="xpv-steps">' + sc.steps.map((s, k) => '<button type="button" data-xi="' + k + '" aria-label="' + esc("第 " + (k + 1) + " 步" + (/^\d/.test(stepLabel(sc, k)) ? "（" + stepLabel(sc, k) + "）" : "")) + '">' + stepHTML(sc, k) + '</button>').join("") + '</div></div>';
    h += '</div><div class="xpv-side"><p class="hint"><b>' + esc(entries[st.v].label || "站位圖") + '・第 ' + (st.i + 1) + ' 步</b><br>拖曳角色調整終點，按住 Shift 取消對齊。旋轉時按住 Shift 可對齊 15°。</p>';
    h += '<label>這一步的標題<input data-xcap="0" maxlength="60" value="' + esc(caps[0] || "") + '" placeholder="例：0:17 第 2 下"></label>';
    h += '<label>補充說明<input data-xcap="1" maxlength="60" value="' + esc(caps[1] || "") + '"></label>';
    h += '<div class="row"><button type="button" data-xe="undo"' + (st.undo.length ? "" : " disabled") + '>復原</button><button type="button" data-xe="add">複製成新的一步</button><button type="button" data-xe="del"' + (n > 1 ? "" : " disabled") + '>' + (st.armDel ? "再按一次刪除" : "刪除這一步") + '</button></div>';
    h+='<section class="arena-branch-editor"></section><section class="arena-route-panel"></section><section class="a-tools"></section>';
    h += '<div class="row"><button type="button" data-xe="cancel">取消</button><button type="button" class="pri" data-xe="save"' + (st.saving ? " disabled" : "") + '>' + (st.saving ? "儲存中…" : "儲存") + '</button></div></div></div>';
    el.innerHTML = h; el.classList.remove("nomk"); st.tok = new Map(); st.pos = new Map(); st.me = "";
    resetClock();
    const step=sc.steps[st.i],svg=el.querySelector(".xpv-stage svg");
    const redraw=(time=now())=>{
      // 拖曳過程固定視窗比例與滑鼠座標，只刷新時間軸和 Canvas。
      if(st.adjusting){
        const xy=spread(partyOf(step),st.i?partyOf(sc.steps[st.i-1]):null);
        mountClock(svg,step,xy,true,followZones(sc,st.i),time);
      }else draw(true,time);
    };
    draw(true);
    const original=()=>{
      const sources=[];
      sceneLayers(step,followZones(sc,st.i),sources);
      return sources;
    };
    const ends=k=>{
      const prev=st.i?partyOf(sc.steps[st.i-1]):new Map();
      const to=spread(partyOf(step),prev).get(k);
      const from=spread(prev,st.i>1?partyOf(sc.steps[st.i-2]):null).get(k);
      return {to,from:from||to,linked:!!from};
    };
    studio=tools.createEditorTools(el,st,[...partyOf(step).keys()].filter(k=>!k.startsWith("#")),{snap,redraw,original,ends,moveParty,constrain,pause:stop,seek:tickAt,point:svgPt,now},tools);
    studio.render();
    branchEditor(el,st,{select(index,i){activate(index,i);el.querySelector(".xpv-side").scrollTop=0},snap});
    el.querySelector(".xpv-side").scrollTop=scroll;
    const current=el.querySelector("[data-xi][aria-current]");
    if(current)current.parentNode.scrollLeft=current.offsetLeft-current.parentNode.offsetLeft-current.parentNode.clientWidth/2;
  }
  /* ----- 編輯 ----- */
  st.undo = []; st.detached = new Set();
  const snap = (all=false) => { st.undo.push({all:all===true,branch:st.branch,scene:JSON.stringify(all===true?st.book:st.sc),i:st.i,who:st.who,layer:st.layer}); if (st.undo.length > 40) st.undo.shift(); };
  function drawAtts(svg, step) {
    const g = svg.querySelector(".atts"); let h = "";
    attachments(step).forEach(({ o, who }) => {
      const off = st.detached.has(o.id), t = off ? "不跟" : "跟著 " + who.join("＋"), w = t.length * 15 + 16, x = num(o.x), y = -num(o.y) - num(o.radius) - 14;
      h += `<g class="att" data-att="${esc(o.id)}" role="button" tabindex="0" aria-label="${esc(t)}，點一下切換"><rect x="${x - w / 2}" y="${y - 12}" width="${w}" height="24" rx="12" fill="${off ? "#bdbdbd" : ME_RING}" stroke="#0d1220" stroke-width="1.5"/><text x="${x}" y="${y + 5.2}" text-anchor="middle">${esc(t)}</text></g>`;
    });
    g.innerHTML = h;
  }
  function svgPt(svg, e) { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(svg.getScreenCTM().inverse()); return [q.x, q.y]; }
  function snapPos(k, x, y, free) {
    if (free) return [x, y];
    const cand = [], step = st.sc.steps[st.i];
    partyOf(step).forEach((o, j) => { if (j !== k) cand.push([num(o.x), -num(o.y)]); });
    [st.i - 1, st.i + 1].forEach(i => { const s = st.sc.steps[i]; if (s) { const o = partyOf(s).get(k); if (o) cand.push([num(o.x), -num(o.y)]); } });
    let best = null, bd = 18; cand.forEach(c => { const d = Math.hypot(c[0] - x, c[1] - y); if (d < bd) { bd = d; best = c; } });
    return best ? best.slice() : [Math.round(x), Math.round(y)];
  }
  function constrain(nx,ny){
    const {R,w,h,circle}=arenaInfo(st.sc);
    if(circle){const d=Math.hypot(nx,ny);if(d>R){nx*=R/d;ny*=R/d}}
    else{nx=Math.min(w/2,Math.max(-w/2,nx));ny=Math.min(h/2,Math.max(-h/2,ny))}
    return [nx,ny];
  }
  function moveParty(k, nx, ny) {
    const step = st.sc.steps[st.i], o = partyOf(step).get(k); if (!o) return;
    [nx,ny]=constrain(nx,ny);
    const old = { x: num(o.x), y: num(o.y) }, att = attachments(step).filter(a => a.who.includes(k) && !st.detached.has(a.o.id));
    o.x = Math.round(nx * 10) / 10; o.y = Math.round(-ny * 10) / 10;
    /* 原地還有其他人（共用的分攤圈）就不跟；最後一個人離開時才跟著走 */
    const stay = [...partyOf(step).entries()].some(([j, p]) => j !== k && near(p, old, 10));
    if (!stay) att.forEach(({ o: a }) => { a.x = o.x + (num(a.x) - old.x); a.y = o.y + (num(a.y) - old.y); });
  }
  function moveMarker(oid, nx, ny) {
    const step = st.sc.steps[st.i], m = (step.objects || []).find(o => o && String(o.id) === String(oid)); if (!m) return;
    const old = { x: num(m.x), y: num(m.y) }, X = Math.round(nx), Y = Math.round(-ny);
    st.sc.steps.forEach(s => (s.objects || []).forEach(o => { if (o && o.type === "marker" && o.name === m.name && near(o, old, 2)) { o.x = X; o.y = Y; } }));
  }
  let drag = null;
  function onDown(e) {
    if (!opts.edit || st.routeMode || st.saving || e.button !== 0 || !e.isPrimary) return;
    const svg = el.querySelector(".xpv-stage svg"), at = e.target.closest(".att");
    if (at) { const id = isNaN(+at.dataset.att) ? at.dataset.att : +at.dataset.att; if (st.detached.has(id)) st.detached.delete(id); else st.detached.add(id); draw(true); e.preventDefault(); return; }
    const t = e.target.closest(".tok[data-k],.xm[data-oid]"); if (!t || !svg.contains(t)) return;stop();tickAt(1);
    const [px, py] = svgPt(svg, e), tr = (t.getAttribute("transform") || "").match(/translate\(([-\d.]+)[ ,]+([-\d.]+)/), cx = tr ? +tr[1] : 0, cy = tr ? +tr[2] : 0;
    drag = { t, svg, dx: px - cx, dy: py - cy, x0: cx, y0: cy, moved: false, id: e.pointerId };
    t.setPointerCapture && t.setPointerCapture(e.pointerId); t.classList.add("dragging"); if (t.focus) t.focus({ preventScroll: true }); e.preventDefault();
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const [px, py] = svgPt(drag.svg, e); let x = px - drag.dx, y = py - drag.dy;
    if (Math.hypot(x - drag.x0, y - drag.y0) > 2) drag.moved = true;
    if (drag.t.dataset.k) [x, y] = constrain(...snapPos(drag.t.dataset.k, x, y, e.shiftKey));
    drag.x = x; drag.y = y; drag.t.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; d.t.classList.remove("dragging");
    if (!d.moved) {
      const select=el.querySelector('[data-prop="who"]');
      if(select&&slotOf(d.t.dataset.k)){select.value=d.t.dataset.k;select.dispatchEvent(new Event("change",{bubbles:true}))}
      draw(true); return;
    }
    snap();
    if (d.t.dataset.k) {if(slotOf(d.t.dataset.k))st.who=d.t.dataset.k; moveParty(d.t.dataset.k, d.x, d.y);} else moveMarker(d.t.dataset.oid, d.x, d.y);
    const k = d.t.dataset.k; buildEdit(); if (k) { const g = el.querySelector('.tok[data-k="' + k + '"]'); if (g) g.focus({ preventScroll: true }); }
  }
  function editKey(e) {
    const g = e.target.closest && e.target.closest(".tok[data-k]");
    if (g && /^Arrow/.test(e.key)) {
      const o = partyOf(st.sc.steps[st.i]).get(g.dataset.k); if (!o) return;
      const d = e.shiftKey ? 1 : 5, dx = e.key === "ArrowLeft" ? -d : e.key === "ArrowRight" ? d : 0, dy = e.key === "ArrowUp" ? -d : e.key === "ArrowDown" ? d : 0;
      snap(); moveParty(g.dataset.k, num(o.x) + dx, -num(o.y) + dy); const k = g.dataset.k; buildEdit(); const n = el.querySelector('.tok[data-k="' + k + '"]'); if (n) n.focus();
      e.preventDefault(); return true;
    }
    if (e.target.closest && e.target.closest(".att") && (e.key === "Enter" || e.key === " ")) { const at = e.target.closest(".att"), id = isNaN(+at.dataset.att) ? at.dataset.att : +at.dataset.att; if (st.detached.has(id)) st.detached.delete(id); else st.detached.add(id); draw(true); e.preventDefault(); return true; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { editAct("undo"); e.preventDefault(); return true; }
    return false;
  }
  async function editAct(a) {
    const sc = st.sc;
    if (a === "undo") { if (!st.undo.length) return; const prior=st.undo.pop();if(prior.all)st.book=JSON.parse(prior.scene);else st.book[prior.branch]=JSON.parse(prior.scene);
      st.who=prior.who;st.layer=prior.layer;activate(prior.branch,prior.i); }
    else if (a === "add") { snap(); const cp = JSON.parse(JSON.stringify(sc.steps[st.i])); cp.status=[];delete cp.start;delete cp.paths;delete cp.motion; let id = maxId(sc); cp.objects = cp.objects.filter(o => o && !(o.type === "arrow" && st.ownedIds.has(o.id))); cp.objects.forEach(o => { o.id = id++; }); sc.nextId = id; sc.steps.splice(st.i + 1, 0, cp); st.i++; buildEdit(); }
    else if (a === "del") { if (sc.steps.length < 2) return; if (!st.armDel) { st.armDel = true; buildEdit(); setTimeout(() => { if (st.armDel) { st.armDel = false; if (el.isConnected && opts.edit) buildEdit(); } }, 3000); return; } st.armDel = false; snap(); sc.steps.splice(st.i, 1); st.i = Math.max(0, st.i - 1); buildEdit(); }
    else if (a === "cancel") { opts.onClose && opts.onClose(); }
    else if (a === "save") {
      st.saving = true; buildEdit();
      try { const [main,...branches]=st.book;
        const url=await encodeArena({...main,branches});
        await opts.onSave(url,st.v,st.branch,st.i);
      }
      catch (err) { console.warn("儲存站位", err); st.saving = false; buildEdit(); opts.onError && opts.onError(err); }
    }
  }
  function onInput(e) {
    const t = e.target; if (!opts.edit || t.dataset.xcap == null) return;
    if (!t.dataset.snapped) { snap(); t.dataset.snapped = "1"; }
    setCaption(st.sc, st.sc.steps[st.i], +t.dataset.xcap, t.value);
    const b = el.querySelectorAll("[data-xi]")[st.i]; if (b) b.innerHTML = stepHTML(st.sc, st.i);
    const u = el.querySelector('[data-xe="undo"]'); if (u) u.disabled = !st.undo.length;
  }

  const listeners={pointerdown:onDown,pointermove:onMove,pointerup:onUp,pointercancel:onUp,input:onInput};
  for(const [type,fn] of Object.entries(listeners))el.addEventListener(type,fn);
  return {
    build:buildEdit, drawAtts, editKey, editAct,
    sync(time,running){studio?.sync(time,running)},
    destroy(){for(const [type,fn] of Object.entries(listeners))el.removeEventListener(type,fn)}
  };
}
