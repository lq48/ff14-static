/* 絕亞 P3「生命計數法」來來式站位圖產生器（攻略的小工具用）
   全員集合分攤後，隨機點 2 個 DD 生命計數法（一個圈裡要 3 個人）。
   D1 往北、D2 往東、D3 往南、D4 往西，沒被點的 DD 也一樣走到自己的方向。
   雙 T 照 北＞西＞東、雙補照 南＞東＞西，去被點名的圈裡補位，湊滿一圈 3 人。 */
export const LC_DD = ["D1", "D2", "D3", "D4"];
/* 絕亞 P3 場標（依本團截圖量的位置，場地半徑 300） */
export const TEA_MARKS = [["A", 0, 225, "circle", "#f13b66"], ["B", 273, 0, "circle", "#e1dc5d"], ["C", 0, -195, "circle", "#65b3ea"], ["D", -229, 0, "circle", "#e291e6"],
  ["1", 125, -103, "square", "#f13b66"], ["2", 125, 3, "square", "#e1dc5d"], ["3", 232, 35, "square", "#65b3ea"], ["4", 230, -31, "square", "#e291e6"]];
const DIR = { D1: "N", D2: "E", D3: "S", D4: "W" }, DN = { N: "北", E: "東", S: "南", W: "西" };
const DEG = { N: 0, E: 90, S: 180, W: 270 };
const ALL = ["MT", "ST", "H1", "H2", "D1", "D2", "D3", "D4"];
const ICON = { MT: "tank1.png", ST: "tank2.png", H1: "healer1.png", H2: "healer2.png", D1: "melee1.png", D2: "melee2.png", D3: "ranged1.png", D4: "ranged2.png" };
const P = (deg, r) => [+(r * Math.sin(deg * Math.PI / 180)).toFixed(1), +(r * Math.cos(deg * Math.PI / 180)).toFixed(1)];
export const lcValid = picks => picks.length === 2 && new Set(picks).size === 2 && picks.every(k => LC_DD.includes(k));
/* 回傳 { tank: 方向, healer: 方向, circles: [{ dir, dd, fill:[…] }] } */
export function lcPlan(picks) {
  const ms = picks.map(k => DIR[k]);
  const tank = ["N", "W", "E"].find(d => ms.includes(d));
  const healer = ["S", "E", "W"].find(d => ms.includes(d) && d !== tank);
  const circles = LC_DD.filter(k => picks.includes(k)).map(k => { const d = DIR[k]; return { dir: d, dd: k, fill: d === tank ? ["MT", "ST"] : ["H1", "H2"] }; });
  return { tank, healer, circles };
}
export const lcDirName = d => DN[d] || "";
export function lcScene(picks, bg) {
  let n = 1; const id = () => n++;
  const pl = lcPlan(picks), R1 = 150, CR = 64;
  const text = (t, x, y, size, color) => ({ type: "text", id: id(), text: t, x, y, rotation: 0, style: "outline", stroke: "#000000", fontSize: size, align: "center", color, opacity: 100 });
  const circ = (x, y, r, c, op, hollow) => ({ type: "circle", id: id(), x, y, radius: r, color: c, opacity: op, ...(hollow ? { hollow: true } : {}) });
  const party = (k, p) => ({ type: "party", id: id(), name: k, image: "/actor/" + ICON[k], x: p[0], y: p[1], width: 30, height: 30, rotation: 0, opacity: 100 });
  const marks = () => TEA_MARKS.map(([nm, x, y, sh, c]) => ({ type: "marker", id: id(), name: nm, image: "/marker/waymark_" + nm.toLowerCase() + ".png", shape: sh, color: c, x, y, width: 34, height: 34, rotation: 0, opacity: 70 }));
  const arrow = (from, to) => { const dx = to[0] - from[0], dy = to[1] - from[1]; return { type: "arrow", id: id(), x: from[0], y: from[1], length: +Math.hypot(dx, dy).toFixed(1), width: 4, rotation: +(Math.atan2(dx, dy) * 180 / Math.PI).toFixed(1), color: "#ffffff", opacity: 70 }; };
  /* 集合：圍成一團 */
  const stack = Object.fromEntries(ALL.map((k, i) => [k, P(i * 45 + 22.5, 40)]));
  /* 散開：DD 走到自己的方向；補位的兩人站在 DD 兩側（圈內） */
  const fin = {};
  LC_DD.forEach(k => { fin[k] = P(DEG[DIR[k]], R1); });
  /* 圈裡 3 人排成三角形：DD 在外側，補位的兩人在靠場中的兩角 */
  const off = (c, a) => { const [cx, cy] = P(DEG[c.dir], R1), [ox, oy] = P(DEG[c.dir] + a, 28); return [+(cx + ox).toFixed(1), +(cy + oy).toFixed(1)]; };
  pl.circles.forEach(c => { fin[c.dd] = off(c, 0); c.fill.forEach((k, j) => { fin[k] = off(c, j ? 120 : -120); }); });
  /* 生命計數法的圈跟著被點名的 DD 走 */
  /* 每一步用同一個 id：播放器會讓圈跟著 DD 一起移動 */
  const rings = (pos, hot) => pl.circles.map((c, i) => ({ ...circ(pos[c.dd][0], pos[c.dd][1], CR, "#ffd23f", hot ? 50 : 28), id: 900 + i }));
  const step = (pos, extra, t1, t2) => ({ objects: [...rings(pos, false), ...extra, ...marks(), ...ALL.map(k => party(k, pos[k])), text(t1, 0, 278, 21, "#ffffff"), text(t2, 0, -278, 15, "#ffe9a8")] });
  const who = pl.circles.map(c => DN[c.dir] + "：" + c.dd + "＋" + c.fill.join(" ")).join("／");
  /* 第 2 步：DD 先走到自己的方向（被點的站在圈中央），坦補還在原地 */
  const out = { ...stack }; LC_DD.forEach(k => { out[k] = P(DEG[DIR[k]], R1); });
  const ddArrows = LC_DD.map(k => arrow(stack[k], out[k]));
  const fillers = pl.circles.flatMap(c => c.fill);
  const S = [
    step(stack, [], "全員集合分攤", picks.join("、") + " 被點生命計數法（黃圈）"),
    step(out, ddArrows, "DD 先往外走", "D1 北、D2 東、D3 南、D4 西"),
    step(fin, fillers.map(k => arrow(out[k], fin[k])), "坦補找 DD", "雙 T 北＞西＞東、雙補 南＞東＞西"),
    { objects: [...rings(fin, true), ...marks(), ...ALL.map(k => party(k, fin[k])), text("生命計數法判定", 0, 278, 21, "#ffffff"), text("一個圈 3 個人：" + who, 0, -278, 15, "#ffe9a8")] }
  ];
  return { nextId: Math.max(n, 902) + 1, arena: { shape: "circle", width: 600, height: 600, padding: 120, grid: { type: "none" }, ticks: { type: "radial", majorStart: 0, majorCount: 8, minorStart: 0, minorCount: 72 }, backgroundImage: bg || "https://lq48.github.io/ff14-static/arena/tea-p3.svg" }, steps: S };
}
