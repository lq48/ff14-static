/* 絕伊甸 P1「罪壤斷」站位圖產生器（攻略的連線小工具與減傷軸的範例圖共用）
   規則：讀條前 MT 在 A 拉王、其他人在 C 點照優先級排隊；讀條後 MT 回來排隊。
   ①③ 去西側（D）、②④ 去東側（B）；①② 貼王的目標圈，③④ 站在外側。
   沒被連的 4 人照優先級：前兩人去西、後兩人去東；兩人中優先級高的站北、低的站南。
   連線一條一條連，被連到的人直接走到自己的位置（MT 被連第 1 條就不用回來排隊）；四條都確定後，補位的人同時出發。
   雷：從貼王那個人的位置，對最近三人（南北兩位補位＋身後那位）各一道 120° 扇形（一樣大、打到場邊）；火：對身後一道約 90° 的分攤扇形（打到場邊），身後三人疊在一起。
   第 1 條處理完和第 3 條換位，換位的同時處理第 2 條，以此類推。 */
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
  /* 連線的起點：①王本體、②西北、③正北、④東北；雷線藍、火線紅 */
  const ANC = [[0, 0], P(315, 300), P(0, 300), P(45, 300)];
  const COL = { thunder: "#4f8dff", fire: "#ff4a3d" };
  const tline = (i, pos) => ({ ...line(ANC[i], pos[picks[i]]), color: COL[els[i]] });
  const queue = () => { const m = {}; prio.forEach((k, i) => { m[k] = [+((i - 3.5) * 34).toFixed(1), -112]; }); return m; };
  const IN = 80, OUT = 122;
  /* 某一側：inner＝現在要處理的連線者（貼王），outer＝另一位；補位者看這一條是火還是雷
     雷：補位者站 inner 的南北，和 outer 一起圍著 inner（三人各吃一道 120° 扇形，剛好不重疊）
     火：補位者和 outer 疊在一起，站在 inner 身後分攤 */
  const sidePos = (pos, sx, inner, outer, north, south, el) => {
    pos[inner] = [sx * IN, 0]; pos[outer] = [sx * OUT, 0];
    /* 火：三人排成小三角形（身後那位在前、兩位補位在後），看起來就是疊在一起分攤 */
    if (el === "fire") { pos[north] = [sx * (OUT + 28), 18]; pos[south] = [sx * (OUT + 28), -18]; }
    else { pos[north] = [sx * IN, 56]; pos[south] = [sx * IN, -56]; }
  };
  const W = pl.west, E = pl.east;
  const spot = i => [(i % 2 ? 1 : -1) * (i < 2 ? IN : OUT), 0];
  /* 處理第 i 條：從貼王那個人的位置發出 → 雷：對最近三人各一道 120° 扇形；火：對身後的人一道分攤扇形 */
  const resolve = (pos, i, sd) => {
    const me = pos[picks[i]], sx = Math.sign(me[0]);
    const cone2 = (to, ang, c, op, r) => ({ type: "cone", id: id(), x: me[0], y: me[1], radius: r, coneAngle: ang, rotation: +((Math.atan2(to[0] - me[0], to[1] - me[1]) * 180 / Math.PI + 360) % 360).toFixed(1), color: c, opacity: op });
    if (els[i] === "fire") return [cone2([me[0] + sx * 100, me[1]], 90, COL.fire, 34, 420)];
    return [sd.north, sd.south, sd.tether.find(k => k !== picks[i])].map(k => cone2(pos[k], 120, COL.thunder, 24, 420));
  };
  const step = (pos, extra, t1, t2) => ({ objects: [...extra.filter(o => o.type === "cone"), ...marks(), boss(), ...extra.filter(o => o.type !== "cone"), ...prio.map(k => party(k, pos[k])), text(t1, 282, 21, "#ffffff"), text(t2, -282, 15, "#ffe9a8")] });
  const S = [], live = (pos, ks) => ks.map(i => tline(i, pos));
  /* 1 讀條前 */
  const p0 = queue(); p0.MT = [0, 92];
  S.push(step(p0, [], "讀條前：MT 在 A 拉王，其他人 C 點排隊", "排隊順序（西→東）：" + prio.join(" ")));
  /* 2～5 依序連線：被連到的人直接走到自己的位置；MT 沒被連第 1 條的話先回來排隊 */
  let p = { ...p0 };
  if (picks[0] !== "MT") p.MT = queue().MT;
  for (let i = 0; i < 4; i++) {
    p = { ...p }; p[picks[i]] = spot(i);
    const from = ["王本體", "西北", "正北", "東北"][i], to = ["西側貼王", "東側貼王", "西側外側", "東側外側"][i];
    S.push(step(p, live(p, [...Array(i + 1).keys()]), (i ? "" : "1:42 罪壤斷：") + "第 " + (i + 1) + " 條連線（" + EL[els[i]] + "）→ " + picks[i], "從" + from + "連過來，" + NUM[i] + " 直接走到" + to + (i === 0 && picks[0] !== "MT" ? "；MT 回來排隊" : "")));
  }
  /* 6 四條都確定後，補位的人同時出發，照第 1、2 條的火／雷站好 */
  const q = { ...p }; sidePos(q, -1, W.tether[0], W.tether[1], W.north, W.south, els[0]); sidePos(q, 1, E.tether[0], E.tether[1], E.north, E.south, els[1]);
  S.push(step(q, live(q, [0, 1, 2, 3]), "補位：沒連線的 4 人同時出發", "優先級前兩人去西、後兩人去東；高的站北。雷站南北，火站到身後"));
  /* 7 1:46 第 1 條 */
  S.push(step(q, [...live(q, [0, 1, 2, 3]), ...resolve(q, 0, W)], TIME[0] + " 第 1 條（" + EL[els[0]] + "）", els[0] === "fire" ? "火：① 對身後三人分攤" : "雷：從 ① 對南北和身後三人各一道 120° 扇形"));
  /* 8 1:49 第 2 條＋西側 ①③ 換位 */
  const r = { ...q }; sidePos(r, -1, W.tether[1], W.tether[0], W.north, W.south, els[2]);
  S.push(step(r, [...live(r, [1, 2, 3]), ...resolve(r, 1, E)], TIME[1] + " 第 2 條（" + EL[els[1]] + "）＋西側 ①③ 換位", "③ 貼王、① 退到外側，補位照第 3 條的火／雷站"));
  /* 9 1:52 第 3 條＋東側 ②④ 換位 */
  const u = { ...r }; sidePos(u, 1, E.tether[1], E.tether[0], E.north, E.south, els[3]);
  S.push(step(u, [...live(u, [2, 3]), ...resolve(u, 2, W)], TIME[2] + " 第 3 條（" + EL[els[2]] + "）＋東側 ②④ 換位", "④ 貼王、② 退到外側，補位照第 4 條的火／雷站"));
  /* 10 1:54 第 4 條 */
  S.push(step(u, [...live(u, [3]), ...resolve(u, 3, E)], TIME[3] + " 第 4 條（" + EL[els[3]] + "）", els[3] === "fire" ? "火：④ 對身後三人分攤" : "雷：從 ④ 對南北和身後三人各一道 120° 扇形"));
  return { nextId: n + 1, arena: { shape: "circle", width: 600, height: 600, padding: 120, grid: { type: "radial", angularDivs: 8, radialDivs: 1 }, ticks: { type: "radial", majorStart: 0, majorCount: 8, minorStart: 0, minorCount: 72 }, backgroundImage: "/arena/e11.svg" }, steps: S };
}
