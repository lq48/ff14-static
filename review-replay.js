/* ============ 復盤紀錄：影片復盤與結論草稿（團員共用播放器，管理功能限總團長） ============
   對齊只需要一個數字 t0：影片 0:00 對應的真實時間（Unix 毫秒）。
   分析資料裡每場都有絕對開打時間（pull.s），所以 影片秒數 = (pull.s + 場內毫秒 − t0) / 1000，倒數和場間休息都不影響。
   t0 來源：貼上的網址帶 t0=、紀錄裡存好的、YouTube 直播開始時間（要設定 YOUTUBE_API_KEY）、手動對一次。
   上半是純函式（測試直接呼叫），下半的 mount() 才碰畫面與播放器。
*/
import * as RC from "./review-core.js?v=8";
import * as MIT from "./review-mit.js?v=6";

import * as E from "./review-evidence.js?v=4";

const VID = /^[A-Za-z0-9_-]{11}$/;
// 貼上的網址 → {v 影片代碼, t0 對齊時間或 null}；看得懂一般網址、youtu.be、直播、嵌入、工作室編輯頁，以及帶 v= 和 t0= 的影片復盤連結
export function parseVideo(input) {
  const s = String(input || "").trim();
  if (VID.test(s)) return { v: s, t0: null };
  let u; try { u = new URL(/^https?:\/\//.test(s) ? s : "https://" + s); } catch (e) { return null; }
  const host = u.hostname.replace(/^(www|m|music|studio)\./, "");
  const hash = new URLSearchParams((u.hash.split("?")[1]) || "");
  let v = null;
  if (host === "youtu.be") v = u.pathname.slice(1).split("/")[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") v = u.searchParams.get("v") || (u.pathname.match(/^\/(?:live|embed|shorts|video)\/([^/]+)/) || [])[1];
  else if (hash.get("v")) v = hash.get("v");
  if (!VID.test(v || "")) return null;
  const t0 = hash.get("t0") || "";
  return { v, t0: /^\d{12,14}$/.test(t0) ? Number(t0) : null };
}
export const videoSec = (pull, ms, t0) => (pull.s + ms - t0) / 1000;
export function fmtSec(sec) {
  const s = Math.max(0, Math.floor(sec)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), p = n => String(n).padStart(2, "0");
  return h ? h + ":" + p(m) + ":" + p(s % 60) : m + ":" + p(s % 60);
}
// 所有場次（依時間），每場附上漏放
export function buildPulls(data) {
  const out = [];
  RC.analyze(data).forEach(g => {
    const M = MIT.analyzeMit(g, data);
    g.pulls.forEach(p => out.push({ ...p, boss: g.name, misses: M ? M.misses.filter(m => m.no === p.no) : [] }));
  });
  return out.sort((a, b) => a.s - b.s);
}
// 影片目前在哪一場：開打到結束之間；在場間休息就是 null
export const pullAt = (pulls, ms) => pulls.find(p => ms >= p.s && ms <= p.s + p.d) || null;
// 一場裡可以跳的時間點：[{t, k: aoe｜miss｜death, txt}]
export function eventsOf(p, data) {
  const pl = data.pl || [], ab = data.ab || [], out = [];
  for (const o of p.hits || E.occurrences(p, data)) out.push({ t: o.t, k: "aoe", txt: o.label, o });
  (p.misses || []).forEach(m => out.push({ t: m.t, k: "miss", txt: m.hb.n + " 可能少了" + m.hb.s }));
  // 1 秒內死於同一招的併成一筆
  (p.ds || []).forEach(d => {
    const last = out[out.length - 1], n = (pl[d.p] || {}).n || "?";
    if (last && last.k === "death" && last.a === d.a && d.t - last.t <= 1000) { last.who.push(n); last.ds.push(d); last.txt = last.who.join("、") + " 倒下（" + (ab[d.a] || "?") + "）"; }
    else out.push({ t: d.t, k: "death", a: d.a, who: [n], ds: [d], txt: n + " 倒下（" + (ab[d.a] || "?") + "）" });
  });
  const ord = { aoe: 0, miss: 1, death: 2 };
  return out.sort((a, b) => a.t - b.t || ord[a.k] - ord[b.k]);
}

/* ---------- 給隊友看的結論 ---------- */
// 公開的進度摘要：只有全隊的數字，沒有個人資料
export const publicSummary = data => (data ? RC.analyze(data) : []).slice(0, 10).map(g => ({ n: String(g.name).slice(0, 60), c: g.count, k: g.kills, b: g.best ? RC.progressText(g.best).slice(0, 80) : "" }));
// 草稿：只講機制，不提人名
export function conclusionDraft(data, verdicts) {
  const G = RC.analyze(data), out = [];
  const confirmed = E.decisions(data, verdicts);
  if (confirmed) out.push("已確認主因 · " + confirmed);
  G.forEach(g => {
    if (G.length > 1) out.push("【" + g.name + "】");
    out.push("進度：打了 " + g.count + " 場，" + (g.kills ? "通關 " + g.kills + " 次！" : "最遠到 " + (g.best ? RC.progressText(g.best) : "—")));
    const mech = g.mechanics.filter(m => m.wipes > 0 && m.a !== RC.NON_DAMAGE).slice(0, 3);
    if (!confirmed && mech.length) out.push("主要卡在以下技能附近（依倒下紀錄推測）", ...mech.map(m => "・" + RC.phaseLabel(m.ph) + " " + m.a + "（" + m.wipes + " 次）"));
    const M = MIT.analyzeMit(g, data);
    if (M) {
      const by = new Map(); M.misses.forEach(m => by.set(m.hb.occ, (by.get(m.hb.occ) || new Set()).add(m.no)));
      const L = [...by].sort((a, b) => b[1].size - a[1].size).slice(0, 3).map(([k, s]) => "・" + k + "：有 " + s.size + " 場減傷沒有全部補上");
      M.coverage.filter(c => c.reached >= MIT.HABIT_MIN_REACHED && c.withMit / c.reached < 0.7).slice(0, 2).forEach(c => L.push("・" + c.label + "：" + c.reached + " 次裡有 " + (c.reached - c.withMit) + " 次沒有團減"));
      if (L.length) out.push("減傷可以加強：", ...L);
    }
  });
  return out.join("\n");
}
// 文字裡出現了哪些隊員的名字（發布前提醒）
export function namesIn(text, names) {
  const t = String(text || "").toLowerCase();
  return [...new Set(names.map(n => String(n || "").trim()).filter(n => n.length >= 2 && !/^\d+$/.test(n)))].filter(n => t.includes(n.toLowerCase()));
}

/* ---------- 播放器 ---------- */
let ytApi = null;
function loadYT() {
  if (!ytApi) ytApi = new Promise((ok, no) => {
    if (window.YT && window.YT.Player) return ok(window.YT);
    window.onYouTubeIframeAPIReady = () => ok(window.YT);
    const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => { ytApi = null; no(new Error("YouTube 播放器載入失敗，請檢查網路或擋廣告外掛")); };
    document.head.append(s);
  });
  return ytApi;
}
// YouTube 直播的實際開播時間（毫秒）；不是直播存檔回傳 null
export async function liveStart(v, key) {
  const r = await fetch("https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails&id=" + encodeURIComponent(v) + "&key=" + encodeURIComponent(key));
  if (!r.ok) throw new Error("YouTube 查詢失敗（HTTP " + r.status + "）");
  const it = ((await r.json()).items || [])[0];
  return Date.parse(((it || {}).liveStreamingDetails || {}).actualStartTime || "") || null;
}
const ERR = { 2: "影片網址不對", 5: "這部影片無法在這裡播放", 100: "找不到這部影片，可能刪除了或設成私人（「不公開」可以用，「私人」不行）", 101: "這部影片不允許嵌入，請到 YouTube 工作室打開「允許嵌入」", 150: "這部影片不允許嵌入，請到 YouTube 工作室打開「允許嵌入」", 153: "YouTube 拒絕播放（瀏覽器沒有送出來源網址，請檢查隱私外掛）" };
const LEADS = [0, 3, 5, 10, 20], LEAD_KEY = "reviewLead";

/* c：{data 分析資料, video:{v,t0}|null, marks:[{id,no,t,txt}], start:{no,at}|null, key YouTube 金鑰, esc, toast, save(patch) 存進私人資料, onPull(no,at) 換場或跳到指定事件時通知}
   回傳 {destroy, jump(no, 場內毫秒)} */
export function mount(root, c) {
  const { esc, data } = c, pulls = buildPulls(data), byNo = new Map(pulls.map(p => [p.no, p]));
  const own = c.owner === true, favorites = new Set(c.favorites || []);
  const multi = new Set(pulls.map(p => p.e)).size > 1;
  let video = c.video ? { ...c.video } : null, marks = (c.marks || []).slice(), player = null, ready = false, dead = false, gen = 0;
  let sel = byNo.get((c.start || {}).no) || pulls[0] || null, evs = [], timer = null, saveT = null, pendingJump = c.start || null, last = null;
  let lead = 5; try { const n = Number(localStorage.getItem(LEAD_KEY) ?? 5); if (LEADS.includes(n)) lead = n; } catch (e) { }
  const $ = s => root.querySelector(s);
  const aligned = () => !!(video && video.t0 != null);

  if (!sel) { root.textContent = "這份紀錄沒有可復盤的場次。"; return { destroy() {}, position: () => null }; }
  const verdicts = { ...c.verdicts };
  let selected = -1, following = true, liveIndex = -1;
  const cache = new Map(), filters = { ...c.filters }, drafts = new Map();
  let noteKey = null, lastSeek = 0;
  const keyOf = p => E.pullKey(data, p);
  const verdict = p => verdicts[keyOf(p)] || { state: "todo", reason: "" };
  const playerName = i => data.pl[i]?.n || "未知";
  const options = obj => Object.entries(obj).map(([k, v]) => '<option value="' + esc(k) + '">' + esc(v) + '</option>').join("");
  const phases = {}, mechanisms = new Map();
  for (const p of pulls) {
    p.hits = E.occurrences(p, data);
    for (let ph = 1; ph <= p.ph; ph++) phases[ph] = "到達 P" + ph;
    for (const o of p.hits) mechanisms.set(o.key, (multi ? p.boss + " · " : "") + o.label);
  }
  const mechanism = p => p.hits.find(o => o.key === filters.mech);
  const visible = () => pulls.filter(p => (!filters.phase || p.ph >= Number(filters.phase)) &&
    (!filters.state || (filters.state === "saved" ? favorites.has(keyOf(p)) :
      filters.state === "marked" ? marks.some(m => m.key === keyOf(p) || (!m.key && m.no === p.no)) : verdict(p).state === filters.state)) && (!filters.mech || mechanism(p)));

  root.innerHTML = `
  <div class="rp">
    <aside class="rp-side panel">
      <div class="rp-head"><b>場次</b><span class="hint" id="rpCount"></span></div>
      <div class="rp-filter">
        <select class="f" aria-label="階段" data-filter="phase">${options({"":"全部階段"})}${options(phases)}</select>
        <select class="f" aria-label="復盤進度" data-filter="state">${options({"":"全部場次",saved:"我的收藏",marked:"有我的筆記",...(own ? E.states : {})})}</select>
      </div>
      <select class="f" aria-label="同機制比較" data-filter="mech">${options({"":"同機制比較 · 全部"})}${options(Object.fromEntries(mechanisms))}</select>
      <p class="hint" id="rpFilterHint"></p>
      <ol class="rp-pulls" id="rpList"></ol>
    </aside>
    <section class="rp-main">
      <div class="rp-head"><strong id="rpTitle"></strong><a id="rpLogs" target="_blank" rel="noopener">開啟 FFLogs</a></div>
      ${own ? `<details id="rpSource"><summary>更換影片</summary>
        <form class="rp-url" id="rpForm"><input class="f" id="rpUrl" aria-label="YouTube 影片網址" placeholder="貼上 YouTube 影片網址" autocomplete="off"><button class="btn primary">載入影片</button></form>
      </details>` : video ? "" : '<p class="hint">本次僅有戰鬥紀錄，選取事件即可查看明細。</p>'}
      <p class="err" id="rpErr" role="alert" hidden></p>
      <div id="rpBody" hidden>
        <div class="rp-player"><div id="rpYT"></div></div>
        <div class="rp-ctl">
          <button class="btn" data-rp="prev" title="快捷鍵 P">上一場</button>
          <button class="btn" data-rp="back" title="快捷鍵 J">−5 秒</button>
          <button class="btn primary" data-rp="play" title="快捷鍵 K">播放／暫停</button>
          <button class="btn" data-rp="fwd" title="快捷鍵 L">＋5 秒</button>
          <button class="btn" data-rp="slow" aria-pressed="false">0.5×</button>
          <button class="btn" data-rp="next" title="快捷鍵 N">下一場</button>
        </div>
        ${own ? `<details id="rpSync"><summary>影片對齊<span class="hint" id="rpSt" role="status"></span></summary>
          <div id="rpAnchor" hidden>
            <p class="hint">將影片暫停在下方招式造成傷害的瞬間。這會校準整部影片。</p>
            <div class="rp-row"><b id="rpAnchorName"></b><button class="btn" data-rp="alignHit">用這次受擊對齊</button></div>
          </div>
          <p class="hint">暫停在第一下打到王的瞬間，選好該場後對齊。整部影片只要對一次。</p>
          <div class="rp-row"><select class="f" id="rpPick" aria-label="對齊場次">${pulls.map(p => '<option value="' + p.no + '">第 ' + p.no + ' 場</option>').join("")}</select><button class="btn primary" data-rp="align">用這裡對齊</button></div>
          <div class="rp-row">${[-5,-1,1,5].map(n => '<button class="btn sm" data-rp="nudge" data-n="' + n + '">' + (n < 0 ? "早 " + -n : "晚 " + n) + ' 秒</button>').join("")}
          ${c.key ? '<button class="btn" data-rp="auto">用直播開始時間對齊</button>' : ''}</div>
        </details>` : ""}
      </div>
      <div class="rp-line" id="rpLine"></div>
      <div class="rp-head"><p class="rp-key hint"><span class="k aoe"></span>受擊<span class="k miss"></span>減傷待查<span class="k death"></span>倒下</p>
      <label class="hint">事件前 <select class="f" id="rpLead">${LEADS.map(n => '<option value="' + n + '"' + (n === lead ? " selected" : "") + '>' + n + ' 秒</option>').join("")}</select></label></div>
      <div class="panel" id="rpEvidence"></div>
      <div class="panel rp-notes">
        ${own ? `<div class="rp-head"><b>本場判定</b><span id="rpSaved" class="hint" role="status">只有你看得到</span></div>
        <div class="rp-filter">
          <select class="f" id="rpState" aria-label="本場判定">${options(E.states)}</select>
          <select class="f" id="rpReason" aria-label="團滅主因">${options({"":"確認主因…",...Object.fromEntries(E.reasons.map(r => [r,r]))})}</select>
        </div>
        ` : ""}
        <div class="rp-head"><b>我的筆記</b><span class="hint" id="rpPersonal" role="status">僅自己可見</span>
          <button class="btn sm" type="button" data-rp="favorite"></button></div>
        <form class="rp-url" id="rpNoteF"><input class="f" id="rpNote" maxlength="200" aria-label="筆記" placeholder="記下這場的觀察（M）" autocomplete="off"><button class="btn">記一筆</button></form>
        <ol class="rp-evs" id="rpMarks"></ol>
      </div>
    </section>
    <aside class="panel rp-events">
      <div class="rp-head"><b>FFLogs 事件</b><output id="rpClock" class="hint"></output></div>
      <div id="rpWave"></div>
      <ol class="rp-evs" id="rpEvs"></ol>
    </aside>
  </div>`;
  for (const s of root.querySelectorAll("[data-filter]")) {
    s.value = filters[s.dataset.filter] || "";
    if (s.selectedIndex < 0) { s.value = ""; filters[s.dataset.filter] = ""; }
  }
  if (own) $("#rpSource").open = !video;
  if (own) $("#rpSource summary").textContent = video ? "更換影片" : "加入影片 · 也可以直接查看戰鬥事件";

  function row(p) {
    const o = mechanism(p), v = verdict(p);
    const count = o ? (o.opening ? o.k + " 人受擊（預計 5）" : o.k + " 人受擊") : "";
    const leadIn = p.first.length ? "首死 · " + p.first.map(d => playerName(d.p)).join("、") : "";
    const clue = p.k ? "通關" : p.cause ? (p.cause.wave ? "連鎖倒下 · " : "首死技能 · ") + data.ab[p.cause.a] : "無死亡紀錄";
    return `<li data-no="${p.no}" class="${p.no === sel.no ? 'on' : ''}">
      <button class="rp-select" data-rp="pick" data-no="${p.no}" aria-pressed="${p.no === sel.no}">
        <span class="rp-head"><b>#${p.no}　${fmtSec(p.d/1000)}</b><small>${favorites.has(keyOf(p)) ? "已收藏 " : ""}${own ? esc(E.states[v.state]) : ""}</small></span>
        ${multi ? '<span class="hint">' + esc(p.boss) + '</span>' : ''}
        ${o ? '<b class="' + (o.opening && o.k !== 5 ? 'rp-loss' : '') + '">' + count + ' · ' + E.reduction(o.m) + '</b><span class="hint">' + E.nearby(p,o) + '</span>' :
          '<span>' + esc(RC.progressText(p)) + '</span><span>' + esc(clue) + '</span><span class="hint">' + esc(leadIn) + '</span>'}
      </button>
      <div class="rp-row"><button class="go" data-rp="start" data-no="${p.no}">開打</button><button class="go" data-rp="wipe" data-no="${p.no}">${p.k ? "通關前" : "團滅前"}</button></div></li>`;
  }
  function drawList() {
    const list = visible(), L = $("#rpList");
    $("#rpCount").textContent = list.length + " / " + pulls.length + " 場";
    $("#rpFilterHint").textContent = data.v < 3 ? "舊紀錄請重新分析，以補齊受擊名單及低於 4 人的火球。" :
      filters.mech ? "依階段與受擊順序比對，含成功場次。" : "";
    L.innerHTML = list.map(row).join("") || '<li class="hint">沒有符合的場次，請調整篩選。</li>';
    const li = L.querySelector(".on");
    if (li) L.scrollTop = li.offsetTop - (L.clientHeight - li.offsetHeight) / 2;
    videoButtons();
  }
  function videoButtons() {
    for (const li of root.querySelectorAll("#rpList li[data-no]")) {
      const p = byNo.get(Number(li.dataset.no)), D = ready ? player.getDuration() : 0;
      const out = aligned() && (videoSec(p,p.d,video.t0) < 0 || (D > 0 && videoSec(p,0,video.t0) > D));
      li.classList.toggle("out", out);
      li.querySelector(".rp-row").hidden = !video;
      for (const b of li.querySelectorAll(".go")) b.disabled = !aligned() || !ready || out;
    }
  }
  const err = m => { const e = $("#rpErr"); e.textContent = m || ""; e.hidden = !m; };
  const status = m => { $("#rpSt").textContent = m ? "　" + m : ""; };
  const fail = e => { console.error(e); c.toast("儲存失敗：" + (e.code || e.message)); };
  function saveVideo() { clearTimeout(saveT); saveT = setTimeout(() => { saveT = null; c.save({ video }).catch(fail); }, 700); }
  const inRange = s => { const D = ready ? player.getDuration() : 0; return s >= 0 && !(D > 0 && s > D); };

  function drawSel(at) {
    if (noteKey) drafts.set(noteKey, $("#rpNote").value);
    noteKey = keyOf(sel);
    $("#rpNote").value = drafts.get(noteKey) || "";
    evs = eventsOf(sel, data);
    liveIndex = -1;
    const v = verdict(sel);
    drawFavorite();
    $("#rpPersonal").textContent = "僅自己可見";
    if (own) {
      $("#rpSaved").textContent = "只有你看得到";
      $("#rpState").value = v.state;
      $("#rpReason").value = v.reason || "";
      $("#rpReason").disabled = v.state === "skip";
    }
    $("#rpTitle").textContent = "第 " + sel.no + " 場 · " + fmtSec(sel.d / 1000) + " · " + RC.progressText(sel);
    const code = data.reps[sel.r]?.c;
    $("#rpLogs").hidden = !code;
    if (code) $("#rpLogs").href = "https://www.fflogs.com/reports/" + encodeURIComponent(code) + "#fight=" + Number(sel.f);
    $("#rpClock").textContent = "";
    const pc = t => Math.max(0, Math.min(100, t / sel.d * 100)).toFixed(2);
    $("#rpLine").innerHTML = evs.map((e, i) => '<button class="rp-dot ' + e.k + '" style="left:' + pc(e.t) + '%" data-rp="ev" data-i="' + i + '" title="' + esc(E.time(e.t) + " " + e.txt) + '" aria-label="' + esc(e.txt) + '" tabindex="-1"></button>').join("") + '<i id="rpHead" hidden></i>';
    $("#rpWave").textContent = sel.k ? "通關" : sel.cause?.wave ? E.time(sel.cause.t) + " 起 10 秒內倒下 " + sel.cause.n + " 人" : sel.ds.length ? "未出現連鎖倒下" : "沒有死亡紀錄";
    $("#rpEvs").innerHTML = evs.map((e, i) =>
      `<li><button class="rp-ev" data-rp="ev" data-i="${i}"><span class="k ${e.k}"></span><span class="rp-t">${E.time(e.t)}</span>
       <span>${esc(e.txt)}${e.o ? '<small>' + e.o.k + ' 人受擊 · ' + E.reduction(e.o.m) + '</small>' : ''}</span></button></li>`
    ).join("") || '<li class="hint">此場無可用事件。</li>';
    if (own) $("#rpPick").value = String(sel.no);
    drawList(); drawMarks();
    const t = at ?? mechanism(sel)?.t ?? sel.cause?.t;
    const i = t == null ? 0 : evs.findIndex(e => e.t >= t);
    inspect(i < 0 ? evs.length - 1 : i);
    c.onPull?.(sel.no, at ?? null);
  }
  function inspect(i) {
    selected = i;
    if (own) drawAnchor();
    const e = evs[i], box = $("#rpEvidence");
    root.querySelectorAll("#rpEvs button").forEach((b,j) => b.setAttribute("aria-pressed",i===j));
    const b = $('#rpEvs [data-i="' + i + '"]'), L = $("#rpEvs");
    if (b) L.scrollTop = b.offsetTop - L.clientHeight/3;
    box.hidden = !e;
    if (!e) return;
    const o = e.o;
    let h = '<div class="rp-head"><b>' + E.time(e.t) + '　' + esc(e.txt) + ' <small class="hint" id="rpVideoAt"></small></b>' +
      (o ? '<button class="go" data-rp="compare">比較同一招</button>' : '') + '</div>';
    if (o) {
      const hits = (o.w || "").split(".").filter(Boolean).map(i => playerName(Number(i)));
      const buffs = (o.mt || "").split(" ").filter(Boolean).map(pair => {
        const [src,st] = pair.split(".");
        return playerName(src) + "・" + data.st[st];
      });
      h += '<p><strong>' + o.k + ' 人受擊</strong>' + (o.opening ? '（本團預計 5 人）' : '') + '　平均' + E.reduction(o.m) +
        ' · 平均盾吸收 ' + (o.sh ?? "—") + '</p><p>' + esc(hits.join("、") || "舊紀錄請重新分析以取得受擊名單") +
        '</p><p class="hint">' + esc(buffs.join("、") || "沒有辨識到團減") + '</p><p class="hint">' + E.nearby(sel,o) + '</p>';
    } else if (e.ds) {
      h += '<p class="hint">選擇隊員回看死亡前 10 秒，時間依 FFLogs 死亡紀錄。</p>';
      h += e.ds.map((d,j) => '<button class="go" data-rp="death" data-j="' + j + '">' + esc(playerName(d.p)) + ' · ' + E.reduction(d.m) + ' · 盾吸收 ' + (d.sh ?? "—") + ' ›</button>').join("");
      h += '<div id="rpHistory"></div>';
    } else h += '<p class="hint">依過往減傷習慣推測，請確認該場安排。</p>';
    box.innerHTML = h;
    drawVideoTime();
    if (e.ds) trace(0);
  }
  function drawAnchor() {
    const o = evs[selected]?.o;
    $("#rpAnchor").hidden = !o;
    if (o) $("#rpAnchorName").textContent = "#" + sel.no + " · " + E.time(o.t) + "　" + o.label;
  }
  function drawVideoTime() {
    const el = $("#rpVideoAt"), e = evs[selected];
    if (!el || !e) return;
    const sec = aligned() ? videoSec(sel, e.t, video.t0) : null;
    el.textContent = sec == null ? "" : inRange(sec) ? "影片 " + fmtSec(sec) : "影片範圍外";
  }
  async function trace(j) {
    const p = sel, d = evs[selected].ds[j], el = $("#rpHistory");
    const key = keyOf(p) + "/" + d.p + "/" + d.t;
    const head = '<b>' + esc(playerName(d.p)) + ' · 死亡前 10 秒</b>';
    el.innerHTML = head;
    const panel = document.createElement("div");
    el.append(panel);
    if (own && !cache.has(key) && !c.connected()) {
      panel.innerHTML = '<button class="go" data-a="ffin">連結 FFLogs 讀取受傷、治療與血量</button>'; return;
    }
    panel.textContent = "讀取中…";
    try {
      if (!cache.has(key)) cache.set(key, own ? E.historyOf(data,p,d,c.query) : c.history(p,d));
      const result = await cache.get(key);
      if (dead || !panel.isConnected) return;
      if (result.unresolved) {
        panel.textContent = "無法確認這名隊員的 FFLogs 身分，未顯示這次死亡前的明細。" +
          (own ? "可重新分析 FFLogs 以補齊角色 ID。" : "");
        return;
      }
      panel.innerHTML = (result.partial ? '<p class="hint">只取得部分事件</p>' : '') +
        (result.rows.map(r => `<button class="rp-hit" data-rp="hit" data-ms="${r.t}"><span>${E.time(r.t)}</span>
          <span>${esc(r.name)}<small>${esc(r.source || "")}</small></span>
          <span class="${r.heal ? "kill" : "rp-loss"}">${r.heal ? "+" : "−"}${r.amount ?? "—"}</span>
          <small>HP ${r.hp ?? "—"}${r.heal ? "" : " · " + E.reduction(r.m) + " · 盾 " + (r.shield ?? "—")}</small></button>`).join("") || "這段沒有可用的受傷或治療紀錄。");
    } catch (e) {
      cache.delete(key); panel.textContent = e.message;
      if (own && !c.connected()) panel.insertAdjacentHTML("beforeend", '<button class="go" data-a="ffin">重新連結</button>');
    }
  }
  function pick(p, at = mechanism(p)?.t ?? p.cause?.t ?? 0) {
    sel = p; drawSel(at);
    jump(p.no, at);
  }
  function filterChanged() {
    for (const s of root.querySelectorAll("[data-filter]")) filters[s.dataset.filter] = s.value;
    const list = visible();
    if (list.length && (!list.includes(sel) || filters.mech)) pick(list.includes(sel) ? sel : list[0]);
    else drawList();
  }
  async function saveDecision() {
    const k = keyOf(sel), state = $("#rpState").value;
    let reason = $("#rpReason").value;
    if (["skip","todo"].includes(state)) reason = "";
    if (state === "done" && !reason) {
      $("#rpState").value = "check"; $("#rpReason").disabled = false;
      c.toast("請選擇主因，確認後會列入統計"); $("#rpReason").focus();
    }
    $("#rpReason").value = reason;
    $("#rpReason").disabled = state === "skip";
    const next = { state: $("#rpState").value, reason };
    verdicts[k] = next;
    drawList();
    $("#rpSaved").textContent = "儲存中…";
    try {
      await c.save({ verdicts: { ...verdicts } });
      if (!dead && keyOf(sel) === k && verdicts[k] === next) $("#rpSaved").textContent = "私人判定已儲存";
    } catch (e) { fail(e); $("#rpSaved").textContent = "儲存失敗，請重試"; }
  }
  function drawMarks() {
    const L = marks.filter(m => m.no === sel.no || !m.no).sort((a, b) => a.no - b.no || a.t - b.t);
    $("#rpMarks").innerHTML = L.map(m => '<li><button class="rp-ev" data-rp="mark" data-id="' + esc(m.id) + '"><span class="rp-t">#' + (m.no || '原場次已移除') + " " + (m.t < 0 ? "開打前" : fmtSec(m.t / 1000)) + '</span><span>' + esc(m.txt) + '</span></button><button class="btn sm" data-rp="mdel" data-id="' + esc(m.id) + '" aria-label="刪除這筆筆記">刪除</button></li>').join("");
  }
  function drawVideo() {
    $("#rpBody").hidden = !video;
    drawVideoTime();
    if (!own) { videoButtons(); return; }
    $("#rpUrl").value = video ? "https://youtu.be/" + video.v : "";
    if (!video) return;
    status(aligned() ? "已對齊" : "還沒對齊");
    if (!aligned()) $("#rpSync").open = true;
    $('[data-rp="align"]').disabled = !ready;
    $('[data-rp="alignHit"]').disabled = !ready;
    root.querySelectorAll('[data-rp="nudge"]').forEach(b => { b.disabled = !aligned(); });
    videoButtons();
  }
  function seek(p, ms, at = null) {
    c.onPull?.(p.no, at);
    if (!ready || !aligned()) { pendingJump = { no: p.no, at }; return; }
    const s = Math.max(0, videoSec(p, ms, video.t0));
    if (!inRange(s) || !inRange(videoSec(p, at ?? Math.max(ms,0),video.t0))) { following = false; player.pauseVideo(); c.toast("這個時間點不在影片範圍內"); return; }
    following = true; last = { p, ms, at }; lastSeek = Date.now();
    if (!sel || sel.no !== p.no) { sel = p; drawSel(at); }
    player.seekTo(s, true); player.playVideo();
    const r = $(".rp-player").getBoundingClientRect();
    if (r.top < 65 || r.bottom > innerHeight) $(".rp-player").scrollIntoView({ block: "start" });
  }
  const jump = (no, at) => { const p = byNo.get(Number(no)); if (p) seek(p, at == null ? 0 : Math.max(-3000, at - lead * 1000), at ?? null); };
  function resumeJump() {
    if (!pendingJump || !ready || !aligned()) return false;
    const { no, at } = pendingJump;
    pendingJump = null;
    const p = byNo.get(no);
    if (!p) return false;
    if (sel !== p) { sel = p; drawSel(at); }
    jump(no, at);
    return true;
  }
  const wipeT = p => p.cause ? p.cause.t : p.d;
  function setT0(v, msg) { video.t0 = Math.round(v); saveVideo(); drawVideo(); c.toast(msg); }
  async function auto() {
    const id = video.v; status("查詢直播開始時間…");
    try {
      const t = await liveStart(id, c.key);
      if (dead || !video || video.v !== id) return;
      if (t && !aligned()) {
        setT0(t, "已用直播開始時間對齊，可能差幾秒，可以再微調");
        resumeJump();
        return;
      }
      if (aligned()) return;
      c.toast("這部影片不是直播存檔，請手動對一次");
    } catch (e) { c.toast(e.message + "，請手動對一次"); }
    drawVideo();
  }
  async function open() {
    const my = ++gen; ready = false; err("");
    if (player) { try { player.destroy(); } catch (e) { } player = null; }
    $(".rp-player").innerHTML = '<div id="rpYT"></div>';
    drawVideo();
    if (own && !aligned() && c.key) auto();
    let YT; try { YT = await loadYT(); } catch (e) { err(e.message); return; }
    if (dead || my !== gen) return;
    player = new YT.Player("rpYT", { videoId: video.v, playerVars: { rel: 0, playsinline: 1 }, events: {
      onReady: () => { if (dead || my !== gen) return; ready = true; drawVideo(); resumeJump(); },
      onStateChange: () => { if (!dead && my === gen) drawVideo(); },
      onError: e => { if (my === gen) err(ERR[e.data] || "影片播放失敗（" + e.data + "）"); }
    } });
  }
  function tick() {
    if (!following || !ready || !aligned()) return;
    const now = video.t0 + player.getCurrentTime() * 1000, p = pullAt(pulls, now);
    // YouTube 尚在跳轉時可能短暫回傳上一場的秒數。
    if (p && p.no !== sel.no && Date.now() - lastSeek < 350) return;
    if (p && p.no !== sel.no) { sel = p; drawSel(Math.round(now - p.s)); }
    const h = $("#rpHead"); if (!h || !sel) return;
    const rel = now - sel.s; h.hidden = rel < 0 || rel > sel.d; h.style.left = Math.max(0, Math.min(100, rel / sel.d * 100)) + "%";
    $("#rpClock").textContent = h.hidden ? "場次間隔" : E.time(rel);
    let ci = -1; evs.forEach((e, i) => { if (e.t <= rel + 300) ci = i; });
    if (h.hidden) ci = -1;
    if (ci === liveIndex) return;
    liveIndex = ci;
    root.querySelectorAll("#rpEvs button").forEach((b,i) => b.classList.toggle("on", i === ci));
    const current = $("#rpEvs .on"), L = $("#rpEvs");
    if (current && !L.matches(":hover") && (current.offsetTop < L.scrollTop || current.offsetTop + current.offsetHeight > L.scrollTop + L.clientHeight))
      L.scrollTop = current.offsetTop - L.clientHeight / 3;
  }
  function step(d) {
    const list = visible(), i = list.indexOf(sel);
    const p = i >= 0 ? list[i+d] : (d > 0 ? list.find(x => x.no > sel.no) : list.reverse().find(x => x.no < sel.no));
    if (p) pick(p); else c.toast(d > 0 ? "已是最後一場" : "已是第一場");
  }
  const rel5 = d => { if (ready) player.seekTo(Math.max(0, player.getCurrentTime() + d), true); };
  const toggle = () => { if (ready) player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo(); };
  function drawFavorite() {
    const b = $('[data-rp="favorite"]'), saved = favorites.has(keyOf(sel));
    b.textContent = saved ? "取消收藏" : "收藏本場";
    b.setAttribute("aria-pressed", String(saved));
  }
  let saving = false;
  async function personal(patch, txt) {
    if (saving) return;
    saving = true;
    const k = keyOf(sel);
    $("#rpPersonal").textContent = "儲存中…";
    try {
      await c.save(patch);
      if (dead) return;
      if (patch.marks) marks = patch.marks;
      if (patch.favorites) { favorites.clear(); patch.favorites.forEach(x => favorites.add(x)); }
      drawFavorite(); drawMarks(); drawList();
      if (keyOf(sel) === k) $("#rpPersonal").textContent = "已儲存 · 僅自己可見";
    } catch (e) {
      if (dead) return;
      fail(e);
      if (keyOf(sel) === k) {
        if (txt && !$("#rpNote").value) $("#rpNote").value = txt;
        $("#rpPersonal").textContent = "儲存失敗，請重試";
      } else if (txt) drafts.set(k,txt);
    } finally { saving = false; }
  }
  async function addMark(txt) {
    const p = sel;
    const now = ready && aligned() && following ? video.t0 + player.getCurrentTime() * 1000 : p.s + (evs[selected]?.t || 0);
    if (now - p.s > p.d || now < p.s - 3000) { c.toast("請先選擇場內事件"); $("#rpNote").value = txt; return; }
    if (marks.length >= 200) { $("#rpNote").value = txt; c.toast("筆記太多了，請先刪掉一些"); return; }
    const note = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), key: keyOf(p), no: p.no, t: Math.round(now - p.s), txt };
    await personal({ marks: [...marks, note] }, txt);
  }
  function onClick(e) {
    const b = e.target.closest("[data-rp]"); if (!b || b.disabled) return;
    const a = b.dataset.rp, p = byNo.get(Number(b.dataset.no));
    if (!own && ["align","alignHit","auto","nudge"].includes(a)) return;
    if (a === "favorite") {
      const next = new Set(favorites), k = keyOf(sel);
      if (next.has(k)) next.delete(k); else next.add(k);
      personal({ favorites: [...next] });
    } else if (a === "pick") pick(p);
    else if (a === "start") { sel = p; drawSel(0); seek(p, -2000); }
    else if (a === "wipe") pick(p, wipeT(p));
    else if (a === "ev") { inspect(Number(b.dataset.i)); jump(sel.no, evs[selected].t); }
    else if (a === "compare") {
      $('[data-filter="mech"]').value = evs[selected].o.key;
      filterChanged();
    }
    else if (a === "death") trace(Number(b.dataset.j));
    else if (a === "hit") jump(sel.no, Number(b.dataset.ms));
    else if (a === "mark") { const m = marks.find(x => x.id === b.dataset.id); if (m && byNo.has(m.no)) {
      const i = evs.findIndex(e => e.t === m.t);
      if (i >= 0) inspect(i);
      seek(byNo.get(m.no), m.t - lead * 1000, m.t);
    } }
    else if (a === "mdel") personal({ marks: marks.filter(x => x.id !== b.dataset.id) });
    else if (a === "prev") step(-1); else if (a === "next") step(1);
    else if (a === "back") rel5(-5); else if (a === "fwd") rel5(5); else if (a === "play") toggle();
    else if (a === "slow") { if (!ready) return; const on = b.getAttribute("aria-pressed") !== "true"; player.setPlaybackRate(on ? 0.5 : 1); b.setAttribute("aria-pressed", on); b.classList.toggle("primary", on); }
    else if (a === "alignHit") {
      const o = evs[selected]?.o;
      if (!ready || !o) return;
      if (player.getPlayerState() !== 2) { c.toast("請先暫停在受擊的瞬間"); return; }
      // 以實際受擊畫格校準，不扣預播秒數，也不跳離使用者暫停的位置。
      pendingJump = null; following = true;
      last = { p: sel, ms: o.t, at: o.t };
      setT0(sel.s + o.t - player.getCurrentTime() * 1000, "已用第 " + sel.no + " 場的受擊時間對齊整部影片");
      c.onPull?.(sel.no, o.t);
    }
    else if (a === "align") { if (!ready) return; const q = byNo.get(Number($("#rpPick").value)); last = null; setT0(q.s - player.getCurrentTime() * 1000, "已對齊第 " + q.no + " 場");
      if (!resumeJump()) { sel = q; drawSel(); } }
    else if (a === "nudge") { setT0(video.t0 - Number(b.dataset.n) * 1000, "已微調"); if (last) seek(last.p, last.ms, last.at); }
    else if (a === "auto") auto();
  }
  function onSubmit(e) {
    e.preventDefault();
    if (e.target.id === "rpNoteF") { if (saving) return; const i = $("#rpNote"), t = i.value.trim(); if (t) { i.value = ""; addMark(t); } return; }
    if (!own) return;
    const v = parseVideo($("#rpUrl").value);
    if (!v) { err("看不懂這個網址，請貼上 YouTube 影片的網址"); return; }
    if (ready && video && v.v === video.v && v.t0 == null) return;
    $("#rpSource").open = false; $("#rpSource summary").textContent = "更換影片";
    pendingJump ??= { no: sel.no, at: evs[selected]?.t }; video = v; last = null; saveVideo(); open();
  }
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase(), f = { j: () => rel5(-5), l: () => rel5(5), k: toggle, n: () => step(1), p: () => step(-1), m: () => { if (ready) player.pauseVideo(); $("#rpNote").focus(); } }[k];
    if (f) { e.preventDefault(); f(); }
  }
  const onLead = e => {
    if (e.target.hasAttribute("data-filter")) return filterChanged();
    if (own && (e.target.id === "rpReason" || e.target.id === "rpState")) {
      if (e.target.id === "rpReason") $("#rpState").value = e.target.value ? "done" : "check";
      return saveDecision();
    }
    if (e.target.id !== "rpLead") return; lead = Number(e.target.value); try { localStorage.setItem(LEAD_KEY, lead); } catch (x) { } };
  root.addEventListener("click", onClick); root.addEventListener("submit", onSubmit); root.addEventListener("change", onLead); document.addEventListener("keydown", onKey);
  timer = setInterval(tick, 400);
  if (!visible().includes(sel)) {
    for (const s of root.querySelectorAll("[data-filter]")) filters[s.dataset.filter] = s.value = "";
  }
  drawSel(c.start?.at); drawVideo(); if (video) open();
  return {
    jump,
    pause() { if(ready)player?.pauseVideo?.(); },
    position() { return { no: sel.no, at: evs[selected]?.t, filters }; },
    destroy() {
      dead = true; clearInterval(timer); document.removeEventListener("keydown", onKey);
      root.removeEventListener("click", onClick); root.removeEventListener("submit", onSubmit); root.removeEventListener("change", onLead);
      if (saveT) { clearTimeout(saveT); c.save({ video }).catch(fail); }
      if (player) try { player.destroy(); } catch (e) { }
    }
  };
}
