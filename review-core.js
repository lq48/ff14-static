/* ============ 復盤紀錄：FFLogs 團滅分析（純函式，不碰畫面、資料庫、網路） ============
   流程：
   1. fightsQuery → FFLogs 回傳 report 的場次（fights）
   2. deathsQuery(fights) → 死亡紀錄。FFLogs 的死亡表一次最多回 200 筆，所以依場次分批（每批 DEATH_CHUNK 場），
      某一批剛好滿 200 筆就再拆成一場一批重查（needSplit）
   3. 絕巴哈這類 FFLogs 沒有分階段的副本，另外用 markerQuery 查標誌技能，自己切階段（PHASE_MARKERS）
   4. normalize(...) 把 FFLogs 的回應壓成小小的「復盤資料」存進 Firestore（字串只存一次，用編號引用）
   5. 畫面用 analyze(資料) 即時算出各種統計：之後改統計方式，舊紀錄不用重抓
   6. 另外查每場最後 60 秒打在 Boss 身上的血量（hpQuery），和減傷資料（review-mit.js）
*/
import * as MIT from "./review-mit.js?v=5";

// 這段時間內倒下這麼多人，就當成「開始團滅」
export const CASCADE_MS = 10000, CASCADE_MIN = 3;
// 同時倒下的容許誤差（旋風這類即死，FFLogs 記的時間會一樣或只差幾毫秒）
export const SAME_MS = 300;
export const DEATH_CHUNK = 12, DEATH_LIMIT = 200;
export const NON_DAMAGE = "非傷害致死";

/* ---------- 階段 ----------
   FFLogs 有分階段的副本（絕亞、絕伊甸…）直接用 phaseTransitions；
   沒有分的（絕巴哈：每場都只寫 P1）用標誌技能第一次出現的時間切：第 i 個技能出現 → 進入 P(i+2)。
   技能編號來自 cactbot 的絕巴哈時間軸：
     P2 奈爾：天地崩潰 Heavensfall 26B8（P3 會再出現，所以只認進入 P2 之後的第一次）
     P3 巴哈：第七靈災 Seventh Umbral Era 26D1
     P4 三巨頭：巴哈姆特之加護 Bahamut's Favor 26E8
     P5 金巴哈：萬億核爆 Teraflare 26E9（轉場技能，P5 從這裡算起）
   ※ P2 以後還沒用實際 report 驗證過，推過去之後要再確認 */
export const PHASE_MARKERS = {
  ucob: { match: f => f.encounterID === 1073 || /^Bahamut Prime$/i.test(f.name || ""), ids: [0x26B8, 0x26D1, 0x26E8, 0x26E9] }
};
export function markerSetOf(fight) {
  for (const [k, m] of Object.entries(PHASE_MARKERS)) if (m.match(fight)) return k;
  return null;
}

// FFLogs 的職業名稱 → 網站的職業代碼（common.js 的 JOB）
export const FFLOGS_JOB = {
  Paladin: "PLD", Warrior: "WAR", DarkKnight: "DRK", Gunbreaker: "GNB", WhiteMage: "WHM", Scholar: "SCH", Astrologian: "AST", Sage: "SGE",
  Monk: "MNK", Dragoon: "DRG", Ninja: "NIN", Samurai: "SAM", Reaper: "RPR", Viper: "VPR", Bard: "BRD", Machinist: "MCH", Dancer: "DNC",
  BlackMage: "BLM", Summoner: "SMN", RedMage: "RDM", Pictomancer: "PCT"
};
export const jobCode = t => FFLOGS_JOB[String(t || "").replace(/\s/g, "")] || "";

// FFLogs 紀錄裡沒有名稱的技能（unknown_26a7 這種）：常見的手動補上，其他顯示「未命名技能」
export const ABILITY_FIX = { 9895: "雙塔自動攻擊" };
const CJK = /[㐀-鿿]/;

/* ---------- 網址與查詢 ---------- */
export function parseReportCode(input) {
  const t = String(input || "").trim();
  const m = t.match(/reports\/([A-Za-z0-9]{16})/);
  if (m) return m[1];
  return /^[A-Za-z0-9]{16}$/.test(t) ? t : null;
}
export function parseReportCodes(text) {
  const out = [];
  String(text || "").split(/[\s,]+/).forEach(s => { const c = parseReportCode(s); if (c && !out.includes(c)) out.push(c); });
  return out;
}

