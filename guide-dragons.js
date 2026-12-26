// 絕巴哈 P2。原文使用既有的標題、條列與表格，閱讀時才加上圖解。
// 總覽和各輪的處理順序沿用文章。詳細判定時間只用來繪製附圖。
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

function wings() {
  return `<div class="dg-wings">
    <div><i></i><b>大白圈</b><span>全員離開</span></div>
    <span>爆炸<br>→</span>
    <div>${sign(3)}<b>小白圈</b><span>死宣者踩</span></div>
  </div>`;
}

function doom() {
  return `<div class="dg-doom"><b>初始秒數與踩圈位置</b>
    <table><thead><tr><th>死宣</th><th>台詞一</th><th>二、三<br>鋼鐵</th><th>二、三<br>月環</th></tr></thead>
    <tbody>${[6,10,16].map((t,i)=>`<tr><th>${sign(4)} ${t} 秒</th>
      <td>${["3 號","4 號","—"][i]}</td><td>${["3 號","A 點","4 號"][i]}</td><td>${["4 號","A 點","2 號"][i]}</td></tr>`).join("")}</tbody></table>
    <small>台詞一在 4 號吃一火，等第二個大白圈出現再分開。</small></div>`;
}

const diagrams = new Map([
  ["火角與冰爪", elements], ["四次火球", fire],
  ["光牙與暗尾", wings], ["死宣順序", doom]
]);

function summary(grid) {
  const [header,...rows] = grid.querySelectorAll("tr");
  if(!header || Array.from(header.cells,c=>c.textContent).join("|")!=="小龍|技能|辨識與效果|怎麼做" ||
    rows.length!==5 || rows.some((r,i)=>r.cells.length!==4 || r.cells[0].textContent!==dragons[i])) return;
  grid.classList.add("dg-table","dg-summary");
  rows.forEach((row,i)=>{
    row.dataset.dragon = i;
    row.cells[0].insertAdjacentHTML("afterbegin",sign(i));
    for(let n=2;n<4;n++) row.cells[n].dataset.label = header.cells[n].textContent;
  });
}

// 從天崩地裂起算。12/23 多場的代表時間，繪圖保留實際間距，讀值取最近半秒。
// 光牙每組依序為地面定位、爆炸、小白圈物件出現。用三個時間，避免將爆炸當成解咒。
const wingsAt = (...sets) => sets.flatMap(([lock,hit,pool],i) => [
  [lock,hit,"第"+(i+1)+"圈定位至爆炸"], [pool,null,"小圈"]
]);
const rounds = [
  {start:20, end:62, events:[
    [[36.8,41.9,"一火"],[52,57.1,"二火"]], [[32.9,39],[48.2,54.3]], [[29.9,36],[55,61.1]],
    wingsAt([39.9,42.9,43.9],[44,47,48]), [[40.9,null,"點兩人"]],
    [[22.9,null,"加護命中"],[36.1,null,"月環"],[39.2,null,"分攤或鋼鐵"],[50.3,53.5,"五連擊"]]
  ]},
  {start:61, end:92, events:[
    [[78.2,83.3,"三火"]], [[74.5,80.6]], [[74.2,80.3]],
    wingsAt([68.2,71.2,72.2],[72.4,75.4,76.4],[76.5,79.5,80.5]), [[70.1,null,"點三人"]],
    [[64.4,null,"分攤"],[67.5,null,"月環或鋼鐵"],[86.6,89.8,"五連擊"]]
  ]},
  {start:92, end:126, events:[
    [[99.3,104.4,"四火"]], [[95.8,101.9],[110.1,117.9]], [[101.3,107.4]],
    wingsAt([104.7,107.7,108.7],[108.9,111.9,112.9],[113.1,116.1,117.1]), [[106.3,null,"點三人"]],
    [[97.8,null,"凶鳥衝"],[101,null,"月環或鋼鐵"],[122,126,"凶鳥尖喙讀條"]]
  ]}
];
const clock = seconds => {
  const sec = Math.round(seconds * 2) / 2;
  const whole = Math.floor(sec);
  const mmss = [Math.floor(whole/60),whole%60].map(n=>String(n).padStart(2,"0")).join(":");
  return Number.isInteger(sec) ? mmss : mmss+"."+Math.round((sec-whole)*10);
};

