import { jobCode } from "./review-jobs.js?v=1";

// 場號只是畫面上的排序。同份 report 重新分析、插入別晚的 report 都不應搬錯標記。
export const pullKey = (data, p) => (data.reps[p.r]?.c || p.s) + "_" + p.f;
export const states = { todo: "尚未復盤", check: "待確認", done: "已確認", skip: "主動重來／略過" };
export const reasons = ["跑位", "分攤人數", "減傷安排", "治療銜接", "點名處理", "其他"];
export function decisions(data, verdicts) {
  const counts = new Map();
  for (const p of data.pulls) {
    const v = verdicts?.[pullKey(data, p)];
    if (v?.state === "done" && reasons.includes(v.reason)) counts.set(v.reason, (counts.get(v.reason) || 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).map(([r, n]) => r + " " + n + " 場").join("、");
}
export function reindexMarks(marks, prev, next) {
  if (!prev) return marks;
  const numbers = new Map(next.pulls.map((p, i) => [pullKey(next, p), i + 1]));
  return marks.map(m => {
    const p = prev.pulls[m.no - 1], key = m.key || (p && pullKey(prev, p));
    return key ? { ...m, key, no: numbers.get(key) || 0 } : m;
  });
}
export function occurrences(p, data) {
  const seen = new Map();
  return [...(p.oc || []), ...(p.small || [])].sort((a, b) => a.t - b.t).map(o => {
    const name = data.ab?.[o.a] || "未知招式";
    // v2 只有顯示名稱索引。階段必須入鍵，否則雙塔的 9900 與奈爾的 9925 都會變成同一顆「火球」。
    const key = [p.e, o.ph, o.id == null ? "a" + o.a : "id" + o.id].join("/");
    let nth = (seen.get(key) || 0) + 1;
    // 絕巴哈開場兩顆火球約 17s、37s，舊檔漏記第一顆時仍能比到第二顆。
    const opening = p.mp && o.ph === 1 && (o.id === 9900 || (!o.id && name === "火球"));
    if (opening && o.t > 27000) nth = Math.max(nth, o.t < 55000 ? 2 : 3);
    seen.set(key, nth);
    return { ...o, n: nth, skillKey: key, key: key + "/" + nth, label: "P" + o.ph + " " + name + " · 第 " + nth + " 次", opening: opening && nth <= 2 };
  });
}
export function nearby(p, o) {
  const before = p.ds.filter(d => d.t < o.t && d.t >= o.t - 5000).length;
  const after = p.ds.filter(d => d.t >= o.t && d.t <= o.t + 5000).length;
  return (before ? "前 5 秒倒 " + before + " 人 · " : "") + (after ? "後 5 秒倒 " + after + " 人" : "後 5 秒無人倒下");
}
export function time(ms) {
  const cs = Math.floor(Math.max(ms, 0) / 10);
  return Math.floor(cs / 6000) + ":" + String(Math.floor(cs / 100) % 60).padStart(2, "0") + "." + String(cs % 100).padStart(2, "0");
}
export const reduction = m => m == null ? "減傷未知" : (m > 1 ? "易傷 " : "減傷 ") + Math.round(Math.abs(1 - m) * 100) + "%";

// 舊復盤沒有每次死亡的 actor ID。同一角色換職或進本前可能有多筆同名 actor。
// 限定該場出戰名單及已知職業，只採用唯一符合的人，不依受傷筆數或陣列順序猜測。
export const rosterQuery = " fights(killType:Encounters,translate:false){id friendlyPlayers} ";
function deathActor(data, p, d, actors, fights) {
  if (Number.isInteger(d.i)) return d.i;
  const person = data.pl[d.p];
  if (!person?.n || person.n === "?") return null;
  const roster = fights?.find(f => f.id === p.f)?.friendlyPlayers;
  const expected = jobCode(person.j) || person.j;
  let matches = actors.filter(a => a.type === "Player" && a.name === person.n &&
    Number.isInteger(a.id) && (!Array.isArray(roster) || roster.includes(a.id)));
  if (expected && expected !== "Unknown") {
    matches = matches.filter(a => (jobCode(a.subType) || a.subType) === expected);
  }
  return matches.length === 1 ? matches[0].id : null;
}

// 團長點選單次死亡時即時讀取。團隊發布則共用下方的篩選邏輯。
export async function historyOf(data, p, d, query) {
  const rep = data.reps[p.r], base = p.s - rep.s, end = base + d.t, from = Math.max(base, end - 10000);
  const scope = 'fightIDs:[' + Number(p.f) + '],startTime:' + Number(from) + ',endTime:' + Number(end + 1) + ',includeResources:true,limit:5000';
  const q = 'query($code:String){reportData{report(code:$code){masterData(translate:false){abilities{gameID name} actors{id name type subType}}' +
    (Number.isInteger(d.i) ? '' : rosterQuery) +
    'hits:events(' + scope + ',dataType:DamageTaken,hostilityType:Friendlies){data nextPageTimestamp}' +
    'heals:events(' + scope + ',dataType:Healing,hostilityType:Friendlies){data nextPageTimestamp}}}}';
  const r = (await query(q, { code: rep.c }))?.reportData?.report;
  return historyRows(data,p,d,r);
}
export function historyRows(data,p,d,r) {
  const base = p.s - data.reps[p.r].s, end = base + d.t, from = Math.max(base,end - 10000);
  if (!r?.hits || !r.heals) throw new Error("查不到這一場的傷害或治療紀錄");
  const abilities = new Map((r.masterData?.abilities || []).map(a => [a.gameID, a.name]));
  const actors = r.masterData?.actors || [];
  const id = deathActor(data, p, d, actors, r.fights);
  if (id == null) return { rows: [], unresolved: true };
  const rows = [...(r.hits.data || []), ...(r.heals.data || [])].filter(e =>
    e.targetID === id && e.timestamp >= from && e.timestamp <= end && (e.type === "damage" || e.type === "heal")
  ).sort((a,b) => a.timestamp - b.timestamp).map(e => ({
    t: e.timestamp - base, heal: e.type === "heal", name: abilities.get(e.abilityGameID) || e.ability?.name || "技能 #" + e.abilityGameID,
    amount: e.amount, m: e.multiplier, shield: e.absorbed, hp: e.targetResources?.hitPoints,
    source: actors.find(a => a.id === e.sourceID)?.name
  }));
  return { rows, partial: !!(r.hits.nextPageTimestamp || r.heals.nextPageTimestamp) };
}