export const fightsQuery = `query($code:String){reportData{report(code:$code){
  code title startTime endTime zone{name}
  fights(killType:Encounters,translate:false){id encounterID name kill lastPhase bossPercentage fightPercentage startTime endTime phaseTransitions{id startTime} friendlyPlayers}
  masterData(translate:false){abilities{gameID name} actors{id gameID name type subType petOwner}}
}}}`;
export const HP_WINDOW = 60000, HP_CHUNK = 10;
// 每場最後 60 秒隊員打出的傷害（帶目標血量 targetResources），第 i 場在 report.h{i}。
// ※ FFLogs 的 filterExpression 用 target.* 篩選會回傳 0 筆（實測），所以全部抓回來，再只看 Boss
export function hpQuery(fights) {
  const parts = fights.map((f, i) => `h${i}:events(fightIDs:[${Number(f.id)}],dataType:DamageDone,hostilityType:Friendlies,startTime:${Math.max(f.startTime, f.endTime - HP_WINDOW)},endTime:${f.endTime},includeResources:true,limit:5000){data}`);
  return `query($code:String){reportData{report(code:$code){${parts.join(" ")}}}}`;
}
// 每個 Boss 最後一次被打到時的血量 → [{id, g 遊戲內編號, n 名稱, v 剩餘%, t 時間}]
export function lastHp(events, actors) {
  const last = new Map();
  (events || []).forEach(e => {
    const a = actors.get(e.targetID), r = e.targetResources;
    if (!a || a.subType !== "Boss" || !r || !(r.maxHitPoints > 0)) return;
    if (!last.has(e.targetID) || last.get(e.targetID).timestamp <= e.timestamp) last.set(e.targetID, e);
  });
  return [...last.values()].map(e => { const a = actors.get(e.targetID) || {}; return { id: e.targetID, g: a.gameID || 0, n: a.name || "?", v: Math.round(e.targetResources.hitPoints / e.targetResources.maxHitPoints * 10000) / 100, t: e.timestamp }; });
}

// 有效場次：有 Boss、時間大於 0（進副本沒開打就重來的不算）
export const validFights = rep => ((rep && rep.fights) || []).filter(f => f.encounterID && f.endTime > f.startTime);

export function chunk(arr, n) { const out = []; for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n)); return out; }

// groups：場次編號的陣列的陣列。回傳查詢字串，第 i 批的結果在 report.d{i}
export function deathsQuery(groups) {
  const parts = groups.map((ids, i) => `d${i}:table(dataType:Deaths,fightIDs:[${ids.map(Number).join(",")}],translate:false)`);
  return `query($code:String){reportData{report(code:$code){${parts.join(" ")}}}}`;
}
export function deathEntries(report, i) {
  const t = report && report["d" + i];
  const d = t && (t.data || t);
  return (d && d.entries) || [];
}
// 某一批剛好拿到上限，可能被截掉：拆成一場一批重查（只有一場的批次就沒辦法再拆）
export const needSplit = (entries, ids) => entries.length >= DEATH_LIMIT && ids.length > 1;

export function markerQuery(fightIds, ids, start = 0) {
  return `query($code:String){reportData{report(code:$code){events(fightIDs:[${fightIds.map(Number).join(",")}],dataType:All,hostilityType:Enemies,startTime:${Number(start)},endTime:1e13,limit:10000,filterExpression:"ability.id in (${ids.map(Number).join(",")})"){data nextPageTimestamp}}}}`;
}

