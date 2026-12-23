// 只發布本次選定的戰鬥紀錄與同步時間，不複製 private/main、草稿或 OAuth 資料。
import { pullKey, historyRows, rosterQuery } from "./review-evidence.js?v=4";

export const historyKey = (data,p,d) => pullKey(data,p) + "/" + d.p + "/" + d.t;
export function snapshot(pv) {
  const { v = 1, reps, pl, ab, enc, st = [], sid = [], pulls } = pv.ana;
  const video = pv.video ? { v: pv.video.v, t0: pv.video.t0 } : null;
  if (video && !Number.isFinite(video.t0)) throw new Error("請先在逐場復盤對齊影片");
  return { ana: { v, reps: reps.map(({c,s}) => ({c,s})), pl, ab, enc, st, sid, pulls }, video };
}

// 同場相鄰死亡合併查詢，仍逐人截取生前十秒。批次之間不保留無關隊員的原始事件。
function windows(data, ri) {
  const out = [];
  for (const p of data.pulls) {
    if (p.r !== ri) continue;
    for (const d of p.ds) {
      const end = p.s - data.reps[ri].s + d.t, from = Math.max(p.s - data.reps[ri].s, end - 10000);
      const prev = out.at(-1);
      if (prev?.p === p && from <= prev.end && end - prev.from <= 30000) {
        prev.ds.push(d); prev.end = end;
      } else out.push({ p, ds: [d], from, end });
    }
  }
  return out;
}
export async function histories(data, query, progress) {
  const groups = data.reps.map((rep,i) => ({ rep, list: windows(data,i) }));
  const total = groups.reduce((n,g) => n + g.list.length, 0);
  let done = 0, size = 0, part = {};
  const parts = [], index = {};
  let unresolved = 0;
  for (const {rep,list} of groups) {
    let fights;
    for (let i=0; i<list.length; i+=6) {
      progress(done, total);
      const batch = list.slice(i,i+6);
      const fields = batch.map(({p,from,end},j) => {
        const scope = 'fightIDs:['+Number(p.f)+'],startTime:'+from+',endTime:'+(end+1)+',includeResources:true,limit:5000,hostilityType:Friendlies';
        return 'h'+j+':events('+scope+',dataType:DamageTaken){data nextPageTimestamp} '+
          'r'+j+':events('+scope+',dataType:Healing){data nextPageTimestamp}';
      }).join(" ");
      // 只替缺少 ID 的舊紀錄補查，每份報告最多一次，沿用現有批次。
      const needRoster = !fights && batch.some(w => w.ds.some(d => !Number.isInteger(d.i)));
      const q = 'query($code:String){reportData{report(code:$code){masterData(translate:false){abilities{gameID name} actors{id name type subType}} '+(needRoster ? rosterQuery : '')+fields+'}}}';
      const r = (await query(q,{code:rep.c}))?.reportData?.report;
      if (needRoster) fights = r?.fights || [];
      for (const [j,{p,ds}] of batch.entries()) {
        const result = { fights, masterData:r?.masterData, hits:r?.["h"+j], heals:r?.["r"+j] };
        for (const d of ds) {
          const k = historyKey(data,p,d), h = historyRows(data,p,d,result);
          if (h.unresolved) unresolved++;
          const n = new TextEncoder().encode(JSON.stringify(h)).length + k.length + 8;
          if (n > 600000) throw new Error("單筆死亡明細過大，請拆分紀錄");
          if (size+n > 600000) { parts.push(JSON.stringify(part)); size=0; part={}; }
          index[k] = parts.length; part[k] = h; size += n;
        }
      }
      done += batch.length;
    }
  }
  if (size) parts.push(JSON.stringify(part));
  if (parts.length > 12) throw new Error("死亡明細過多，請拆成多筆復盤");
  return { parts, index, unresolved };
}