function chart(phase) {
  const {start,end,events} = rounds[phase];
  const box = document.createElement("details");
  box.className = "dg-box";
  box.innerHTML = `<summary>查看台詞${"一二三"[phase]}的出招秒數</summary>
    <small>從 P2 擊退起算，點龍名看約略秒數（取到半秒）。光牙上排從大圈定位到爆炸，下排圓點是小圈出現。</small>
    <div class="dg-time"><div class="dg-axis">${[0,1,2,3,4].map(n=>`<span>${clock(start+(end-start)*n/4)}</span>`).join("")}</div></div>`;
  const plot = box.querySelector(".dg-time");
  const names = [...dragons,"奈爾"];
  const labels = ["火線至命中","冰球連續命中","點名至爆炸","救世之翼","死宣出現","技能判定"];
  const readout = document.createElement("div");
  readout.className = "dg-readout";
  readout.setAttribute("aria-live","polite");
  const buttons = [];
  events.forEach((series,i)=>{
    const row = document.createElement("div");
    row.dataset.dragon = i;
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-pressed","false");
    button.innerHTML = (i<5?sign(i):"")+names[i];
    const rail = document.createElement("span");
    rail.className = "dg-rail";
    const times = series.map(([a,b,note])=>{
      const mark = document.createElement("i");
      mark.style.left = 100*(a-start)/(end-start)+"%";
      if(b) mark.style.width = 100*(b-a)/(end-start)+"%";
      else mark.className = "dg-point";
      mark.title = (note?note+" ":"")+clock(a)+(b?"–"+clock(b):"");
      rail.append(mark);
      return mark.title;
    });
    const desc = names[i]+" · "+labels[i]+"　"+times.join("、");
    button.setAttribute("aria-label",desc);
    button.onclick = ()=>{
      const active = button.getAttribute("aria-pressed")==="false";
      buttons.forEach(b=>b.setAttribute("aria-pressed",String(active && b===button)));
      readout.textContent = active ? desc : "";
    };
    buttons.push(button);
    row.append(button,rail);
    plot.append(row);
  });
  box.append(readout);
  return box;
}

function timeline(grid) {
  const [header,...rows] = grid.querySelectorAll("tr");
  if(!header || Array.from(header.cells,c=>c.textContent).join("|")!=="台詞|處理順序" ||
    rows.length!==3 || rows.some((r,i)=>r.cells.length!==2 || r.cells[0].textContent!=="台詞"+"一二三"[i] ||
      r.cells[1].children.length || !r.cells[1].textContent.includes("→") ||
      r.cells[1].textContent.split("→").some(s=>!s.trim()))) return;
  const views = rows.map((row,i)=>{
    const section = document.createElement("section");
    section.className = "dg-round";
    const title = document.createElement("b");
    title.textContent = row.cells[0].textContent;
    const flow = document.createElement("ol");
    for(const step of row.cells[1].textContent.split("→")) {
      const item = document.createElement("li");
      const symbol = document.createElement("span");
      symbol.setAttribute("aria-hidden","true");
      if(step.includes("火")) symbol.insertAdjacentHTML("beforeend",sign(0));
      if(step.includes("死宣")) symbol.insertAdjacentHTML("beforeend",sign(4));
      if(step.includes("放圈")) symbol.insertAdjacentHTML("beforeend",sign(3));
      if(step.includes("雙雷")) symbol.insertAdjacentHTML("beforeend",sign(2));
      if(!symbol.childElementCount) symbol.textContent = /凶鳥衝|月環|鋼鐵|分攤/.test(step) ? "奈爾" : String(flow.childElementCount+1);
      item.append(symbol,step.trim());
      flow.append(item);
    }
    section.append(title,flow,chart(i));
    return section;
  });
  grid.classList.add("dg-route");
  grid.replaceChildren(...views);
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
      if(topic==="五龍出招時間軸") timeline(grid);
      else summary(grid);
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