/* ---------- 抓一份 report（q 是查詢函式：q(查詢字串, 變數) → GraphQL data；測試時換成假的） ---------- */
export async function collect(code, q, onStep) {
  const step = s => { if (onStep) onStep(s); };
  step("讀取場次");
  const d0 = await q(fightsQuery, { code });
  const rep = d0 && d0.reportData && d0.reportData.report;
  if (!rep) throw new Error("找不到 report " + code + "，或它不是公開的");
  const fights = validFights(rep);
  const entries = [];
  step("讀取死亡紀錄（" + fights.length + " 場）");
  let groups = chunk(fights.map(f => f.id), DEATH_CHUNK);
  for (let round = 0; groups.length && round < 3; round++) {
    const d = await q(deathsQuery(groups), { code });
    const r = (d && d.reportData && d.reportData.report) || {};
    const again = [];
    groups.forEach((ids, i) => {
      const es = deathEntries(r, i);
      if (needSplit(es, ids)) again.push(...ids.map(x => [x]));
      else entries.push(...es);
    });
    groups = again;
  }
  let markers = null;
  const mf = fights.filter(f => markerSetOf(f));
  if (mf.length) {
    step("切分階段");
    const ids = PHASE_MARKERS[markerSetOf(mf[0])].ids, events = [];
    let start = 0;
    for (let page = 0; page < 10; page++) {
      const d = await q(markerQuery(mf.map(f => f.id), ids, start), { code });
      const ev = d && d.reportData && d.reportData.report && d.reportData.report.events;
      if (!ev) break;
      events.push(...(ev.data || []));
      if (!ev.nextPageTimestamp) break;
      start = ev.nextPageTimestamp;
    }
    markers = { ids, events };
  }
  // Boss 血量（每場最後 60 秒）
  const actors = ((rep.masterData && rep.masterData.actors) || []);
  const hp = {};
  if (actors.some(a => a.subType === "Boss")) {
    step("讀取 Boss 血量");
    for (const grp of chunk(fights, HP_CHUNK)) {
      const d = await q(hpQuery(grp), { code });
      const r = (d && d.reportData && d.reportData.report) || {};
      grp.forEach((f, i) => { hp[f.id] = (r["h" + i] && r["h" + i].data) || []; });
    }
  }
  // 減傷：隊員身上的團減、Boss 身上的 debuff、隊員受到的傷害
  step("讀取減傷紀錄");
  const ids = fights.map(f => f.id);
  const mit = ids.length ? {
    buffs: await MIT.pagedEvents(q, code, MIT.buffsArgs(ids)),
    debuffs: await MIT.pagedEvents(q, code, MIT.debuffsArgs(ids)),
    dmg: await MIT.pagedEvents(q, code, MIT.damageTakenArgs(ids))
  } : null;
  return { code, rep, entries, markers, hp, mit };
}

/* ---------- 壓縮成存檔用的資料 ---------- */
function killing(entry) {
  if (entry.killingBlow && entry.killingBlow.name) return entry.killingBlow;
  const ab = (entry.damage && entry.damage.abilities) || [];
  return ab.reduce((b, a) => (!b || a.total > b.total ? a : b), null);
}
// 致死那一下的傷害事件（死亡表的 events 裡和致死技能相同的最後一下；沒有就用最後一下）
export function killingEvent(entry) {
  const evs = ((entry && entry.events) || []).filter(e => e.type === "damage").sort((a, b) => a.timestamp - b.timestamp);
  const kb = entry && entry.killingBlow && entry.killingBlow.guid;
  const same = kb ? evs.filter(e => e.ability && e.ability.guid === kb) : [];
  return (same.length ? same : evs).slice(-1)[0] || null;
}
export function abilityName(ab) {
  if (!ab || !ab.name) return NON_DAMAGE;
  const n = String(ab.name);
  if (n === "attack" || n === "攻击" || n === "攻擊") return "自動攻擊";
  if (ABILITY_FIX[ab.guid]) return ABILITY_FIX[ab.guid];
  if (/^unknown_[0-9a-f]+$/i.test(n)) return "未命名技能（" + n.slice(8).toUpperCase() + "）";
  return n;
}

