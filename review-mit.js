/* ============ 復盤紀錄：減傷分析（純函式） ============
   不用排軸：每個人自己的施放紀錄就是他的「排軸」。
   1. 從「隊員受到的傷害」找出全體 AOE：同一招在 1.5 秒內打到 OCC_MIN 人以上 → 一次「招式」，依出現順序編號（第 2 次火球…）
   2. 那一刻有哪些減傷正在生效：隊員身上的團減 buff（聖光幕簾、野戰治療陣…）、Boss 身上的 debuff（雪仇、昏亂…），
      都直接讀 FFLogs 的 buff 紀錄，不用自己算持續時間；誰放的看 buff 的來源（小仙女算學者的）
   3. 習慣：某人的某個減傷，在打到這一招的場次裡有 HABIT_RATE 以上都有 → 他的習慣；某一場沒有（而且他在場、還活著）→ 漏放
   FFLogs 欄位（2026-12 用實際 report 確認）：
     buff／debuff 事件：applybuff/refreshbuff/removebuff（debuff 是 ...debuff），abilityGameID = 1000000 + 狀態編號，sourceID 是施放者
     受到傷害事件：amount 實際傷害、absorbed 盾吸收、mitigated 格擋、multiplier 受到的傷害倍率（<1 有減傷、>1 有易傷）、tick 持續傷害
*/

import { occurrences } from "./review-evidence.js?v=3";

export const OCC_MIN = 4, OCC_GAP = 1500;
export const HABIT_RATE = 0.6, HABIT_MIN_REACHED = 4, HABIT_MIN_USED = 3;
export const MISS_WIPE_MS = 20000;
const SID = 1000000;

/* 要追蹤的減傷狀態（狀態編號，不含 1000000）。
   k：boss＝打在 Boss 身上的 debuff；party＝團員身上的 buff。n：備用名稱（FFLogs 有給名稱就用 FFLogs 的）。
   只有隊上真的有人放過才會出現，編號錯了只會「偵測不到」，不會亂指人 */
export const MIT_STATUS = {
  1193: { k: "boss", n: "雪仇" }, 1203: { k: "boss", n: "昏亂" }, 1195: { k: "boss", n: "牽制" }, 860: { k: "boss", n: "武裝解除" },
  1362: { k: "party", n: "聖光幕簾" }, 1175: { k: "party", n: "武裝戍衛" }, 1457: { k: "party", n: "原初的勇猛" }, 1894: { k: "party", n: "暗黑佈道" }, 1839: { k: "party", n: "光之心" },
  1873: { k: "party", n: "節制" }, 299: { k: "party", n: "野戰治療陣" }, 297: { k: "party", n: "鼓舞" }, 317: { k: "party", n: "異想的幻光" }, 2711: { k: "party", n: "疾風怒濤之計" },
  849: { k: "party", n: "命運之輪" }, 1892: { k: "party", n: "中間學派" }, 2618: { k: "party", n: "堅角清汁" }, 2609: { k: "party", n: "均衡預後" }, 3003: { k: "party", n: "整體論" }, 2613: { k: "party", n: "泛輸血" },
  1934: { k: "party", n: "行吟" }, 1951: { k: "party", n: "策動" }, 1826: { k: "party", n: "防守之桑巴" }, 2707: { k: "party", n: "抗死" }
};
export const MIT_IDS = Object.keys(MIT_STATUS).map(Number);
// 職能共通減傷：等級很低、每個該職能的人都有，整晚沒放才提醒（其他技能有等級同步問題，不提醒）
export const ROLE_BASIC = {
  1193: ["PLD", "WAR", "DRK", "GNB"],
  1203: ["BLM", "SMN", "RDM", "PCT"],
  1195: ["MNK", "DRG", "NIN", "SAM", "RPR", "VPR"]
};

