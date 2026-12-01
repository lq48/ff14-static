/* 絕伊甸 P1「燃燒擊 2:22」站位圖產生器（攻略的踩塔小工具與減傷軸的範例圖共用）
   東或西側隨機出 3 座塔（北／中／南，各 1～4 人，合計 6 人）。
   H1 北塔、H2 中塔、D4 南塔固定；D1→D2→D3 照優先級，從北到南補到塔的人數夠。
   雙 T 去沒有塔的那側處理爆印（MT 北、ST 南）。
   燃燒擊固定打 A–C 直條：雷＝直條擴大再打一次，直接站在塔裡；火＝第二下變成往東西擊退（防擊退無效），
   第一下判定後往中間衝，被擊退剛好彈進塔。 */
export const BURN_FIXED = ["H1", "H2", "D4"], BURN_FILL = ["D1", "D2", "D3"];
const ICON = { MT: "tank1.png", ST: "tank2.png", H1: "healer1.png", H2: "healer2.png", D1: "melee1.png", D2: "melee2.png", D3: "ranged1.png", D4: "ranged2.png" };
const ALL = ["MT", "ST", "H1", "H2", "D1", "D2", "D3", "D4"];
const P = (deg, r) => [+(r * Math.sin(deg * Math.PI / 180)).toFixed(1), +(r * Math.cos(deg * Math.PI / 180)).toFixed(1)];
const TW = ["北", "中", "南"];
export const burnValid = c => c.length === 3 && c.every(n => n >= 1 && n <= 4) && c[0] + c[1] + c[2] === 6;
/* 每座塔誰踩 */
export function burnPlan(counts) {
  const t = BURN_FIXED.map(k => [k]); let f = 0;
  for (let i = 0; i < 3; i++) while (t[i].length < counts[i] && f < 3) t[i].push(BURN_FILL[f++]);
  return t;
}
export function burnScene(side, counts, el) {
  let n = 1; const id = () => n++;
  const sx = side === "e" ? 1 : -1, tw = burnPlan(counts);
  const MK = [["A", 0, "circle", "#f13b66"], ["1", 45, "square", "#f13b66"], ["B", 90, "circle", "#e1dc5d"], ["2", 135, "square", "#e1dc5d"], ["C", 180, "circle", "#65b3ea"], ["3", 225, "square", "#65b3ea"], ["D", 270, "circle", "#e291e6"], ["4", 315, "square", "#e291e6"]];
  const marks = () => MK.map(([nm, deg, sh, c]) => { const [x, y] = P(deg, 150); return { type: "marker", id: id(), name: nm, image: "/marker/waymark_" + nm.toLowerCase() + ".png", shape: sh, color: c, x, y, width: 34, height: 34, rotation: 0, opacity: 70 }; });
  const boss = () => ({ type: "enemy", id: id(), name: "絕命戰士", icon: "large", radius: 55, ring: "directional", rotation: 0, color: "#ff0000", opacity: 60, x: 0, y: 0 });
  const text = (t, x, y, size, color) => ({ type: "text", id: id(), text: t, x, y, rotation: 0, style: "outline", stroke: "#000000", fontSize: size, align: "center", color, opacity: 100 });
  const rect = (w, h, c, op) => ({ type: "rect", id: id(), x: 0, y: 0, width: w, height: h, rotation: 0, color: c, opacity: op });
  const circ = (x, y, r, c, op) => ({ type: "circle", id: id(), x, y, radius: r, color: c, opacity: op });
  const arrow = (x, y, L, rot) => ({ type: "arrow", id: id(), x, y, length: L, width: 40, rotation: rot, color: "#ffd23f", opacity: 40 });
  const party = (k, p) => ({ type: "party", id: id(), name: k, image: "/actor/" + ICON[k], x: p[0], y: p[1], width: 30, height: 30, rotation: 0, opacity: 100 });
  /* 塔幾乎貼著場邊，和場標還隔一點距離 */
  const TP = [P(sx * 50, 250), P(sx * 90, 250), P(sx * 130, 250)], TR = 46;
  const towers = (hot) => TP.flatMap((p, i) => [circ(p[0], p[1], TR, "#ffd23f", hot ? 70 : 45), text(String(counts[i]), p[0] - sx * (TR + 14), p[1], 18, "#ffe9a8")]);
  /* 塔裡多人時稍微排開 */
  const inTower = () => { const m = {}; tw.forEach((ks, i) => ks.forEach((k, j) => { const a = ks.length === 1 ? 0 : j * 2 * Math.PI / ks.length, r = ks.length === 1 ? 0 : 17; m[k] = [+(TP[i][0] + r * Math.sin(a)).toFixed(1), +(TP[i][1] + r * Math.cos(a)).toFixed(1)]; })); return m; };
  const TK = { MT: [-sx * 205, 110], ST: [-sx * 205, -110] }, KB = 140;
  const shift = (m, dx) => Object.fromEntries(Object.entries(m).map(([k, [x, y]]) => [k, [+(x + dx(x)).toFixed(1), y]]));
  const fin = { ...inTower(), ...TK };
  const start = Object.fromEntries(ALL.map((k, i) => [k, P(i * 45, 95)]));
  const step = (pos, zones, extra, t1, t2) => ({ objects: [...zones, ...marks(), boss(), ...extra, ...ALL.map(k => party(k, pos[k])), text(t1, 0, 282, 21, "#ffffff"), text(t2, 0, -282, 15, "#ffe9a8")] });
  const S = [], sideN = sx > 0 ? "東" : "西", other = sx > 0 ? "西" : "東", cnt = counts.join("・");
  const plan = tw.map((ks, i) => TW[i] + " " + ks.join(" ")).join("／");
  S.push(step(start, towers(false), [], "2:22 燃燒擊讀條：塔在" + sideN + "側（北中南 " + cnt + " 人）", "H1 北、H2 中、D4 南；D1→D2→D3 從北往南補人數"));
  const band = (w, c, op) => rect(w, 640, c, op);
  if (el === "thunder") {
    S.push(step(fin, towers(false), [], "就位：直接站進塔裡", plan + "；雙 T 去" + other + "側（MT 北、ST 南）"));
    S.push(step(fin, [band(120, "#4f8dff", 42), ...towers(false)], [], "2:22 雷燃燒擊：A–C 直條", "第一下很窄，但馬上會擴大，別貪刀"));
    S.push(step(fin, [band(260, "#4f8dff", 22), band(120, "#4f8dff", 30), ...towers(false)], [], "2:24 雷燃爆：直條擴大再打一次", "站在塔裡就打不到"));
  } else {
    const wait = shift(fin, x => (x > 0 ? 1 : -1) * (72 - Math.abs(x)));
    const mid = shift(fin, x => -(x > 0 ? 1 : -1) * KB);
    S.push(step(wait, towers(false), [], "就位：先站在直條外、對準自己的塔", plan + "；雙 T 去" + other + "側"));
    S.push(step(wait, [band(110, "#ff4a3d", 42), ...towers(false)], [], "2:22 火燃燒擊：A–C 直條", "第二下會變成往東西擊退（防擊退無效）"));
    S.push(step(mid, towers(false), [], "判定後往中間衝", "站在離塔一段擊退距離的位置"));
    S.push(step(fin, towers(false), [arrow(8, 0, 215, 90), arrow(8, 150, 215, 90), arrow(8, -150, 215, 90), arrow(-8, 0, 215, 270), arrow(-8, 150, 215, 270), arrow(-8, -150, 215, 270)], "2:24 火燃爆：往東西擊退", "剛好彈進塔；雙 T 彈到" + other + "側"));
  }
  S.push(step(fin, [...towers(true), circ(TK.MT[0], TK.MT[1], 120, "#ff4a3d", 30), circ(TK.ST[0], TK.ST[1], 120, "#ff4a3d", 30)], [], "2:26 踩塔＋爆印", "雙 T 在" + other + "側分攤爆印，離塔遠一點"));
  return { nextId: n + 1, arena: { shape: "circle", width: 600, height: 600, padding: 120, grid: { type: "radial", angularDivs: 8, radialDivs: 1 }, ticks: { type: "radial", majorStart: 0, majorCount: 8, minorStart: 0, minorCount: 72 }, backgroundImage: "/arena/e11.svg" }, steps: S };
}
