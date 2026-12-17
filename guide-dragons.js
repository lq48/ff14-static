// 絕巴哈 P2。原文使用既有的標題、條列與表格，閱讀時才加上圖解。
// 表格內容由作者維護。時間用 mm:ss 或 mm:ss–mm:ss，事件以頓號分隔。
import { icons } from "./nael-compat.js?v=2";

const dragons = ["火角", "冰爪", "雷翼", "光牙", "暗尾"];
const status = ["火", "冰", "雷", "", "死宣"];
const alt = ["火屬性受傷加重", "冰屬性受傷加重", "雷點名", "救世之翼", "死亡宣告"];
function sign(i) {
  if (i === 3) return '<span class="dg-pool" aria-hidden="true"></span>';
  return `<span class="dg-status" data-status="${icons[status[i]]}" role="img" aria-label="${alt[i]}">${status[i]}</span>`;
}

function elements() {
  const row = (a,b,c) => `<div><span>${a}</span><span>＋</span><span>${b}</span><span>→</span><span>${c}</span></div>`;
  const fire = sign(0), ice = sign(1);
  return `<div class="dg-mix">
    ${row("無狀態","火球",fire+" 火")}
    ${row("無狀態","寒冰球",ice+" 冰")}
    ${row(ice+" 冰","火球","抵銷")}
    ${row(fire+" 火","寒冰球","抵銷")}
    ${row("同屬性","再中一次","<strong>即死</strong>")}
  </div>`;
}

function fire() {
  // 金框始終標示同一人，方便追蹤二火與三火的互補關係。
  const rows = [8,1,7,8].map((n,i) => {
    const people = Array.from({length:8},(_,j) => {
      const on = n===8 || (n===1 ? j===0 : j!==0);
      return `<g transform="translate(${j*19+10} 0)" fill="${on?"currentColor":"var(--line)"}">
        ${j===0?'<rect x="-9" y="1" width="18" height="25" fill="none" stroke="var(--gold)" stroke-width="1.6" rx="4"/>':""}
        <circle cy="9" r="4"/><path d="M-6 22v-2a6 6 0 0 1 12 0v2Z"/></g>`;
    }).join("");
    return `<div><span>${"一二三四"[i]}火</span><svg aria-hidden="true" viewBox="0 0 154 28">${people}</svg><b>${n} 人</b></div>`;
  });
  return `<div class="dg-fire">${rows.join("")}<small>金框是二火連線者，灰色代表不吃火。</small></div>`;
}