/* ---------- 查詢 ---------- */
export function eventsArgs(fightIds, extra) {
  return `fightIDs:[${fightIds.map(Number).join(",")}],startTime:0,endTime:1e13,limit:10000,${extra}`;
}
export const buffsArgs = ids => eventsArgs(ids, `dataType:Buffs,hostilityType:Friendlies,filterExpression:"ability.id in (${MIT_IDS.map(x => x + SID).join(",")})"`);
export const debuffsArgs = ids => eventsArgs(ids, `dataType:Debuffs,hostilityType:Enemies,filterExpression:"ability.id in (${MIT_IDS.map(x => x + SID).join(",")})"`);
// 隊員受到的傷害（排除持續傷害：狀態類技能的編號都 ≥ 1000000）
export const damageTakenArgs = ids => eventsArgs(ids, `dataType:DamageTaken,hostilityType:Friendlies,filterExpression:"ability.id < 1000000"`);
// 換頁查詢：args 裡的 startTime:0 換成上一頁的 nextPageTimestamp
export async function pagedEvents(q, code, args, maxPages = 20) {
  const out = []; let start = 0;
  for (let i = 0; i < maxPages; i++) {
    const d = await q(`query($code:String){reportData{report(code:$code){events(${args.replace("startTime:0", "startTime:" + start)}){data nextPageTimestamp}}}}`, { code });
    const ev = d && d.reportData && d.reportData.report && d.reportData.report.events;
    if (!ev) break;
    out.push(...(ev.data || []));
    if (!ev.nextPageTimestamp) break;
    start = ev.nextPageTimestamp;
  }
  return out;
}

/* ---------- 整理成「每場的招式」 ---------- */
// buff／debuff 事件 → 區間 {sid 狀態, src, tgt, s, e}
export function intervals(events, fightEnd) {
  const open = new Map(), out = [];
  events.slice().sort((a, b) => a.timestamp - b.timestamp).forEach(e => {
    const sid = e.abilityGameID - SID, key = sid + "|" + e.sourceID + "|" + e.targetID;
    if (/^(apply|refresh)(buff|debuff)/.test(e.type)) { if (!open.has(key)) open.set(key, { sid, src: e.sourceID, tgt: e.targetID, s: e.timestamp }); }
    else if (/^remove(buff|debuff)$/.test(e.type)) {
      const o = open.get(key);
      out.push(o ? { ...o, e: e.timestamp } : { sid, src: e.sourceID, tgt: e.targetID, s: -Infinity, e: e.timestamp }); // 開打前就放了
      open.delete(key);
    }
  });
  open.forEach(o => out.push({ ...o, e: fightEnd }));
  return out;
}
// 受到的傷害 → 全體 AOE 招式 [{ab 技能編號, t, tg:Set 被打到的人, src:Set 來源, m 平均倍率, sh 平均盾}]
export function findOccurrences(dmg, minTargets = OCC_MIN) {
  const byAb = new Map();
  dmg.forEach(e => {
    if (e.tick || e.sourceIsFriendly || e.type !== "damage") return;
    if (!byAb.has(e.abilityGameID)) byAb.set(e.abilityGameID, []);
    byAb.get(e.abilityGameID).push(e);
  });
  const out = [];
  byAb.forEach((es, ab) => {
    es.sort((a, b) => a.timestamp - b.timestamp);
    let cur = null;
    const flush = () => { if (cur && cur.tg.size >= minTargets) out.push(cur); };
    es.forEach(e => {
      if (!cur || e.timestamp - cur.last > OCC_GAP) { flush(); cur = { ab, t: e.timestamp, last: e.timestamp, tg: new Set(), src: new Set(), ms: [], sh: [] }; }
      cur.last = e.timestamp; cur.tg.add(e.targetID); cur.src.add(e.sourceID);
      if (typeof e.multiplier === "number") cur.ms.push(e.multiplier);
      cur.sh.push(e.absorbed || 0);
    });
    flush();
  });
  out.sort((a, b) => a.t - b.t);
  const nth = new Map();
  return out.map(o => {
    const n = (nth.get(o.ab) || 0) + 1; nth.set(o.ab, n);
    const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    return { ab: o.ab, n, t: o.t, tg: o.tg, src: o.src, m: avg(o.ms), sh: avg(o.sh) };
  });
}
// 某一招當下生效的減傷：[[施放者 actor, 狀態]]
export function activeMit(oc, buffIv, debuffIv) {
  const res = new Map();
  const need = Math.max(2, Math.ceil(oc.tg.size / 3));
  const cnt = new Map();
  buffIv.forEach(v => {
    if (!oc.tg.has(v.tgt) || !(v.s <= oc.t && oc.t <= v.e)) return;
    const k = v.src + "|" + v.sid; cnt.set(k, (cnt.get(k) || new Set()).add(v.tgt));
  });
  cnt.forEach((tg, k) => { if (tg.size >= need) res.set(k, k.split("|").map(Number)); });
  const onSrc = debuffIv.filter(v => v.s <= oc.t && oc.t <= v.e && oc.src.has(v.tgt));
  (onSrc.length ? onSrc : debuffIv.filter(v => v.s <= oc.t && oc.t <= v.e)).forEach(v => res.set(v.src + "|" + v.sid, [v.src, v.sid]));
  return [...res.values()];
}

