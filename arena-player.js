import {branchEditor,branchReader} from "./arena-branches.js?v=1";
// 站位圖的網站介面。共用 V20 時鐘、角色動線及機制繪圖，保留飛地的職業圖示、地板和拖曳控制。
import {decodeArena,encodeArena,slotOf,arrowOwners} from "./arena-data.js?v=2";
import {clockFrame,statuses} from "./arena-core.js?v=1";
import {tools22} from "./arena-tools.js?v=3";
const NS = "http://www.w3.org/2000/svg";
const ROLE_OF = { MT: "t", ST: "t", H1: "h", H2: "h", H3: "h", D1: "d", D2: "d", D3: "d", D4: "d" };
const NAME_ROLE = { DPS: "d", "坦克": "t", "補師": "h", TANK: "t", HEALER: "h" };
const ROLE_COLOR = { t: "#3b6fd6", h: "#2e9150", d: "#c4422e", x: "#6b7385" };
const ME_RING = "#ffd84a";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v, d = 0) => { const n = +v; return Number.isFinite(n) ? n : d; };
/* 顏色只接受 #rgb / #rrggbb，其他一律換成預設，避免把奇怪的字串塞進 SVG */
const col = (c, d = "#ff8a3d") => /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(String(c || "")) ? c : d;
const op = o => Math.max(0, Math.min(1, num(o?.opacity, 100) / 100));
const rad = d => d * Math.PI / 180;
const dir = (b, r) => [r * Math.sin(rad(b)), -r * Math.cos(rad(b))];
const SUPPORTED = new Set(["party", "marker", "enemy", "cone", "circle", "donut", "rect", "line", "arrow", "text"]);
const MARK_COLOR = { A: "#e8485f", B: "#e3c93c", C: "#4aa3e8", D: "#c77de0", 1: "#e8485f", 2: "#e3c93c", 3: "#4aa3e8", 4: "#c77de0" };

function arenaInfo(sc) {
  const a = sc.arena || {}, w = num(a.width, 600), h = num(a.height, 600);
  return { a, w, h, circle: (a.shape || "circle") === "circle", R: Math.min(w, h) / 2 };
}
/* 文字物件落在畫面框外面的，當成這一步的說明（用網頁文字顯示，比畫在圖裡清楚）；上面的是標題、下面的是補充 */
/* 文字貼在場地邊緣或外面的（離中心超過 85%），當成這一步的說明 */
const isCap = (o, sc) => { if (o.type !== "text") return false; const { w, h, circle, R } = arenaInfo(sc), x = num(o.x), y = num(o.y);
  return circle ? Math.hypot(x, y) > R * .85 : Math.abs(x) > w * .425 || Math.abs(y) > h * .425; };