function lightning() {
  return `<div class="dg-bolt">
    <b>${sign(2)} 雙雷點名</b><span>約 5 秒後爆炸</span>
    <svg viewBox="0 0 296 98" role="img" aria-label="兩名雷點名往相反方向移動，各自的雷圈都要避開中間六人">
      <g fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-dasharray="4 3">
        <circle cx="47" cy="48" r="44"/><circle cx="249" cy="48" r="44"/></g>
      <path d="M117 48H72l7-7m-7 7 7 7m100-7h45l-7-7m7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.5"/>
      <g fill="var(--accent)">${[[141,35],[155,35],[134,48],[148,48],[162,48],[148,61]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5.5"/>`).join("")}</g>
      <g fill="var(--ink)" text-anchor="middle" font-size="15" font-weight="700"><text x="44" y="53">左雷</text><text x="252" y="53">右雷</text></g>
    </svg>
    <small>各自放雷，爆炸後再回隊。</small></div>`;
}

function wings() {
  return `<div class="dg-wings">
    <div><i></i><b>大白圈</b><span>全員離開</span></div>
    <span>爆炸<br>→</span>
    <div>${sign(3)}<b>小白圈</b><span>死宣者踩</span></div>
  </div>`;
}

function doom() {
  return `<div class="dg-doom"><b>比較隊員的死宣倒數</b>
    <div>${["短","中","長"].map((s,i)=>`<div>${sign(4)}<b>${s} · ${2+4*i} 秒</b><span>第 ${i+1} 圈</span></div>`).join("")}</div>
    <small>以上為剩餘秒數示例。只有兩人時，長的踩第二圈。</small></div>`;
}

const diagrams = new Map([
  ["火角與冰爪", elements], ["四次火球", fire], ["雷翼", lightning],
  ["光牙與暗尾", wings], ["死宣順序", doom]
]);

// 每段使用同一時間刻度。文字保留精確讀值，色帶顯示重疊區間。
const spans = [[20,60],[60,92],[92,122]];
function bands(cell, phase) {
  const [start,end] = spans[phase];
  const rail = document.createElement("span");
  rail.className = "dg-rail";
  rail.setAttribute("aria-hidden","true");
  const pct = t => 100*(t-start)/(end-start)+"%";
  for (const m of cell.textContent.matchAll(/(\d{2}):([0-5]\d)(?:[–~～-](\d{2}):([0-5]\d))?/g)) {
    const from = +m[1]*60 + +m[2], to = m[3] ? +m[3]*60 + +m[4] : from;
    if (from<start || to>end || to<from) continue;
    const mark = document.createElement("i");
    mark.style.left = pct(from);
    if (from===to) mark.className = "dg-point";
    mark.style.width = (to-from)*100/(end-start)+"%";
    rail.append(mark);
  }
  if (rail.childElementCount) cell.prepend(rail);
}

function enhanceTable(grid, timeline) {
  const [header,...rows] = grid.querySelectorAll("tr");
  const labels = Array.from(header.cells,c=>c.textContent);
  const expected = timeline ? "小龍|台詞一|台詞二|台詞三" : "小龍|技能|看到什麼|怎麼做";
  if (labels.join("|")!==expected || rows.length!==(timeline?6:5) ||
    rows.some((r,i)=>r.cells.length!==4 || r.cells[0].textContent!==(dragons[i]||"奈爾"))) return;
  grid.classList.add("dg-table",timeline?"dg-time":"dg-summary");
  const buttons = [];
  function focus(index) {
    buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===index)));
    rows.forEach((r,i)=>r.classList.toggle("dg-dim",index!==5 && i!==index && i!==5));
  }
  rows.forEach((row,i)=>{
    const name = row.cells[0];
    row.dataset.dragon = i;
    if(i<5) name.insertAdjacentHTML("afterbegin",sign(i));
    if(timeline) {
      const button = document.createElement("button");
      button.type = "button";
      button.append(...name.childNodes);
      if(i===5) button.append(" · 全部");
      button.setAttribute("aria-label",i===5?"顯示全部小龍":"聚焦"+dragons[i]);
      button.onclick = ()=>focus(button.getAttribute("aria-pressed")==="true"?5:i);
      name.append(button);
      buttons.push(button);
    }
    for(let n=1;n<4;n++) {
      const cell = row.cells[n];
      cell.dataset.label = labels[n];
      if(timeline) bands(cell,n-1);
    }
  });
  if(!timeline)return;
  focus(5);
  const clock = secs => [Math.floor(secs/60),secs%60].map(n=>String(n).padStart(2,"0")).join(":");
  spans.forEach((span,i)=>{
    const axis = document.createElement("small");
    axis.textContent = span.map(clock).join("–");
    header.cells[i+1].append(axis);
  });
  const box = document.createElement("details");
  box.className = "dg-box";
  box.open = true;
  box.innerHTML = '<summary>五龍與奈爾對照表</summary><small>點龍名聚焦，再點一次顯示全部。色帶表示持續時間，圓點表示單次判定。</small>';
  grid.before(box);
  box.append(grid);
}

export function enhanceDragons(art, blocks) {
  if (!art || !blocks.some(b=>b.kb && b.text==="龍神的加護｜五龍機制")) return;
  const nodes = new Map(Array.from(art.querySelectorAll(".vb"),n=>[n.dataset.vb,n]));
  let inside = false, topic = "";
  for(const b of blocks) {
    if(b.t==="h") {
      if(!b.sub || b.kb || b.phase) inside = !b.sub && b.kb && b.text==="龍神的加護｜五龍機制";
      topic = b.sub ? b.text.split("｜")[0] : "";
      continue;
    }
    if(!inside || !topic)continue;
    const node = nodes.get(b.id);
    if(!node)continue;
    const list = node.querySelector(":scope > .bul");
    const grid = node.querySelector(":scope > .g-grid");
    if(list && diagrams.has(topic)) {
      const pair = document.createElement("div");
      pair.className = "dg-pair";
      list.before(pair);
      pair.append(list);
      pair.insertAdjacentHTML("beforeend",`<div class="dg-visual">${diagrams.get(topic)()}</div>`);
      topic = "";
    } else if(grid && ["五龍技能總覽","五龍出招時間軸"].includes(topic)) {
      enhanceTable(grid,topic==="五龍出招時間軸");
      topic = "";
    }
  }
  // 圖示與演練共用，載入失敗仍保留文字。
  const badges = art.querySelectorAll(".dg-status");
  if(badges.length) import("./nael-icons.js?v=1").then(({statusArt})=>{
    for(const badge of badges) {
      const img = new Image();
      img.alt = "";
      img.src = statusArt[badge.dataset.status];
      badge.replaceChildren(img);
    }
  }).catch(()=>{});
}