// 每個人每種減傷放了幾次（同一個人 1 秒內套到好幾個人算一次）→ [[施放者 actor, 狀態, 次數]]
export function countUses(buffEvents, debuffEvents) {
  const seen = new Set(), cnt = new Map();
  [...buffEvents, ...debuffEvents].filter(e => /^apply(buff|debuff)$/.test(e.type)).sort((a, b) => a.timestamp - b.timestamp).forEach(e => {
    const sid = e.abilityGameID - SID, k = e.sourceID + "|" + sid;
    const slot = k + "|" + Math.floor(e.timestamp / 1000);
    if (seen.has(slot) || seen.has(k + "|" + (Math.floor(e.timestamp / 1000) - 1))) return;
    seen.add(slot); cnt.set(k, (cnt.get(k) || 0) + 1);
  });
  return [...cnt].map(([k, n]) => { const [src, sid] = k.split("|").map(Number); return [src, sid, n]; });
}

/* ---------- 習慣分析（畫面用；g 是 review-core summarize 的結果，data 是存檔資料） ---------- */
export function analyzeMit(g, data) {
  const pl = data.pl || [], ab = data.ab || [], st = data.st || [], sid = data.sid || [];
  const pulls = g.pulls.filter(p => p.oc);
  if (!pulls.length) return null;
  // 先與逐場復盤共用完整順序，再套用團減樣本門檻。小火球不納入分母，也不會讓下一顆變成第一顆。
  const occ = new Map(), repeated = new Set();
  for (const p of pulls) {
    for (const o of occurrences(p, data)) {
      if (o.n > 1) repeated.add(o.skillKey);
      if (o.k < OCC_MIN) continue;
      if (!occ.has(o.key)) occ.set(o.key, { ...o, name: ab[o.a] || "?", hits: [] });
      const toks = String(o.mt || "").split(" ").filter(Boolean);
      occ.get(o.key).hits.push({ p, t: o.t, m: o.m, toks: new Set(toks) });
    }
  }
  const label = o => "P" + o.ph + " " + o.name + (repeated.has(o.skillKey) ? "（第 " + o.n + " 次）" : "");
  const alive = (p, who, t) => !p.ds.some(d => d.p === who && d.t < t);
  const present = (p, who) => !p.pp || p.pp.includes(who);
  const habits = [], misses = [], coverage = [];
  occ.forEach(o => {
    const reached = o.hits.length;
    const withMit = o.hits.filter(h => h.toks.size).length;
    const ms = o.hits.map(h => h.m).filter(x => typeof x === "number");
    coverage.push({ key: o.key, label: label(o), ph: o.ph, t: Math.min(...o.hits.map(h => h.t)), reached, withMit, mit: ms.length ? 1 - ms.reduce((a, b) => a + b, 0) / ms.length : null });
    if (reached < HABIT_MIN_REACHED) return;
    const cnt = new Map();
    o.hits.forEach(h => h.toks.forEach(k => cnt.set(k, (cnt.get(k) || 0) + 1)));
    cnt.forEach((used, tok) => {
      const [who, si] = tok.split(".").map(Number);
      const eligible = o.hits.filter(h => present(h.p, who));
      if (used < HABIT_MIN_USED || used / eligible.length < HABIT_RATE) return;
      const miss = eligible.filter(h => !h.toks.has(tok) && alive(h.p, who, h.t)).map(h => {
        const end = h.p.cause ? h.p.cause.t : h.p.d;
        const wipeIn = h.p.wipe && end >= h.t && end - h.t <= MISS_WIPE_MS ? end - h.t : null;
        return { no: h.p.no, t: h.t, wipeIn };
      });
      const hb = { who, n: (pl[who] || {}).n || "?", j: (pl[who] || {}).j || "", s: st[si] || "?", sid: sid[si], occ: label(o), ph: o.ph, used, eligible: eligible.length, miss };
      habits.push(hb);
      miss.forEach(m => misses.push({ ...m, hb }));
    });
  });
  coverage.sort((a, b) => a.ph - b.ph || a.t - b.t);
  habits.sort((a, b) => a.ph - b.ph || a.n.localeCompare(b.n));
  // 職能共通減傷（雪仇、昏亂、牽制）：整晚放了幾次（pull.us）、蓋到幾次全體 AOE
  const basic = [];
  const usedBy = new Map(), cast = new Map();
  pulls.forEach(p => (p.oc || []).forEach(o => String(o.mt || "").split(" ").filter(Boolean).forEach(tok => {
    const [who, si] = tok.split(".").map(Number); const k = who + "|" + sid[si];
    usedBy.set(k, (usedBy.get(k) || new Set()).add(p.no + ":" + o.t));
  })));
  pulls.forEach(p => String(p.us || "").split(" ").filter(Boolean).forEach(tok => {
    const [who, si, n] = tok.split(".").map(Number); const k = who + "|" + sid[si];
    cast.set(k, (cast.get(k) || 0) + n);
  }));
  const inPulls = new Map();
  pulls.forEach(p => (p.pp || []).forEach(w => inPulls.set(w, (inPulls.get(w) || 0) + 1)));
  inPulls.forEach((n, who) => {
    const j = (pl[who] || {}).j;
    Object.entries(ROLE_BASIC).forEach(([s, jobs]) => {
      if (!jobs.includes(j)) return;
      const c = (usedBy.get(who + "|" + s) || new Set()).size;
      basic.push({ who, n: pl[who].n, j, s: (MIT_STATUS[s] || {}).n || s, cnt: c, cast: cast.get(who + "|" + s) || 0, pulls: n });
    });
  });
  // 本晚重點：漏放後很快滅團 → 覆蓋率很低的全體 AOE → 職能減傷整晚沒用 → 其他漏放
  const hl = [];
  misses.filter(m => m.wipeIn != null).sort((a, b) => a.wipeIn - b.wipeIn).slice(0, 4).forEach(m =>
    hl.push({ lv: 3, txt: m.hb.n + "：" + m.hb.occ + "通常會放" + m.hb.s + "（" + m.hb.used + "/" + m.hb.eligible + " 場），第 " + m.no + " 場漏放，" + Math.round(m.wipeIn / 1000) + " 秒後滅團", no: m.no, t: m.t }));
  coverage.filter(c => c.reached >= HABIT_MIN_REACHED && c.withMit / c.reached < 0.5).slice(0, 3).forEach(c =>
    hl.push({ lv: 2, txt: c.label + "：打到 " + c.reached + " 次，只有 " + c.withMit + " 次有團減或雪仇類減傷" }));
  basic.filter(b => b.cast === 0 && b.pulls >= HABIT_MIN_REACHED).forEach(b => hl.push({ lv: 2, txt: b.n + " 整晚沒有放過" + b.s + "（打了 " + b.pulls + " 場）" }));
  basic.filter(b => b.cast > 0 && b.cnt === 0 && b.pulls >= HABIT_MIN_REACHED).forEach(b => hl.push({ lv: 1, txt: b.n + " 放了 " + b.cast + " 次" + b.s + "，但都沒有蓋到全體 AOE" }));
  const other = misses.filter(m => m.wipeIn == null);
  if (other.length) hl.push({ lv: 1, txt: "另外還有 " + other.length + " 次漏放（沒有直接造成滅團），見下方「減傷習慣」" });
  return { habits, misses, coverage, basic, highlights: hl };
}
