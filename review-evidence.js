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

// 只在點選死亡時讀取該場 10 秒。原始事件留在這次檢視的記憶體，不寫進整晚的文件。
export async function historyOf(data, p, d, query) {
  const rep = data.reps[p.r], base = p.s - rep.s, end = base + d.t, from = Math.max(base, end - 10000);
  const scope = 'fightIDs:[' + Number(p.f) + '],startTime:' + Number(from) + ',endTime:' + Number(end + 1) + ',includeResources:true,limit:5000';
  const q = 'query($code:String){reportData{report(code:$code){masterData(translate:false){abilities{gameID name} actors{id name type subType}}' +
    'hits:events(' + scope + ',dataType:DamageTaken,hostilityType:Friendlies){data nextPageTimestamp}' +
    'heals:events(' + scope + ',dataType:Healing,hostilityType:Friendlies){data nextPageTimestamp}}}}';
  const r = (await query(q, { code: rep.c }))?.reportData?.report;
  return historyRows(data,p,d,r);
}
export function historyRows(data,p,d,r) {
  const base = p.s - data.reps[p.r].s, end = base + d.t, from = Math.max(base,end - 10000);
  if (!r?.hits || !r.heals) throw new Error("查不到這一場的傷害或治療紀錄");
  const abilities = new Map((r.masterData?.abilities || []).map(a => [a.gameID, a.name]));
  const actors = r.masterData?.actors || [], matches = actors.filter(a => a.type === "Player" && a.name === data.pl[d.p]?.n);
  const id = d.i ?? (matches.length === 1 ? matches[0].id : null);
  if (id == null) throw new Error("無法辨識隊員，請重新分析 FFLogs");
  const rows = [...(r.hits.data || []), ...(r.heals.data || [])].filter(e =>
    e.targetID === id && e.timestamp >= from && e.timestamp <= end && (e.type === "damage" || e.type === "heal")
  ).sort((a,b) => a.timestamp - b.timestamp).map(e => ({
    t: e.timestamp - base, heal: e.type === "heal", name: abilities.get(e.abilityGameID) || e.ability?.name || "技能 #" + e.abilityGameID,
    amount: e.amount, m: e.multiplier, shield: e.absorbed, hp: e.targetResources?.hitPoints,
    source: actors.find(a => a.id === e.sourceID)?.name
  }));
  return { rows, partial: !!(r.hits.nextPageTimestamp || r.heals.nextPageTimestamp) };
}
