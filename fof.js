/* 絕伊甸 P1「罪壤斷」站位圖產生器（攻略的連線小工具與減傷軸的範例圖共用）
   規則：讀條前 MT 在 A 拉王、其他人在 C 點照優先級排隊；讀條後 MT 回來排隊。
   ①③ 去西側（D）、②④ 去東側（B）；①② 貼王的目標圈，③④ 站在外側。
   沒被連的 4 人照優先級：前兩人去西、後兩人去東；兩人中優先級高的站北、低的站南。
   雷：連線者和兩位補位者排成南北一直線（最近的三人各吃一道扇形）；火：補位者站在連線者後面（外側）一起分攤。
   每條處理完，同側內外換位（①↔③、②↔④）。 */
export const FOF_PRIO = ["H1", "H2", "MT", "ST", "D1", "D2", "D3", "D4"];
const ICON = { MT: "tank1.png", ST: "tank2.png", H1: "healer1.png", H2: "healer2.png", D1: "melee1.png", D2: "melee2.png", D3: "ranged1.png", D4: "ranged2.png" };
const P = (deg, r) => [+(r * Math.sin(deg * Math.PI / 180)).toFixed(1), +(r * Math.cos(deg * Math.PI / 180)).toFixed(1)];
const TIME = ["1:46", "1:49", "1:52", "1:54"], NUM = ["①", "②", "③", "④"];
const EL = { thunder: "雷", fire: "火" };

/* 每個人該做什麼（給小工具的文字用） */
export function fofPlan(picks, prio = FOF_PRIO) {
  const free = prio.filter(k => !picks.includes(k));
  return { west: { tether: [picks[0], picks[2]], north: free[0], south: free[1] }, east: { tether: [picks[1], picks[3]], north: free[2], south: free[3] }, free };
}