// 每場的階段切換時間（絕對時間，第 0 個是 P1 開始）
export function phaseStarts(fight, markers) {
  const tr = (fight.phaseTransitions || []).slice().sort((a, b) => a.startTime - b.startTime);
  if (!markers || !markers.ids) return tr.length ? tr.map(t => ({ ph: t.id, t: t.startTime })) : [{ ph: 1, t: fight.startTime }];
  const out = [{ ph: 1, t: fight.startTime }];
  const evs = (markers.events || []).filter(e => e.fight === fight.id).sort((a, b) => a.timestamp - b.timestamp);
  markers.ids.forEach((id, i) => {
    const prev = out[out.length - 1];
    if (prev.ph !== i + 1) return; // 前一個階段沒進去，後面的就不算
    const e = evs.find(x => (x.abilityGameID === id || (x.ability && x.ability.guid === id)) && x.timestamp >= prev.t);
    if (e) out.push({ ph: i + 2, t: e.timestamp });
  });
  return out;
}
export function phaseAt(starts, t) {
  let ph = starts.length ? starts[0].ph : 1;
  for (const s of starts) if (s.t <= t) ph = s.ph;
  return ph;
}

/* reports：[{code, rep, entries:[死亡紀錄…], markers:{ids, events}}]
   回傳存檔格式：
    {v:3, reps:[{c, t, s}], pl:[{n, j}], ab:[技能名], enc:{encounterID: 名稱}, st:[減傷狀態名], sid:[狀態編號],
     pulls:[{r 第幾份, f 場次, e encounterID, k 通關 0/1, ph 最後階段, mp 有自己切階段 0/1, pct 整體剩餘%, bp Boss 剩餘%, s 開打（絕對毫秒）, d 長度毫秒,
             pp:[在場的隊員], hp:[{n Boss 名稱, v 剩餘%, t}],
             ds:[{p 誰, a 技能, t 開打後毫秒, ph 階段, m 受到的傷害倍率, sh 盾吸收}],
             oc:[{a 招式, n 第幾次, t, ph, k 打到幾人, m 平均倍率, sh 平均盾, mt:"隊員.狀態 隊員.狀態"}],
             us:"隊員.狀態.次數 …"（每種減傷放了幾次）}]}
   v1 的舊紀錄沒有 pp/hp/oc、死亡沒有 m/sh，畫面要能照常顯示 */