function captions(sc, step) {
  const out = [];
  (step.objects || []).forEach(o => { if (o && isCap(o, sc)) out.push({ y: num(o.y), t: String(o.text || "").trim() }); });
  out.sort((a, b) => b.y - a.y);
  return out.map(x => x.t).filter(Boolean);
}
/* 步驟按鈕：上面是第幾步，有時間的話下面小字標時間 */
const stepT = (sc, i) => ((captions(sc, sc.steps[i] || {})[0] || "").match(/^(\d{1,2}:\d{2})/) || [])[1] || "";
export function stepHTML(sc, i) {
  /* 只要有一步標了時間，每個按鈕都留時間那一行（沒時間的留空），數字才會對齊 */
  const t = stepT(sc, i), any = t || sc.steps.some((s, k) => stepT(sc, k));
  return '<b>' + (i + 1) + '</b>' + (any ? '<small>' + (t || "&nbsp;") + '</small>' : "");
}
export function stepLabel(sc, i) {
  const c = captions(sc, sc.steps[i] || {}), m = (c[0] || "").match(/^(\d{1,2}:\d{2})/);
  return m ? m[1] : "第 " + (i + 1) + " 步";
}
/* 視窗：把所有步驟裡的人、標記、王都框進來，四周留一點空間；整份圖用同一個框，換步驟時畫面不會跳 */
/* 畫面：整個場地＋外圈刻度（大家想看完整的場地，不自動放大） */
function margin21(sc){
  const {w,h}=arenaInfo(sc);let spread=40;
  for(const s of sc.steps)for(const l of s.layers||[]){
    if(["foe","tag","line"].includes(l.type)||l.hide)continue;
    const a=l.a&&partyOf(s).get(l.a), x=num(a?.x??l.x),y=num(a?.y??l.y),r=num(l.size);
    spread=Math.max(spread,Math.abs(x)+r-w/2+12,Math.abs(y)+r-h/2+12);
  }
  return Math.min(spread,Math.min(w,h)*.30);
}
const VB=new WeakMap();
function viewBox(sc) {
  if (VB.has(sc)) return VB.get(sc);
  const { w, h, circle, R } = arenaInfo(sc), m = margin21(sc), W = (circle ? R * 2 : w) + m * 2, H = (circle ? R * 2 : h) + m * 2;
  const v = [-W / 2, -H / 2, W, H]; VB.set(sc, v); return v;
}
// 副本地板來源見 arena/README.md。
const FLOOR = { fill: "#40352c", light: "#4c4034", dark: "#352b21", grid: "#6e5a48", rim: "#7a6553" };
const PRESET = {
  "/arena/e11.svg": R => {
    const k = R / 300, c = (r, w, cls) => `<circle r="${r * k}" fill="none" stroke="${FLOOR.dark}" stroke-width="${w * k}"/>`;
    let s = `<circle r="${150 * k}" fill="${FLOOR.light}"/>`;
    for (let i = 0; i < 8; i++) { const [x, y] = dir(i * 45, 223 * k); s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${150 * k}" fill="none" stroke="${FLOOR.dark}" stroke-width="${4 * k}"/>`; }
    return s + c(192, 4) + c(211, 2) + c(217, 2) + c(250, 22);
  }
};
const LOCAL_BG = /^https:\/\/lq48\.github\.io\/ff14-static\/(arena\/[\w.-]+\.(svg|png|webp))$/;
let clipN = 0;
function floorSVG(sc) {
  const { a, w, h, circle, R } = arenaInfo(sc), g = a.grid || {}, t = a.ticks || {}, bg = String(a.backgroundImage || "");
  const shape = circle ? `<circle r="${R}"/>` : `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="6"/>`;
  const cid = "xpclip" + (++clipN);
  let s = `<defs><clipPath id="${cid}">${shape}</clipPath></defs><g class="xpv-floor">` + shape.replace("/>", ` fill="${FLOOR.fill}"/>`);
  s += `<g clip-path="url(#${cid})">`;
  if (Object.hasOwn(PRESET,bg)) s += PRESET[bg](R);
  else { const m = bg.match(LOCAL_BG); if (m) s += `<image href="${esc(m[1])}" x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`; }
  const gl = (x1, y1, x2, y2) => `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${FLOOR.grid}" stroke-width="1.5"/>`;
  if (g.type === "radial" && circle) {
    const n = Math.min(num(g.angularDivs, 0), 36), rr = Math.min(num(g.radialDivs, 0), 8);
    for (let i = 0; i < n; i++) { const [x, y] = dir(i * 360 / n + num(g.startAngle, 0), R); s += gl(0, 0, x, y); }
    for (let i = 1; i < rr; i++) s += `<circle r="${(R * i / rr).toFixed(1)}" fill="none" stroke="${FLOOR.grid}" stroke-width="1.5"/>`;
  } else if (g.type === "rectangular") {
    const rows = Math.min(num(g.rows, 0), 20), cols = Math.min(num(g.columns, 0), 20);
    for (let i = 1; i < cols; i++) { const x = -w / 2 + w * i / cols; s += gl(x, -h / 2, x, h / 2); }
    for (let i = 1; i < rows; i++) { const y = -h / 2 + h * i / rows; s += gl(-w / 2, y, w / 2, y); }
  }
  s += "</g>" + shape.replace("/>", ` fill="none" stroke="${FLOOR.rim}" stroke-width="2"/>`);
  /* 外圈刻度：和 舊版 一樣是小方塊，主刻度大一點、顏色亮一點 */
  if (t.type === "radial" && circle) {
    const tick = (b, sz, c) => { const [x, y] = dir(b, R + 15); return `<rect x="${(-sz / 2).toFixed(1)}" y="${(-sz / 2).toFixed(1)}" width="${sz}" height="${sz}" fill="${c}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${b + 45})"/>`; };
    const mc = Math.min(num(t.minorCount, 0), 360), Mc = Math.min(num(t.majorCount, 0), 36), maj = new Set();
    for (let i = 0; i < Mc; i++) { const b = num(t.majorStart, 0) + i * 360 / Mc; maj.add(Math.round(((b % 360) + 360) % 360 * 10)); s += tick(b, 10, "#d4ecff"); }
    for (let i = 0; i < mc; i++) { const b = num(t.minorStart, 0) + i * 360 / mc; if (!maj.has(Math.round(((b % 360) + 360) % 360 * 10))) s += tick(b, 5.5, "#8fb2cf"); }
  }
  return s + "</g>";
}
function arrowSVG(o, mine) {
  /* 粗箭頭（寬度 16 以上）：半透明色塊，用來表示擊退、推動等範圍效果 */
  if (!mine && num(o.width, 0) >= 16) {
    const x = num(o.x), y = -num(o.y), L = Math.max(10, num(o.length, 40)), b = num(o.rotation), w = num(o.width), hd = Math.min(L * .45, w * 1.1);
    const [ux, uy] = dir(b, 1), px = -uy, py = ux, P = (d, s) => [(x + ux * d + px * s).toFixed(1), (y + uy * d + py * s).toFixed(1)].join(" ");
    const c = col(o.color, "#ffd23f");
    return `<path class="xa big" d="M${P(0, w / 2)}L${P(L - hd, w / 2)}L${P(L - hd, w)}L${P(L, 0)}L${P(L - hd, -w)}L${P(L - hd, -w / 2)}L${P(0, -w / 2)}Z" fill="${c}" fill-opacity="${Math.min(.6, op(o)).toFixed(2)}" stroke="${c}" stroke-opacity=".9" stroke-width="2" stroke-linejoin="round"/>`;
  }
  /* 箭頭終點通常就是隊員現在的位置，會被圖示蓋住：終點縮到圖示邊緣；自己的箭頭起點畫一個虛線圈（上一步站的地方） */
  const x = num(o.x), y = -num(o.y), L0 = Math.max(4, num(o.length, 40)), b = num(o.rotation), L = L0 > 40 ? L0 - 23 : L0;
  const [dx, dy] = dir(b, L), w = mine ? 5 : 3.5, c = mine ? ME_RING : col(o.color, "#ffffff"), hd = w * 2.6;
  const [ux, uy] = dir(b, 1), ex = x + dx, ey = y + dy, bx = ex - ux * hd, by = ey - uy * hd, px = -uy, py = ux;
  return `<g class="xa${mine ? " me" : ""}" opacity="${mine ? 1 : Math.max(.55, op(o))}">` + (mine ? `<circle cx="${x}" cy="${y}" r="21" fill="${ME_RING}" fill-opacity=".12" stroke="${ME_RING}" stroke-width="2.5" stroke-dasharray="5 4"/>` : "") +
    `<line x1="${x}" y1="${y}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="#0d1220" stroke-width="${w + 3}" stroke-linecap="round"/>` +
    `<line x1="${x}" y1="${y}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>` +
    `<path d="M${ex.toFixed(1)} ${ey.toFixed(1)}L${(bx + px * hd * .62).toFixed(1)} ${(by + py * hd * .62).toFixed(1)}L${(bx - px * hd * .62).toFixed(1)} ${(by - py * hd * .62).toFixed(1)}Z" fill="${c}" stroke="#0d1220" stroke-width="1.5" stroke-linejoin="round"/></g>`;
}
const markOn = () => { try { return localStorage.getItem("xpMarks") !== "0"; } catch (_) { return true; } };
function markerSVG(o) {
  /* 場標：只畫發光的字（A～D、1～4），不畫底框，畫面比較乾淨；透明圓只用來讓編輯時好抓 */
  const x = num(o.x), y = -num(o.y), n = String(o.name || "").trim().slice(0, 2), c = col(o.color, MARK_COLOR[n] || "#cccccc");
  return `<g class="xm" data-oid="${esc(o.id)}" transform="translate(${x} ${y})" style="color:${c}"><circle r="17" fill="transparent"/>` +
    `<text class="gl" y="9">${esc(n)}</text><text y="9">${esc(n)}</text></g>`;
}
/* 王：中間是王的圖示，外圈是「身位圈」——
   有面向（ring 不是 omni）：正前方三角形、左右兩側雙箭頭、背後留缺口，一眼看出正面／側面／背面 */
function textSVG(o) {
  const x = num(o.x), y = -num(o.y), fs = Math.max(10, Math.min(num(o.fontSize, 18), 40));
  return `<text class="xx" x="${x}" y="${y + fs * .35}" font-size="${fs}" fill="${col(o.color, "#ffffff")}" text-anchor="middle">${esc(String(o.text || "").slice(0, 60))}</text>`;
}
/* 隊員圖示：有設定職業就用職業圖示，沒有就用位置文字（坦藍、補綠、輸出紅） */
function tokenInner(slot, name, opts) {
  const j = slot && opts.job ? opts.job(slot) : "", src = j && opts.jobImg ? opts.jobImg(j) : "";
  const S = 42;
  if (src) return `<rect x="${-S / 2 - 1.5}" y="${-S / 2 - 1.5}" width="${S + 3}" height="${S + 3}" rx="7" fill="#0d1220"/><image href="${esc(src)}" x="${-S / 2}" y="${-S / 2}" width="${S}" height="${S}"/>`;
  /* 不分職能的隊員（名字填「任意」）：金框方塊＋人形，對應遊戲裡的通用隊員圖示（自己畫的） */
  if (!slot && /^(任意|any)$/i.test(String(name || "").trim())) return `<rect x="${-S / 2}" y="${-S / 2}" width="${S}" height="${S}" rx="9" fill="#2a2724" stroke="#0d1220" stroke-width="3"/><rect x="${-S / 2 + 3}" y="${-S / 2 + 3}" width="${S - 6}" height="${S - 6}" rx="7" fill="none" stroke="#c9a24a" stroke-width="2.5"/><path d="M0 -14C6 -14 7.5 -7.5 4 -3L3.5 -1.5L12 3.5L9.5 13H-9.5L-12 3.5L-3.5 -1.5L-4 -3C-7.5 -7.5 -6 -14 0 -14Z" fill="none" stroke="#e0bd68" stroke-width="2.6" stroke-linejoin="round"/>`;
  /* 沒有固定位置、只寫職能的隊員（DPS／坦克／補師）：用職能的顏色 */
  const c = ROLE_COLOR[ROLE_OF[slot] || NAME_ROLE[String(name || "").trim().toUpperCase()] || "x"], t = slot || String(name || "").slice(0, 3);
  return `<circle r="${S / 2}" fill="${c}" stroke="#0d1220" stroke-width="3"/><circle r="${S / 2 - 3}" fill="none" stroke="#ffffff" stroke-opacity=".35" stroke-width="1.5"/><text y="6.5" class="xpt">${esc(t)}</text>`;
}

export function unsupported(sc) {
  const s = new Set();
  sc.steps.forEach(st => (st.objects || []).forEach(o => { if (o && !SUPPORTED.has(o.type)) s.add(o.type); }));
  return [...s];
}

/* 連線：終點落在某個隊員身上的「線」→ 當成連線，畫成一條細線，隊員移動時跟著走 */
function tethersOf(step) {
  const P = [...partyOf(step).entries()], out = [];
  (step.objects || []).forEach(o => {
    if (!o || o.type !== "line") return;
    const r = num(o.rotation) * Math.PI / 180, L = num(o.length, 100), ex = num(o.x) + L * Math.sin(r), ey = num(o.y) + L * Math.cos(r);
    let best = null, bd = 24; P.forEach(([k, p]) => { const d = Math.hypot(num(p.x) - ex, num(p.y) - ey); if (d < bd) { bd = d; best = k; } });
    if (best) out.push({ o, k: best });
  });
  return out;
}
function tetherSVG(o, k, to) {
  const w = Math.max(1.5, Math.min(4, num(o.width, 3)));
  return `<line class="tl" data-k="${esc(k)}" x1="${num(o.x)}" y1="${-num(o.y)}" x2="${to[0].toFixed(1)}" y2="${to[1].toFixed(1)}" stroke="${col(o.color, "#ffd23f")}" stroke-width="${w}" stroke-linecap="round" opacity="${Math.max(.6, op(o))}"/>`;
}
/* 一個步驟的「靜態層」：範圍、標記、王、箭頭、場內文字（隊員另外畫，才能做移動動畫）；live＝連線另外畫（會跟著動） */
function layerSVG(sc, i, me, owners, live, skip) {
  const st = sc.steps[i] || { objects: [] }, objs = st.objects || [], T = tethersOf(st), TO = new Set(T.map(t => t.o)), P = partyOf(st);
  let z = "", mk = "", en = "", ar = "", tx = "";
  if (!live) T.forEach(t => { const p = P.get(t.k); z += tetherSVG(t.o, t.k, [num(p.x), -num(p.y)]); });
  objs.forEach(o => {
    if (!o || TO.has(o) || (skip && skip.has(o))) return;
    if (o.type === "circle" && o.hollow && /^#ffe14a$/i.test(o.color || "")) return; // 舊版「只看自己」連結裡的黃圈：交給播放器畫
    if (["circle", "cone", "donut", "rect", "line"].includes(o.type)) return;
    else if (o.type === "marker") mk += markerSVG(o);
    else if (o.type === "enemy") return;
    else if (o.type === "arrow") {
      if (owners.get(o)) return;   // 隊員的移動箭頭不畫，改用自動算出的細虛線軌跡
      ar += arrowSVG(o, false);
    } else if (o.type === "text" && !isCap(o, sc)) tx += textSVG(o);
  });
  return z + mk + en + ar + tx;
}
/* 跟著隊員走的範圍：這一步套在某人身上的圈，上一步也有同一個 id 的圈套在同一人身上 → 播放時跟著那人一起移動 */
function followZones(sc, i) {
  if (i < 1) return [];
  const prev = attachments(sc.steps[i - 1]), out = [];
  attachments(sc.steps[i]).forEach(a => { if (a.who.length !== 1) return; const k = a.who[0]; if (prev.some(b => String(b.o.id) === String(a.o.id) && b.who.includes(k))) out.push({ o: a.o, k }); });
  return out;
}
/* 兩個人站在同一點（分攤）時圖示會完全疊住：沿著場地切線方向各錯開一點，兩個都看得到 */
function spread(P, prev) {
  const pos = new Map(), ks = [...P.keys()];
  ks.forEach(k => pos.set(k, [num(P.get(k).x), -num(P.get(k).y)]));
  const done = new Set();
  ks.forEach(k => {
    if (done.has(k)) return;
    const grp = ks.filter(j => !done.has(j) && Math.hypot(pos.get(j)[0] - pos.get(k)[0], pos.get(j)[1] - pos.get(k)[1]) < 10);
    if (grp.length < 2) return;
    grp.forEach(j => done.add(j));
    const [cx, cy] = pos.get(k), d = Math.hypot(cx, cy) || 1, tx = d > 5 ? -cy / d : 1, ty = d > 5 ? cx / d : 0, gap = 32;
    /* 依「從哪邊走過來」排：上一步在逆時針那側的人站逆時針那側（例：D4 從 1 過來、H2 從 B 過來 → D4 在北、H2 在南） */
    const side = j => { const q = prev && prev.get(j); return q ? (num(q.x) - cx) * tx + (-num(q.y) - cy) * ty : 0; };
    grp.sort((a, b) => side(a) - side(b));
    grp.forEach((j, i) => { const o = (i - (grp.length - 1) / 2) * gap; pos.set(j, [cx + tx * o, cy + ty * o]); });
  });
  return pos;
}
/* 虛線路徑和播放使用相同的轉折點。 */
function trailSVG(a,b,me,nodes=[]){
  if(!nodes.length&&Math.hypot(b[0]-a[0],b[1]-a[1])<8)return "";
  const pts=[a,...nodes.map(([x,y])=>[x,-y]),b].map(([x,y])=>x.toFixed(1)+" "+y.toFixed(1));
  const c = me ? ME_RING : "#ffffff", so = me ? .9 : .45;
  return `<g class="trl${me ? " me" : ""}"><circle cx="${a[0].toFixed(1)}" cy="${a[1].toFixed(1)}" r="${me ? 5 : 4}" fill="${c}" fill-opacity="${me ? .55 : .35}"/>` +
    `<path d="M${pts.join("L")}" fill="none" stroke="${c}" stroke-opacity="${so}" stroke-width="${me ? 3 : 2}" stroke-dasharray="${me ? "7 6" : "5 6"}" stroke-linecap="round"/></g>`;
}
function partyOf(st) {
  const m = new Map();
  (st.objects || []).forEach(o => { if (o && o.type === "party") { const k = slotOf(o.name) || ("#" + o.id); if (!m.has(k)) m.set(k, o); } });
  return m;
}

const PLAY = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4.5 2.8v10.4L13 8z" fill="currentColor"/></svg>';
const PAUSE = '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor"/></svg>';
const CSS = `.xpv{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
.xpv-top{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.xpv-seg{display:inline-flex;flex-wrap:wrap;max-width:100%;background:var(--surface2,#eee);border-radius:20px;padding:3px;gap:2px}
.xpv-seg button{border:0;background:transparent;font:inherit;font-weight:700;font-size:14px;min-height:36px;min-width:52px;padding:0 14px;white-space:nowrap;border-radius:999px;color:var(--muted,#666);cursor:pointer}
.xpv-lv{display:grid;gap:6px;justify-items:start;min-width:0}
.xpv-seg button[aria-pressed=true]{background:var(--surface,#fff);color:var(--ink,#222);box-shadow:0 1px 3px rgba(0,0,0,.18)}
.xpv-me,.xpv-mk{margin-left:auto;display:inline-flex;align-items:center;gap:6px;font-size:13.5px;font-weight:700;color:var(--muted,#666);cursor:pointer;min-height:36px}
.xpv-mk{margin-left:auto}.xpv-mk~.xpv-me{margin-left:14px}.xpv.nomk .xm{display:none}
.xpv-me input,.xpv-mk input{width:18px;height:18px;accent-color:#c9a400;margin:0}
.xpv-stage{position:relative;border-radius:14px;overflow:hidden;background:#2a2a2a;aspect-ratio:1;touch-action:pan-y}
.xpv-stage svg{display:block;width:100%;height:100%}
.xpv .xm text{font:600 26px system-ui,sans-serif;text-anchor:middle;fill:currentColor;stroke:#fff;stroke-width:.8px;stroke-opacity:.7}.xpv .xm text.gl{fill:none;stroke:currentColor;stroke-width:6px;stroke-opacity:.5;filter:blur(2.5px)}.xpv .xm{filter:drop-shadow(0 0 3px currentColor)}
.xpv .xx{font-weight:800;font-family:system-ui,sans-serif;paint-order:stroke;stroke:#0d1220;stroke-width:4px}
.xpv .xpt{font:900 16px system-ui,sans-serif;fill:#fff;text-anchor:middle;letter-spacing:.02em}
.xpv .tok{transition:opacity .3s}
.xpv .lay{animation:xpvIn .3s ease-out}
@keyframes xpvIn{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){.xpv .tok{transition:none}.xpv .lay{animation:none}}
.xpv-cap{margin:0;min-height:1.6em;font-size:15px;line-height:1.55;font-weight:700}
.xpv-cap small{display:block;font-weight:400;color:var(--muted,#666);font-size:13.5px}
.xpv-nav{display:flex;gap:4px;align-items:center}
.xpv-nav .xpv-steps{display:flex;gap:4px;flex:1;min-width:0}
.xpv-nav .xpv-steps button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;line-height:1.1;flex:1;min-width:0;min-height:44px;border:1px solid var(--line,#ddd);background:var(--surface,#fff);border-radius:10px;font:inherit;font-size:13.5px;font-weight:700;color:var(--muted,#666);cursor:pointer;font-variant-numeric:tabular-nums;padding:0 2px;overflow:hidden;white-space:nowrap}
.xpv-nav .xpv-steps button b{font-size:15px}.xpv-nav .xpv-steps button small{font-size:10.5px;font-weight:600;opacity:.8}
.xpv-nav .xpv-steps button[aria-current=step]{background:var(--ink,#222);border-color:var(--ink,#222);color:var(--surface,#fff)}
.xpv-nav .xpv-play{display:grid;place-items:center}.xpv-nav .xpv-play[aria-pressed=true]{background:var(--ink,#222);color:var(--surface,#fff);border-color:var(--ink,#222)}
.xpv-nav .xpv-arr{width:38px;min-height:40px;border:1px solid var(--line,#ddd);background:var(--surface,#fff);border-radius:10px;cursor:pointer;color:var(--ink,#222);font-size:18px;line-height:1;flex:none}
.xpv-nav button:focus-visible,.xpv-seg button:focus-visible{outline:3px solid var(--accent,#c55);outline-offset:2px}
.xpv{container-type:inline-size}
@container (max-width:345px){.xpv-nav .xpv-arr:not(.xpv-play){display:none}}
.xpv-foot{display:flex;justify-content:space-between;gap:8px;font-size:13px;color:var(--muted,#666);flex-wrap:wrap}
.xpv-foot .xpv-edbtn{border:1px solid var(--line,#ddd);background:var(--surface,#fff);border-radius:999px;min-height:32px;padding:0 12px;font:inherit;font-weight:700;cursor:pointer;color:var(--ink,#222)}
.xpv-foot a{color:inherit;text-decoration:underline;text-underline-offset:2px}
.xpv-edit{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:18px;align-items:start}
.xpv-edit .xpv-stage svg{touch-action:none}
.xpv .ring{pointer-events:none}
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
.xpv-err{padding:14px;border-radius:12px;background:var(--surface2,#eee);color:var(--muted,#666);font-size:14px}`;
let cssDone = false;
function css() { if (cssDone) return; cssDone = true; const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s); }

/* ===== 站位編輯 =====
   - 拖曳隊員：這一步裡以他為中心的圈（分攤、點名）會跟著走；兩人共用的圈要兩個人都移開才跟
   - 拖曳場地標記：所有步驟一起移
   - 角色動線由時間軸重建 */
const ATT_TYPES = new Set(["circle", "donut"]);
const near = (a, b, d) => Math.hypot(num(a.x) - num(b.x), num(a.y) - num(b.y)) < d;
function attachments(step) {
  const P = [...partyOf(step).entries()].filter(([k]) => !k.startsWith("#")), out = [];
  (step.objects || []).forEach(o => {
    if (!o || !ATT_TYPES.has(o.type) || num(o.radius) > 120) return;
    const who = P.filter(([, p]) => near(p, o, 8)).map(([k]) => k);
    if (who.length) out.push({ o, who });
  });
  return out;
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

/* 掛上播放器。回傳 {destroy} */
/* 版本標籤都寫成「A・B」且第一段至少兩種、每一種都有兩個以上 → 分兩層按鈕 */
function levels(entries) {
  if (entries.length < 4) return null;
  const parts = entries.map(e => String(e.label || "").split("・"));
  if (parts.some(p => p.length !== 2 || !p[0] || !p[1])) return null;
  const tops = [...new Set(parts.map(p => p[0]))];
  if (tops.length < 2 || tops.some(t => parts.filter(p => p[0] === t).length < 2)) return null;
  return { tops, parts };
}
// 既存圖表和各機制工具的幾何資料，只在進入時間軸時換座標。
function sceneLayers(step,follow,sources=null){
  const omit=new Set(tethersOf(step).map(t=>t.o)),base=[],attached=new Set(attachments(step).map(a=>a.o));
  for(const o of step.objects){
    if(omit.has(o)||!["circle","cone","donut","rect","line","enemy"].includes(o.type))continue;
    if(o.hollow&&/^#ffe14a$/i.test(o.color||""))continue;
    const boundTo=follow.find(f=>f.o===o), angle=num(o.rotation);
    const v={type:o.type,x:num(o.x),y:num(o.y),angle,size:num(o.radius,60),color:col(o.color),mode:"always",alpha:Math.min(60,op(o)*100),width:num(o.width,30),inside:num(o.innerRadius,20),arc:num(o.coneAngle,90),hollow:o.hollow};
    if(o.type==="enemy"){v.type="foe";v.positional=!!o.ring&&o.ring!=="omni"}
    if(o.type==="rect"){v.size=num(o.height,60);v.x-=Math.sin(rad(angle))*v.size/2;v.y-=Math.cos(rad(angle))*v.size/2}
    if(o.type==="line"){v.type="rect";v.size=num(o.length,60)}
    if(boundTo)v.a=boundTo.k;
    else if(o.type!=="enemy" && !o.hollow && attached.has(o))v.mode="hit";
    if(sources)sources.push({object:o,layer:v});
    base.push(v);
  }
  return base;
}

export function mountArena(el, entries, opts = {}) {
  css();el.dataset.engine='v20';
  const st = { v: Math.min(opts.v || 0, entries.length - 1), i: opts.i || 0, mine: opts.mine !== false, sc: null, owners: null, gen: 0 };
  el.classList.add("xpv");
  el.innerHTML = '<div class="xpv-err">站位圖載入中…</div>';
  async function load() {
    const g = ++st.gen, e = entries[st.v];stop();
    try {
      const sc = await decodeArena(e.url);
      if (g !== st.gen) return;
      st.book=[sc,...(sc.branches||[])];delete sc.branches;
      if(opts.edit)for(const scene of st.book){
        const owned=arrowOwners(scene);
        for(const step of scene.steps)step.objects=step.objects.filter(o=>!owned.has(o))
      }
      st.quiz=null;
      activate(st.branch??opts.branch??0,st.i);
    } catch (err) { console.warn("站位資料",err); if(g===st.gen)el.innerHTML='<div class="xpv-err" role="status">無法讀取這張站位圖。請確認資料是否完整。</div>'; }
  }
  function activate(index,step){
    stop();st.armDel=false;
    st.branch=Math.max(0,Math.min(index,st.book.length-1));st.sc=st.book[st.branch];
    st.i=Math.max(0,Math.min(step,st.sc.steps.length-1));
    st.owners=arrowOwners(st.sc);
    st.ownedIds=new Set();
    el.classList.remove("v24-asking");
    el.dataset.branch=String(st.branch);el.dataset.cases=String(st.book.length);
    build();
  }
  const practice={
    ask(){
      stop();el.classList.add("v24-asking");
      branchReader(el,st,practice);
      el.querySelector("[data-answer]")?.focus({preventScroll:true});
    },
    open(index,animate){
      activate(index,0);
      opts.onBranch?.(st.branch);opts.onStep?.(0);
      el.dispatchEvent(new Event("arena-status",{bubbles:true}));
      if(animate&&!reduced())play();
    }
  };
  let studio=null;
  function buildEdit() {
    const scroll=el.querySelector(".xpv-side")?.scrollTop||0;
    studio=null;
    st.adjusting=false;
    VB.delete(st.sc);
    const sc = st.sc, vb = viewBox(sc), n = sc.steps.length, caps = captions(sc, sc.steps[st.i]);
    let h = '<div class="xpv-edit"><div class="v22-work"><div class="v22-bar"><b>STEP　' + String(st.i+1).padStart(2,"0")+' / '+String(n).padStart(2,"0")+'</b><span class="v22-note"></span><button type="button" data-route-mode aria-pressed="false"><svg width="17" height="17" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.7" fill="none"><path d="M5 15h9a3 3 0 0 0 0-6H6a3 3 0 0 1 0-6h7"/><circle cx="3" cy="15" r="2"/><circle cx="15" cy="3" r="2"/></svg><span>畫動線</span></button><button type="button" data-guides aria-pressed="'+(st.guides!==false)+'">操作點</button></div><div class="xpv-stage"><svg xmlns="' + NS + '" viewBox="' + vb.map(v => v.toFixed(1)).join(" ") + '" tabindex="0" role="application" aria-label="站位圖編輯：拖曳隊員或場地標記"><g class="flr">' + floorSVG(sc) + '</g><g class="lay"></g><g class="trls"></g><g class="v22-controls"></g><g class="v23-ink"></g><g class="pty"></g><g class="atts"></g><g class="v22-knobs"></g><g class="v23-path"></g></svg></div>';
    h+=timeline(true)+'<div class="v22-time"></div>';
    if(n>1)h += '<div class="xpv-nav"><div class="xpv-steps">' + sc.steps.map((s, k) => '<button type="button" data-xi="' + k + '" aria-label="' + esc("第 " + (k + 1) + " 步" + (/^\d/.test(stepLabel(sc, k)) ? "（" + stepLabel(sc, k) + "）" : "")) + '">' + stepHTML(sc, k) + '</button>').join("") + '</div></div>';
    h += '</div><div class="xpv-side"><p class="hint"><b>' + esc(entries[st.v].label || "站位圖") + '・第 ' + (st.i + 1) + ' 步</b><br>拖曳角色調整終點，按住 Shift 取消對齊。旋轉時按住 Shift 可對齊 15°。</p>';
    h += '<label>這一步的標題<input data-xcap="0" maxlength="60" value="' + esc(caps[0] || "") + '" placeholder="例：0:17 第 2 下"></label>';
    h += '<label>補充說明<input data-xcap="1" maxlength="60" value="' + esc(caps[1] || "") + '"></label>';
    h += '<div class="row"><button type="button" data-xe="undo"' + (st.undo.length ? "" : " disabled") + '>復原</button><button type="button" data-xe="add">複製成新的一步</button><button type="button" data-xe="del"' + (n > 1 ? "" : " disabled") + '>' + (st.armDel ? "再按一次刪除" : "刪除這一步") + '</button></div>';
    h+='<section class="v24-editor"></section><section class="v23-panel"></section><section class="a-tools"></section>';
    h += '<div class="row"><button type="button" data-xe="cancel">取消</button><button type="button" class="pri" data-xe="save"' + (st.saving ? " disabled" : "") + '>' + (st.saving ? "儲存中…" : "儲存") + '</button></div></div></div>';
    el.innerHTML = h; el.classList.remove("nomk"); st.tok = new Map(); st.pos = new Map(); st.me = "";
    activeKey="";stop();
    const step=sc.steps[st.i],svg=el.querySelector(".xpv-stage svg");
    const redraw=(time=q)=>{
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
    studio=tools22(el,st,[...partyOf(step).keys()].filter(k=>!k.startsWith("#")),{snap,redraw,original,ends,moveParty,constrain,pause:stop,seek:tickAt,point:svgPt,now:()=>q});
    studio.render();
    branchEditor(el,st,{select(index,i){activate(index,i);el.querySelector(".xpv-side").scrollTop=0},snap});
    el.querySelector(".xpv-side").scrollTop=scroll;
    const current=el.querySelector("[data-xi][aria-current]");
    if(current)current.parentNode.scrollLeft=current.offsetLeft-current.parentNode.offsetLeft-current.parentNode.clientWidth/2;
  }
  function build() {
    if (opts.edit) return buildEdit();
    const sc = st.sc, vb = viewBox(sc), n = sc.steps.length;
    const slots = new Set(); sc.steps.forEach(s => partyOf(s).forEach((o, k) => { if (!k.startsWith("#")) slots.add(k); }));
    const me = opts.me && slots.has(opts.me) ? opts.me : "";
    const un = unsupported(sc);
    let h = '<div class="v24-reader"></div><div class="xpv-top">';
    const lv = levels(entries);
    if (lv) {
      /* 兩層版本：標籤寫成「火・AC」→ 先選火／雷，再選安全區 */
      const [a0, b0] = lv.parts[st.v];
      h += '<div class="xpv-lv">' + '<div class="xpv-seg" role="group" aria-label="版本">' + lv.tops.map(t => { const k = lv.parts.findIndex(p => p[0] === t && p[1] === b0), k2 = k >= 0 ? k : lv.parts.findIndex(p => p[0] === t); return '<button type="button" data-xv="' + k2 + '" aria-pressed="' + (t === a0) + '">' + esc(t) + '</button>'; }).join("") + '</div>'
        + '<div class="xpv-seg" role="group" aria-label="' + esc(a0) + ' 的版本">' + lv.parts.map((p, k) => p[0] === a0 ? '<button type="button" data-xv="' + k + '" aria-pressed="' + (k === st.v) + '">' + esc(p[1]) + '</button>' : "").join("") + '</div></div>';
    } else if (entries.length > 1) h += '<div class="xpv-seg" role="group" aria-label="版本">' + entries.map((e, k) => '<button type="button" data-xv="' + k + '" aria-pressed="' + (k === st.v) + '">' + esc(e.label || "站位圖") + '</button>').join("") + '</div>';
    /* 場標開關：有場標的圖才出現；記在這台裝置上，所有站位圖一起套用 */
    const hasMk = sc.steps.some(s => (s.objects || []).some(o => o && o.type === "marker"));
    if (hasMk) h += '<label class="xpv-mk"><input type="checkbox" data-xmk' + (markOn() ? " checked" : "") + '>場標</label>';
    if (me) h += '<label class="xpv-me"><input type="checkbox" data-xme' + (st.mine ? " checked" : "") + '>只看我（' + esc(me) + '）</label>';
    h += '</div><div class="xpv-stage"><svg xmlns="' + NS + '" viewBox="' + vb.map(v => v.toFixed(1)).join(" ") + '" role="img" aria-label="站位圖"><g class="flr">' + floorSVG(sc) + '</g><g class="lay"></g><g class="trls"></g><g class="pty"></g></svg></div>';
    h += '<p class="xpv-cap" aria-live="polite"></p>';
    const first=sc.steps[0];
    const timed=n>1||first.layers.some(o=>o.type!=="foe")||first.status.length||first.paths||first.start;
    if(timed)h+=timeline(n===1);
    if (n > 1) h += '<div class="xpv-nav"><button type="button" class="xpv-arr xpv-play" data-xp aria-label="自動播放">' + PLAY + '</button><button type="button" class="xpv-arr" data-xs="-1" aria-label="上一步">‹</button><div class="xpv-steps">' + sc.steps.map((s, k) => '<button type="button" data-xi="' + k + '" aria-label="' + esc("第 " + (k + 1) + " 步" + (/^\d/.test(stepLabel(sc, k)) ? "（" + stepLabel(sc, k) + "）" : "")) + '">' + stepHTML(sc, k) + '</button>').join("") + '</div><button type="button" class="xpv-arr" data-xs="1" aria-label="下一步">›</button></div>';
    h += '<div class="xpv-foot"><span>' + (un.length ? "有部分內容這裡沒畫出來，" : "") + (opts.onEdit && typeof matchMedia === "function" && matchMedia("(pointer:fine)").matches && innerWidth >= 900 ? '<button type="button" class="xpv-edbtn" data-xedit>調整站位</button>' : "") + '</span><small>飛地 · 動態站位</small></div>';
    activeKey="";stop();
    el.innerHTML = h; el.classList.toggle("nomk", !markOn()); st.me = me; st.tok = new Map(); st.pos = new Map();
    branchReader(el,st,practice);
    draw(true);
  }
  const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const place = (g, p) => g.setAttribute("transform", `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`);
  // V20 共用步驟時鐘。播放、拖時間與暫停都取同一個位置，任意步驟可直接重播。
  let running=false, frameId=0, q=1, speed=1, paint=()=>{}, lastStamp=0, activeKey="";
  function tickAt(value){
    q=Math.max(0,Math.min(1,value)); paint(q);
    studio?.sync(q,running);
    const slider=el.querySelector("[data-clock]"), out=el.querySelector(".a-time");
    if(slider)slider.value=Math.round(q*1000);
    const step=st.sc.steps[st.i],now=(q*step.secs).toFixed(1)+" / "+step.secs.toFixed(1)+" s";
    if(out&&out.textContent!==now)out.textContent=now;
    const tags=statuses(st.sc,st.i,q), sig=JSON.stringify(tags);
    if(sig!==activeKey){
      activeKey=sig;el.arenaTags=tags;
      const slot=el.querySelector(".a-tags");
      if(slot&&(!el.closest("figure")||opts.edit)){
        slot.textContent=tags.map(x=>x.role+" · "+x.label).join("　");
        for(const [k,g] of st.tok){
          const vals=tags.filter(x=>x.role===k);
          let tag=g.querySelector(".a-label");
          if(!vals.length){tag?.remove();continue}
          if(!tag){tag=document.createElementNS(NS,"text");tag.setAttribute("class","a-label");tag.setAttribute("x",15);tag.setAttribute("y",-17);g.append(tag)}
          tag.textContent=vals.map(x=>x.label).join("  ");
        }
      }
      el.dispatchEvent(new Event("arena-status",{bubbles:true}));
    }
  }
  function setRunning(flag){
    running=flag;
    if(!flag&&studio)studio.sync(q,false);
    const toggle=el.querySelector("button[data-xp]");
    if(toggle){toggle.setAttribute("aria-pressed",String(flag));toggle.setAttribute("aria-label",flag?"暫停":"自動播放");toggle.innerHTML=flag?PAUSE:PLAY}
  }
  function stop(){cancelAnimationFrame(frameId);setRunning(false)}
  function advance(now){
    if(!el.isConnected){stop();return}
    const value=q+Math.max(0,(now-lastStamp))*speed/(1000*st.sc.steps[st.i].secs);lastStamp=now;
    tickAt(value);
    if(q<1){frameId=requestAnimationFrame(advance);return}
    if(!running||opts.edit||st.i>=st.sc.steps.length-1){stop();return}
    st.i++;opts.onStep?.(st.i);draw(false);
  }
  function startAt(t){
    cancelAnimationFrame(frameId);tickAt(t);
    lastStamp=performance.now();frameId=requestAnimationFrame(advance);
  }
  function play(){
    setRunning(true);
    if(q>=1&&!opts.edit&&st.i===st.sc.steps.length-1&&st.i>0){
      st.i=0;opts.onStep?.(0);draw(false);return;
    }
    startAt(q>=1?0:q)
  }
  function mountClock(svg,step,XY,first,FZ,time=1){
    const old=st.i?spread(partyOf(st.sc.steps[st.i-1]),st.i>1?partyOf(st.sc.steps[st.i-2]):null):new Map();
    const base=sceneLayers(step,FZ);
    svg.dataset.follows=FZ.map(f=>f.k).join(" ");
    paint=clockFrame(svg,viewBox(st.sc),step,old,XY,base,(k,p)=>{place(st.tok.get(k),p);st.pos.set(k,p)});
    if(!first&&(!reduced()||running))startAt(0);
    else{cancelAnimationFrame(frameId);tickAt(time)}
  }
  function timeline(solo=false){
    return `<div class="a-timeline">${solo?'<button type="button" data-xp aria-label="自動播放">'+PLAY+'</button>':""}<button type="button" data-restart aria-label="重播這一步">↺</button><input type="range" min="0" max="1000" value="1000" aria-label="步驟時間" data-clock><span class="a-time"></span><select aria-label="播放速度" data-speed>${[.5,.75,1,1.5,2].map(n=>`<option value="${n}" ${n===speed?"selected":""}>${n}×</option>`).join("")}</select></div><div class="a-tags"></div>`;
  }
  function onTime(e){
    if(e.target.hasAttribute("data-clock")){stop();tickAt(+e.target.value/1000)}
    if(e.target.hasAttribute("data-speed"))speed=Number(e.target.value)||1;
  }
  el.addEventListener("input",onTime);
  function draw(first,time=1) {
    const sc = st.sc, step = sc.steps[st.i], me = st.mine && !opts.edit ? st.me : "", svg = el.querySelector(".xpv-stage svg");
    if (opts.edit){
      first=true;stop();
      const floor=svg.querySelector(".flr");
      if(floor.dataset.refresh){floor.innerHTML=floorSVG(sc);delete floor.dataset.refresh}
      VB.delete(sc);
      const vb=viewBox(sc).map(v=>v.toFixed(1)).join(" ");
      if(svg.getAttribute("viewBox")!==vb){
        svg.setAttribute("viewBox",vb);
        svg.querySelector(".v21-plane")?.remove();
      }
    }
    const lay = svg.querySelector(".lay"), nl = document.createElementNS(NS, "g");
    const FZ = followZones(sc, st.i);
    nl.setAttribute("class", "lay"); nl.innerHTML = layerSVG(sc, st.i, me, st.owners, true, new Set(FZ.map(f => f.o))); lay.replaceWith(nl);
    const pty = svg.querySelector(".pty"), P = partyOf(step), XY = spread(P, st.i > 0 ? partyOf(sc.steps[st.i - 1]) : null), seen = new Set();
    /* 軌跡：和上一步比，有移動的人畫細虛線；只看我時只畫自己的 */
    let tr = "";
    if (st.i > 0 || step.start || step.paths) {
      const PP = st.i ? partyOf(sc.steps[st.i - 1]) : P, PXY = spread(PP, st.i > 1 ? partyOf(sc.steps[st.i - 2]) : null);
      const ks = [...P.keys()].filter(k => PXY.has(k)).sort((a, b) => (a === st.me) - (b === st.me));
      ks.forEach(k => { const isMe = !!st.me && k === st.me; if (me && !isMe) return; tr += trailSVG(step.start?.[k]?[step.start[k][0],-step.start[k][1]]:PXY.get(k), XY.get(k), isMe && st.mine,step.paths?.[k]); });
    }
    const trl = svg.querySelector(".trls"), nt = document.createElementNS(NS, "g"); nt.setAttribute("class", "trls lay"); nt.innerHTML = tr; trl.replaceWith(nt);
    /* 自己畫在最上面 */
    const order = [...P.keys()].sort((a, b) => (a === st.me) - (b === st.me));
    order.forEach(k => {
      const o = P.get(k), slot = k.startsWith("#") ? "" : k; seen.add(k);
      let g = st.tok.get(k);
      /* 只在第一次出現時插入（把節點拿出來再放回去會打斷動畫） */
      if (!g) { g = document.createElementNS(NS, "g"); g.setAttribute("class", "tok"); g.dataset.k = k; if (opts.edit) g.setAttribute("tabindex", "0"); g.innerHTML = '<circle class="ring" r="28" fill="none" stroke="' + ME_RING + '" stroke-width="5"/>' + tokenInner(slot, o.name, opts); st.tok.set(k, g); pty.appendChild(g); if (st.me && st.tok.has(st.me)) pty.appendChild(st.tok.get(st.me)); }
      const to = XY.get(k);
      g.dataset.pos = to[0].toFixed(1) + "," + to[1].toFixed(1);

      const isMe = !!st.me && k === st.me;
      g.querySelector(".ring").style.display = isMe && st.mine ? "" : "none";
      g.style.opacity = me && !isMe ? .32 : op(o);
      g.setAttribute("aria-label", slot || "");
    });
    st.tok.forEach((g, k) => { if (!seen.has(k)) g.style.opacity = 0; });
    let tg = svg.querySelector(".teth"); if (!tg) { tg = document.createElementNS(NS, "g"); tg.setAttribute("class", "teth"); pty.before(tg); }
    tg.innerHTML = tethersOf(step).map(t => { const p = st.pos.get(t.k) || XY.get(t.k); return p ? tetherSVG(t.o, t.k, p) : ""; }).join("");
    mountClock(svg,step,XY,first,FZ,time);
    if (opts.edit) drawAtts(svg, step);
    const c = captions(sc, step), cap = el.querySelector(".xpv-cap");
    if (cap) cap.innerHTML = c.length ? esc(c[0]) + (c[1] ? "<small>" + esc(c[1]) + "</small>" : "") : (sc.steps.length > 1 ? esc(stepLabel(sc, st.i)) : "");
    el.querySelectorAll("[data-xi]").forEach(b => { if (+b.dataset.xi === st.i) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
    const a = el.querySelectorAll("[data-xs]"); if (a.length) { a[0].disabled = st.i === 0; a[1].disabled = st.i === sc.steps.length - 1; }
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
  /* 直接跳轉至指定步驟 */
  const go = i => { if (st.quiz?.asking||!st.sc) return; i = Math.max(0, Math.min(st.sc.steps.length - 1, i)); if (i === st.i) return; if (opts.edit) { st.i = i; st.armDel = false; buildEdit(); return; } st.i = i; opts.onStep && opts.onStep(i); draw(false); };
  function onClick(e) {
    const b = e.target.closest("button,input"); if (!b || !el.contains(b)) return;
    if(st.quiz?.asking||b.closest(".v24-reader,.v24-editor"))return;
    if(b.closest(".a-tools,.v22-time,.v23-panel,[data-route-mode]"))return;
    if(b.hasAttribute("data-guides")){
      st.guides=st.guides===false;b.setAttribute("aria-pressed",String(st.guides));studio?.sync(q,running);return;
    }
    if(b.hasAttribute("data-restart")){ stop();if(opts.edit)setRunning(true);startAt(0);return }
    if(b.dataset.xe||b.dataset.xi!=null)stop();
    if (b.dataset.xe) { editAct(b.dataset.xe); return; }
    if (b.hasAttribute("data-xedit")) { stop(); opts.onEdit({ v: st.v, i: st.i, branch:st.branch }); return; }
    if (opts.edit && b.dataset.xi != null) { st.i = +b.dataset.xi; st.armDel = false; buildEdit(); return; }
    if (b.hasAttribute("data-xp")) { if (running) stop(); else play(); return; }
    stop();
    if (b.dataset.xv != null) { const v = +b.dataset.xv; if (v !== st.v) { st.v = v; st.branch=0;st.quiz=null;opts.onBranch?.(0); opts.onVersion && opts.onVersion(v); load(); } }
    else if (b.dataset.xi != null) go(+b.dataset.xi);
    else if (b.dataset.xs != null) go(st.i + +b.dataset.xs);
    else if (b.hasAttribute("data-xmk")) { try { localStorage.setItem("xpMarks", b.checked ? "1" : "0"); } catch (_) {} el.classList.toggle("nomk", !b.checked); }
    else if (b.hasAttribute("data-xme")) { st.mine = b.checked; opts.onMine && opts.onMine(st.mine); const at=q;draw(true);tickAt(at); }
  }
  function onKey(e) { if (st.quiz?.asking||e.target.closest("input,textarea,select,.v24-reader,.v24-editor")) return; if(e.target.closest(".v22-time,.v23-panel"))return; if (opts.edit && editKey(e)) return; if (e.key === "ArrowRight") { stop(); go(st.i + 1); e.preventDefault(); } else if (e.key === "ArrowLeft") { stop(); go(st.i - 1); e.preventDefault(); } }
  let sx = null;
  const td = e => { sx=opts.edit||e.target.closest("input,button,select")?null:e.touches[0].clientX; }, te = e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 40) { stop(); go(st.i + (dx < 0 ? 1 : -1)); } };
  el.addEventListener("click", onClick); el.addEventListener("keydown", onKey);
  if (opts.edit) { el.addEventListener("pointerdown", onDown); el.addEventListener("pointermove", onMove); el.addEventListener("pointerup", onUp); el.addEventListener("pointercancel", onUp); el.addEventListener("input", onInput); }
  el.addEventListener("touchstart", td, { passive: true }); el.addEventListener("touchend", te);
  load();
  return { dirty: () => !!(opts.edit && st.undo.length), destroy() { stop();el.removeEventListener("input",onTime); st.gen++; el.removeEventListener("click", onClick); el.removeEventListener("keydown", onKey); el.removeEventListener("touchstart", td); el.removeEventListener("touchend", te); } };
}

/* 清單用的小縮圖（第一步、只看自己），點了再開完整播放器 */
export async function arenaThumb(url, opts = {}) {
  const sc = await decodeArena(url), vb = viewBox(sc), st = sc.steps[0] || { objects: [] }, owners = arrowOwners(sc), me = opts.me || "";
  let p = "";
  const P = partyOf(st), XY = spread(P), order = [...P.keys()].sort((a, b) => (a === me) - (b === me));
  order.forEach(k => { const o = P.get(k), slot = k.startsWith("#") ? "" : k, isMe = me && k === me, [px, py] = XY.get(k);
    p += `<g transform="translate(${px.toFixed(1)} ${py.toFixed(1)})" opacity="${me && !isMe ? .32 : 1}">${isMe ? `<circle r="28" fill="none" stroke="${ME_RING}" stroke-width="5"/>` : ""}${tokenInner(slot, o.name, opts)}</g>`; });
  css();
  const box=document.createElement("div");
  box.innerHTML=`<svg class="xpv xpth" xmlns="${NS}" viewBox="${vb.map(v => v.toFixed(1)).join(" ")}" aria-hidden="true"><g class="flr">${floorSVG(sc)}</g>${layerSVG(sc, 0, me, owners)}${p}</svg>`;
  const svg=box.firstChild;
  if(st.layers.length||sceneLayers(st,[]).length){
    clockFrame(svg,vb,st,new Map(),XY,sceneLayers(st,[]),()=>{})(1);
    const plane=svg.querySelector(".v21-plane");
    const img=document.createElementNS(NS,"image");for(const k of ["x","y","width","height"])img.setAttribute(k,plane.getAttribute(k));
    img.setAttribute("href",plane.firstChild.toDataURL("image/webp",.84));plane.replaceWith(img);
  }
  return box.innerHTML;
}