export function fofScene(picks, els, prio = FOF_PRIO) {
  let n = 1; const id = () => n++;
  const pl = fofPlan(picks, prio);
  const MK = [["A", 0, "circle", "#f13b66"], ["1", 45, "square", "#f13b66"], ["B", 90, "circle", "#e1dc5d"], ["2", 135, "square", "#e1dc5d"], ["C", 180, "circle", "#65b3ea"], ["3", 225, "square", "#65b3ea"], ["D", 270, "circle", "#e291e6"], ["4", 315, "square", "#e291e6"]];
  const marks = () => MK.map(([nm, deg, sh, c]) => { const [x, y] = P(deg, 150); return { type: "marker", id: id(), name: nm, image: "/marker/waymark_" + nm.toLowerCase() + ".png", shape: sh, color: c, x, y, width: 34, height: 34, rotation: 0, opacity: 70 }; });
  const boss = () => ({ type: "enemy", id: id(), name: "絕命戰士", icon: "large", radius: 55, ring: "directional", rotation: 0, color: "#ff0000", opacity: 60, x: 0, y: 0 });
  const text = (t, y, size, color) => ({ type: "text", id: id(), text: t, x: 0, y, rotation: 0, style: "outline", stroke: "#000000", fontSize: size, align: "center", color, opacity: 100 });
  const line = (a, b) => ({ type: "line", id: id(), x: a[0], y: a[1], length: +Math.hypot(b[0] - a[0], b[1] - a[1]).toFixed(1), width: 3, rotation: +((Math.atan2(b[0] - a[0], b[1] - a[1]) * 180 / Math.PI + 360) % 360).toFixed(1), color: "#ffd23f", opacity: 100 });
  const cone = (to, ang, c, op) => ({ type: "cone", id: id(), x: 0, y: 0, radius: 300, coneAngle: ang, rotation: +((Math.atan2(to[0], to[1]) * 180 / Math.PI + 360) % 360).toFixed(1), color: c, opacity: op });
  const party = (k, p) => ({ type: "party", id: id(), name: k, image: "/actor/" + ICON[k], x: p[0], y: p[1], width: 30, height: 30, rotation: 0, opacity: 100 });
  /* 連線的起點：①王本體、②西北、③正北、④東北 */
  const ANC = [[0, 0], P(315, 300), P(0, 300), P(45, 300)];
  const queue = withMT => { const m = {}; prio.forEach((k, i) => { m[k] = [+((i - 3.5) * 34).toFixed(1), -112]; }); if (!withMT) m.MT = [0, 92]; return m; };
  const IN = 80, OUT = 120;
  /* 某一側目前的站位：inner＝現在要處理的連線者，outer＝另一位；補位者看這一條是火還是雷 */
  const side = (pos, sx, inner, outer, north, south, el) => {
    pos[inner] = [sx * IN, 0]; pos[outer] = [sx * OUT, 0];
    if (el === "fire") { pos[north] = [sx * (OUT + 4), 27]; pos[south] = [sx * (OUT + 4), -27]; }
    else { pos[north] = [sx * IN, 56]; pos[south] = [sx * IN, -56]; }
  };
  const W = pl.west, E = pl.east;
  const lines = (pos, live) => live.map(i => line(ANC[i], pos[picks[i]]));
  /* 處理第 i 條：火＝對貼王的人一道分攤扇形；雷＝對最近的三人（貼王的人＋南北兩人）各一道 */
  const resolve = (pos, i, inner, sd) => els[i] === "fire" ? [cone(pos[inner], 46, "#ff7a2b", 42)] : [inner, sd.north, sd.south].map(k => cone(pos[k], 30, "#7ab8ff", 32));
  const step = (pos, extra, t1, t2) => ({ objects: [...extra.filter(o => o.type === "cone"), ...marks(), boss(), ...extra.filter(o => o.type !== "cone"), ...prio.map(k => party(k, pos[k])), text(t1, 282, 21, "#ffffff"), text(t2, -282, 15, "#ffe9a8")] });
  const S = [];
  const q0 = queue(false), q1 = queue(true);
  S.push(step(q0, [], "讀條前：MT 在 A 拉王，其他人 C 點排隊", "排隊順序（西→東）：" + prio.join(" ")));
  S.push(step(q1, lines(q1, [0, 1, 2, 3]), "1:42 罪壤斷：MT 回來排隊，依序連 4 條線", "例：①" + picks[0] + " ②" + picks[1] + " ③" + picks[2] + " ④" + picks[3]));
  const p3 = {}; side(p3, -1, W.tether[0], W.tether[1], W.north, W.south, els[0]); side(p3, 1, E.tether[0], E.tether[1], E.north, E.south, els[1]);
  S.push(step(p3, lines(p3, [0, 1, 2, 3]), "就位：①③ 去西、②④ 去東", "沒連線的照優先級：前兩人去西、後兩人去東（高的站北）"));
  S.push(step(p3, [...lines(p3, [0, 1, 2, 3]), ...resolve(p3, 0, W.tether[0], W)], TIME[0] + " 第 1 條（" + EL[els[0]] + "）", els[0] === "fire" ? "火：① 和身後的人一起分攤（要 3 人）" : "雷：① 和南北兩人各吃一道扇形，不能重疊"));
  const p5 = { ...p3 }; side(p5, -1, W.tether[1], W.tether[0], W.north, W.south, els[2]);
  S.push(step(p5, lines(p5, [1, 2, 3]), "西側 ①③ 換位", "③ 貼王，① 退到外側；補位照第 3 條的火／雷站"));
  S.push(step(p5, [...lines(p5, [1, 2, 3]), ...resolve(p5, 1, E.tether[0], E)], TIME[1] + " 第 2 條（" + EL[els[1]] + "）", els[1] === "fire" ? "火：② 和身後的人一起分攤" : "雷：② 和南北兩人排一直線"));
  const p7 = { ...p5 }; side(p7, 1, E.tether[1], E.tether[0], E.north, E.south, els[3]);
  S.push(step(p7, lines(p7, [2, 3]), "東側 ②④ 換位", "④ 貼王，② 退到外側"));
  S.push(step(p7, [...lines(p7, [2, 3]), ...resolve(p7, 2, W.tether[1], W)], TIME[2] + " 第 3 條（" + EL[els[2]] + "）", els[2] === "fire" ? "火：③ 和身後的人一起分攤" : "雷：③ 和南北兩人排一直線"));
  S.push(step(p7, [...lines(p7, [3]), ...resolve(p7, 3, E.tether[1], E)], TIME[3] + " 第 4 條（" + EL[els[3]] + "）", els[3] === "fire" ? "火：④ 和身後的人一起分攤" : "雷：④ 和南北兩人排一直線"));
  return { nextId: n + 1, arena: { shape: "circle", width: 600, height: 600, padding: 120, grid: { type: "radial", angularDivs: 8, radialDivs: 1 }, ticks: { type: "radial", majorStart: 0, majorCount: 8, minorStart: 0, minorCount: 72 }, backgroundImage: "/arena/e11.svg" }, steps: S };
}