export function normalize(reports) {
  const pl = [], plIx = new Map(), ab = [], abIx = new Map(), enc = {}, st = [], sid = [], stIx = new Map();
  const P = (n, j) => { const k = n + "|" + j; if (!plIx.has(k)) { plIx.set(k, pl.length); pl.push({ n, j }); } return plIx.get(k); };
  const A = n => { if (!abIx.has(n)) { abIx.set(n, ab.length); ab.push(n); } return abIx.get(n); };
  const pulls = [], reps = [];
  reports.forEach((R, ri) => {
    const rep = R.rep || {};
    const md = rep.masterData || {}, actors = new Map((md.actors || []).map(a => [a.id, a]));
    const abName = new Map((md.abilities || []).map(a => [a.gameID, a.name]));
    // 演員 → 隊員編號（寵物、小仙女算主人的）
    const who = id => {
      let a = actors.get(id); if (a && a.petOwner != null && actors.get(a.petOwner)) a = actors.get(a.petOwner);
      return a && a.type === "Player" && jobCode(a.subType) ? P(String(a.name), jobCode(a.subType)) : -1;
    };
    const S = id => { if (!stIx.has(id)) { stIx.set(id, st.length); sid.push(id); const n = abName.get(id + 1000000); st.push(n && CJK.test(n) ? n : (MIT.MIT_STATUS[id] || {}).n || n || String(id)); } return stIx.get(id); };
    reps.push({ c: rep.code || R.code, t: rep.title || "", s: rep.startTime || 0 });
    const fights = validFights(rep), byId = new Map(fights.map(f => [f.id, f]));
    const starts = new Map(fights.map(f => {
      const mk = markerSetOf(f) && R.markers ? R.markers : null;
      return [f.id, phaseStarts(f, mk)];
    }));
    const ds = new Map(fights.map(f => [f.id, []]));
    const seen = new Set();
    (R.entries || []).forEach(e => {
      const f = byId.get(e.fight); if (!f) return;
      const key = e.fight + "|" + e.id + "|" + e.timestamp; if (seen.has(key)) return; seen.add(key);
      const d = { p: P(String(e.name || "?"), jobCode(e.type) || String(e.type || "")), a: A(abilityName(killing(e))), t: Math.max(0, e.timestamp - f.startTime), ph: phaseAt(starts.get(f.id), e.timestamp) };
      if (Number.isInteger(e.id)) d.i = e.id; // 該 report 的 actor ID，供單次死亡回溯
      const ke = killingEvent(e);
      if (ke && typeof ke.multiplier === "number") { d.m = Math.round(ke.multiplier * 100) / 100; d.sh = ke.absorbed || 0; }
      ds.get(f.id).push(d);
    });
    // 減傷：依場次分開
    const mit = R.mit || null, byFight = k => { const m = new Map(fights.map(f => [f.id, []])); ((mit && mit[k]) || []).forEach(e => { if (m.has(e.fight)) m.get(e.fight).push(e); }); return m; };
    const bF = mit && byFight("buffs"), dF = mit && byFight("debuffs"), gF = mit && byFight("dmg");
    fights.forEach(f => {
      enc[f.encounterID] = f.name || String(f.encounterID);
      const st = starts.get(f.id), mp = !!(markerSetOf(f) && R.markers);
      const extra = {};
      if (rep.masterData) extra.pp = [...new Set((f.friendlyPlayers || []).map(who).filter(x => x >= 0))];
      if (R.hp && R.hp[f.id]) extra.hp = lastHp(R.hp[f.id], actors).map(h => ({ g: h.g, n: h.n, v: h.v, t: Math.max(0, h.t - f.startTime) }));
      if (mit) {
        const bIv = MIT.intervals(bF.get(f.id), f.endTime), dIv = MIT.intervals(dF.get(f.id), f.endTime);
        // 小於四人受擊的火球也要能比對，不改動團減習慣的樣本及順序。
        const hits = gF.get(f.id);
        const pack = o => {
          const mt = MIT.activeMit(o, bIv, dIv).map(([src, s]) => [who(src), s]).filter(x => x[0] >= 0).map(([w, s]) => w + "." + S(s));
          return { a: A(abilityName({ name: abName.get(o.ab) || "unknown_" + o.ab.toString(16), guid: o.ab })), n: o.n, t: Math.max(0, o.t - f.startTime), ph: phaseAt(st, o.t), k: o.tg.size, w: [...o.tg].map(who).filter(i => i >= 0).join("."), id: o.ab,
            m: o.m == null ? null : Math.round(o.m * 100) / 100, sh: Math.round(o.sh || 0), mt: [...new Set(mt)].join(" ") };
        };
        extra.oc = MIT.findOccurrences(hits).map(pack);
        if (markerSetOf(f) === "ucob") {
          const small = MIT.findOccurrences(hits.filter(e => e.abilityGameID === 9900), 1)
            .filter(o => o.tg.size < MIT.OCC_MIN);
          if (small.length) extra.small = small.map(pack);
        }
        extra.us = MIT.countUses(bF.get(f.id), dF.get(f.id)).map(([src, s, n]) => [who(src), s, n]).filter(x => x[0] >= 0).map(([w, s, n]) => w + "." + S(s) + "." + n).join(" ");
      }
      pulls.push({ ...extra,
        r: ri, f: f.id, e: f.encounterID, k: f.kill ? 1 : 0,
        ph: mp ? st[st.length - 1].ph : (f.lastPhase || st[st.length - 1].ph || 1), mp: mp ? 1 : 0,
        pct: typeof f.fightPercentage === "number" ? Math.round(f.fightPercentage * 100) / 100 : null,
        bp: typeof f.bossPercentage === "number" ? Math.round(f.bossPercentage * 100) / 100 : null,
        s: (rep.startTime || 0) + f.startTime, d: f.endTime - f.startTime,
        ds: ds.get(f.id).sort((a, b) => a.t - b.t)
      });
    });
  });
  pulls.sort((a, b) => a.s - b.s);
  return { v: 3, reps, pl, ab, enc, st, sid, pulls };
}

/* ---------- 統計（畫面用） ---------- */
// 第一個「10 秒內倒下 3 人以上」的那一波
export function cascade(ds) {
  for (let i = 0; i < ds.length; i++) {
    const wave = ds.filter((d, j) => j >= i && d.t - ds[i].t <= CASCADE_MS);
    if (wave.length >= CASCADE_MIN) {
      const cnt = new Map();
      wave.forEach(d => cnt.set(d.a, (cnt.get(d.a) || 0) + 1));
      const a = [...cnt].sort((x, y) => y[1] - x[1] || wave.findIndex(d => d.a === x[0]) - wave.findIndex(d => d.a === y[0]))[0][0];
      return { t: ds[i].t, ph: ds[i].ph, a, n: wave.length };
    }
  }
  return null;
}
// 團滅原因：有明顯的一波就用那波最多人中的技能；沒有就用第一個死亡；沒人倒下回傳 null（主動重來、時間到）
export function wipeCause(ds) {
  const c = cascade(ds);
  if (c) return { ph: c.ph, a: c.a, t: c.t, n: c.n, wave: true };
  return ds[0] ? { ph: ds[0].ph, a: ds[0].a, t: ds[0].t, n: 1, wave: false } : null;
}
// 首死：最早倒下的人；同時（SAME_MS 內）倒下的都算
export function firstDeaths(ds) {
  if (!ds.length) return [];
  const t0 = ds[0].t;
  return ds.filter(d => d.t - t0 <= SAME_MS);
}

export const phaseLabel = ph => "P" + (ph || 1);
/* 剩餘血量
   - 一般副本：FFLogs 的 fightPercentage（整場的剩餘百分比）
   - 自己切階段的（絕巴哈）：FFLogs 不知道有階段，fightPercentage 一律是 80 + 雙塔血量 × 0.2，沒有意義。
     停在 P1 的場次，bossPercentage 就是雙塔的血量（推到轉場會停在 0.01%）；P2 以後 bossPercentage 不是那一階段 Boss 的血量（實測第 24 場：bossPercentage 35%，奈爾實際剩 73.7%）
   新的紀錄有每場最後的 Boss 血量（hp），依階段挑那一階段的 Boss（P4 三隻都列）。 */
// 各階段的 Boss：用遊戲內編號（實測：雙塔 8159、奈爾 8161）比對，名稱當備援（FFLogs 回傳的是繁中名稱）
const TWIN = { g: [8159], re: /Twintania|雙塔/, nm: "雙塔" }, NAEL = { g: [8161], re: /Nael Deus|奈爾・神|奈爾/, nm: "奈爾" }, BAHA = { g: [], re: /Bahamut|巴哈姆特/, nm: "巴哈" };
export const PHASE_BOSS = { ucob: [[TWIN], [NAEL], [BAHA], [TWIN, NAEL, BAHA], [{ ...BAHA, nm: "金巴哈" }]] };
const isBoss = (h, b) => (h.g && b.g.includes(h.g)) || b.re.test(h.n || "");
const pctTxt = v => v.toFixed(v < 1 ? 2 : 1) + "%";
export function remaining(p) {
  if (p.k) return null;
  if (p.mp) {
    const ph = p.ph || 1, names = PHASE_BOSS.ucob[ph - 1] || [];
    if (p.hp && p.hp.length) {
      // 同一隻有好幾個（P5 金巴哈）取最後被打到的
      const pick = names.map(b => { const h = p.hp.filter(x => isBoss(x, b)).sort((a, c) => c.t - a.t)[0]; return h && { ...h, nm: b.nm }; }).filter(Boolean);
      if (pick.length) {
        const v = pick.reduce((s, h) => s + h.v, 0) / pick.length;
        return { v, txt: pick.map(h => h.nm + "剩 " + pctTxt(h.v)).join("・") };
      }
    }
    // 舊紀錄沒有 hp：P1 的 bossPercentage 就是雙塔血量
    return ph === 1 && p.bp != null ? { v: p.bp, txt: "雙塔剩 " + pctTxt(p.bp) } : null;
  }
  return p.pct == null ? null : { v: p.pct, txt: "剩 " + pctTxt(p.pct) };
}
export function progressText(p) {
  if (p.k) return "通關";
  const r = remaining(p);
  return phaseLabel(p.ph) + (r ? "・" + r.txt : "");
}

export function analyze(data) {
  const pl = data.pl || [], ab = data.ab || [], enc = data.enc || {};
  const groups = new Map();
  (data.pulls || []).forEach((p, i) => {
    if (!groups.has(p.e)) groups.set(p.e, { e: p.e, name: enc[p.e] || String(p.e), pulls: [] });
    groups.get(p.e).pulls.push({ ...p, no: i + 1 });
  });
  return [...groups.values()].map(g => summarize(g, pl, ab));
}

function summarize(g, pl, ab) {
  const pulls = g.pulls.map(p => {
    const wipe = !p.k;
    const cause = wipe ? wipeCause(p.ds) : null;
    return { ...p, wipe, cause, first: wipe ? firstDeaths(p.ds) : [] };
  });
  const wipes = pulls.filter(p => p.wipe);
  // 階段：到達幾次、在那裡滅團幾次
  const maxPh = Math.max(1, ...pulls.map(p => p.ph || 1));
  const phases = Array.from({ length: maxPh }, (_, i) => ({ ph: i + 1, reached: 0, wiped: 0 }));
  pulls.forEach(p => { for (let i = 0; i < (p.ph || 1); i++) phases[i].reached++; if (p.wipe) phases[(p.ph || 1) - 1].wiped++; });
  // 機制排行：（階段, 技能）造成幾次滅團、幾個死亡、幾次首死
  const mech = new Map();
  const M = (ph, a) => { const k = ph + "|" + a; if (!mech.has(k)) mech.set(k, { ph, a: ab[a] || "?", wipes: 0, deaths: 0, firsts: 0, mN: 0, mSum: 0, shN: 0 }); return mech.get(k); };
  wipes.forEach(p => {
    if (p.cause) M(p.cause.ph, p.cause.a).wipes++;
    p.ds.forEach(d => { const m = M(d.ph, d.a); m.deaths++; if (typeof d.m === "number") { m.mN++; m.mSum += d.m; if (d.sh > 0) m.shN++; } });
    p.first.forEach(d => M(d.ph, d.a).firsts++);
  });
  // 個人：首死次數、首死最常見的技能、滅團中的總死亡
  const per = new Map();
  const U = i => { if (!per.has(i)) per.set(i, { n: (pl[i] || {}).n || "?", j: (pl[i] || {}).j || "", firsts: 0, deaths: 0, fa: new Map(), da: new Map() }); return per.get(i); };
  wipes.forEach(p => {
    p.ds.forEach(d => { const u = U(d.p); u.deaths++; u.da.set(d.a, (u.da.get(d.a) || 0) + 1); });
    p.first.forEach(d => { const u = U(d.p); u.firsts++; u.fa.set(d.a, (u.fa.get(d.a) || 0) + 1); });
  });
  const top = m => { const e = [...m].sort((a, b) => b[1] - a[1])[0]; return e ? { a: ab[e[0]] || "?", n: e[1] } : null; };
  const players = [...per.values()].map(u => ({ n: u.n, j: u.j, firsts: u.firsts, deaths: u.deaths, topFirst: top(u.fa), topDeath: top(u.da) }))
    .sort((a, b) => b.firsts - a.firsts || b.deaths - a.deaths || a.n.localeCompare(b.n));
  const reach = p => { const r = remaining(p); return p.k ? 1e9 : (p.ph || 1) * 1000 + (100 - (r ? r.v : 100)); };
  const best = pulls.reduce((b, p) => (!b || reach(p) > reach(b) ? p : b), null);
  return {
    e: g.e, name: g.name, pulls,
    count: pulls.length, kills: pulls.length - wipes.length, wipes: wipes.length,
    deaths: wipes.reduce((n, p) => n + p.ds.length, 0),
    time: pulls.reduce((n, p) => n + (p.d || 0), 0),
    best, phases,
    mechanics: [...mech.values()].map(m => ({ ...m, mit: m.mN ? 1 - m.mSum / m.mN : null, shield: m.mN ? m.shN / m.mN : null })).sort((a, b) => b.wipes - a.wipes || b.firsts - a.firsts || b.deaths - a.deaths || a.ph - b.ph),
    players,
    selfPhased: pulls.some(p => p.mp),
    hasDeathMit: wipes.some(p => p.ds.some(d => typeof d.m === "number"))
  };
}
