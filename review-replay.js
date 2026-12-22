/* ============ 復盤紀錄：影片復盤與結論草稿（只有總團長用） ============
   對齊只需要一個數字 t0：影片 0:00 對應的真實時間（Unix 毫秒）。
   分析資料裡每場都有絕對開打時間（pull.s），所以 影片秒數 = (pull.s + 場內毫秒 − t0) / 1000，倒數和場間休息都不影響。
   t0 來源：貼上的網址帶 t0=、紀錄裡存好的、YouTube 直播開始時間（要設定 YOUTUBE_API_KEY）、手動對一次。
   上半是純函式（測試直接呼叫），下半的 mount() 才碰畫面與播放器。
*/
import * as RC from "./review-core.js?v=4";
import * as MIT from "./review-mit.js?v=2";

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
  const total = new Map(); (p.oc || []).forEach(o => total.set(o.a, Math.max(total.get(o.a) || 0, o.n)));
  (p.oc || []).forEach(o => out.push({ t: o.t, k: "aoe", txt: (ab[o.a] || "?") + (total.get(o.a) > 1 ? "（第 " + o.n + " 次）" : "") + (o.mt ? "" : "・沒有減傷") }));
  (p.misses || []).forEach(m => out.push({ t: m.t, k: "miss", txt: m.hb.n + " 漏放" + m.hb.s }));
  // 1 秒內死於同一招的併成一筆
  (p.ds || []).forEach(d => {
    const last = out[out.length - 1], n = (pl[d.p] || {}).n || "?";
    if (last && last.k === "death" && last.a === d.a && d.t - last.t <= 1000) { last.who.push(n); last.txt = last.who.join("、") + " 倒下（" + (ab[d.a] || "?") + "）"; }
    else out.push({ t: d.t, k: "death", a: d.a, who: [n], txt: n + " 倒下（" + (ab[d.a] || "?") + "）" });
  });
  const ord = { aoe: 0, miss: 1, death: 2 };
  return out.sort((a, b) => a.t - b.t || ord[a.k] - ord[b.k]);
}

/* ---------- 給隊友看的結論 ---------- */
// 公開的進度摘要：只有全隊的數字，沒有個人資料
export const publicSummary = data => (data ? RC.analyze(data) : []).slice(0, 10).map(g => ({ n: String(g.name).slice(0, 60), c: g.count, k: g.kills, b: g.best ? RC.progressText(g.best).slice(0, 80) : "" }));
// 草稿：只講機制，不提人名
export function conclusionDraft(data) {
  const G = RC.analyze(data), out = [];
  G.forEach(g => {
    if (G.length > 1) out.push("【" + g.name + "】");
    out.push("進度：打了 " + g.count + " 場，" + (g.kills ? "通關 " + g.kills + " 次！" : "最遠到 " + (g.best ? RC.progressText(g.best) : "—")));
    const mech = g.mechanics.filter(m => m.wipes > 0 && m.a !== RC.NON_DAMAGE).slice(0, 3);
    if (mech.length) out.push("主要卡在：", ...mech.map(m => "・" + RC.phaseLabel(m.ph) + " " + m.a + "（" + m.wipes + " 次）"));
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
const LEADS = [3, 5, 10, 20], LEAD_KEY = "reviewLead";

/* c：{data 分析資料, video:{v,t0}|null, marks:[{id,no,t,txt}], start:{no,at}|null, key YouTube 金鑰, esc, toast, save(patch) 存進私人資料, onPull(no) 換場次時通知}
   回傳 {destroy, jump(no, 場內毫秒)} */
export function mount(root, c) {
  const { esc, data } = c, pulls = buildPulls(data), byNo = new Map(pulls.map(p => [p.no, p]));
  const multi = new Set(pulls.map(p => p.e)).size > 1;
  let video = c.video ? { ...c.video } : null, marks = (c.marks || []).slice(), player = null, ready = false, dead = false, gen = 0;
  let sel = byNo.get((c.start || {}).no) || pulls[0] || null, evs = [], timer = null, saveT = null, pendingJump = c.start || null, last = null;
  let lead = 5; try { const n = Number(localStorage.getItem(LEAD_KEY)); if (LEADS.includes(n)) lead = n; } catch (e) { }
  const $ = s => root.querySelector(s);
  const aligned = () => !!(video && video.t0 != null);

  root.innerHTML =
    '<form class="rp-url" id="rpForm"><input class="f" id="rpUrl" aria-label="YouTube 影片網址" placeholder="貼上 YouTube 影片網址（不公開的影片也可以）" autocomplete="off"><button class="btn primary">載入影片</button></form>' +
    '<p class="err" id="rpErr" role="alert" hidden></p>' +
    '<div class="rp" id="rpBody" hidden><div class="rp-main">' +
      '<div class="rp-player"><div id="rpYT"></div></div>' +
      '<div class="rp-ctl"><button class="btn" data-rp="prev" title="快捷鍵 P">上一場</button><button class="btn" data-rp="back" title="快捷鍵 J">−5 秒</button><button class="btn" data-rp="play" title="快捷鍵 K">播放／暫停</button><button class="btn" data-rp="fwd" title="快捷鍵 L">＋5 秒</button><button class="btn" data-rp="slow" aria-pressed="false">慢動作 0.5×</button><button class="btn" data-rp="next" title="快捷鍵 N">下一場</button></div>' +
      '<div class="panel rp-now"><div class="rp-head"><strong id="rpTitle"></strong><label class="hint">跳到事件前 <select class="f" id="rpLead">' + LEADS.map(n => '<option value="' + n + '"' + (n === lead ? " selected" : "") + '>' + n + ' 秒</option>').join("") + '</select></label></div>' +
        '<div class="rp-line" id="rpLine"></div><p class="rp-key hint"><span class="k aoe"></span>全體 AOE<span class="k miss"></span>漏放<span class="k death"></span>倒下</p><ol class="rp-evs" id="rpEvs"></ol></div>' +
      '<div class="panel"><h2>我的筆記</h2><form class="rp-url" id="rpNoteF"><input class="f" id="rpNote" maxlength="200" aria-label="筆記" placeholder="記下現在看到的（快捷鍵 M）" autocomplete="off"><button class="btn">記一筆</button></form><ol class="rp-evs" id="rpMarks"></ol><p class="hint">筆記只有你看得到，寫結論時可以一次帶進去。</p></div>' +
      '<details class="panel" id="rpSync"><summary>影片對齊<span class="hint" id="rpSt" role="status"></span></summary><p class="hint" style="margin:8px 0">把影片播到某一場剛開打（第一下打到王）的瞬間，選好場次再按「用這裡對齊」。整部影片只要對一次。</p>' +
        '<div class="rp-row"><select class="f" id="rpPick" aria-label="場次">' + pulls.map(p => '<option value="' + p.no + '">第 ' + p.no + ' 場</option>').join("") + '</select><button class="btn primary" data-rp="align">用這裡對齊</button></div>' +
        '<div class="rp-row"><span class="hint">跳轉位置微調</span>' + [-5, -1, 1, 5].map(n => '<button class="btn" data-rp="nudge" data-n="' + n + '">' + (n < 0 ? "早 " + -n : "晚 " + n) + ' 秒</button>').join("") + (c.key ? '<button class="btn" data-rp="auto">用直播開始時間對齊</button>' : '') + '</div></details>' +
    '</div><aside class="panel rp-side"><h2>' + pulls.length + ' 場</h2><ol class="rp-pulls" id="rpList">' + pulls.map(row).join("") + '</ol></aside></div>';

  function row(p) {
    const cause = p.cause ? '<span class="ph">' + esc(RC.phaseLabel(p.cause.ph)) + '</span>' + esc((data.ab || [])[p.cause.a] || "?") : p.k ? "" : "沒人倒下";
    return '<li data-no="' + p.no + '"><div class="rp-ph"><b>#' + p.no + '</b><span class="muted">' + fmtSec(p.d / 1000) + '</span><span' + (p.k ? ' class="kill"' : '') + '>' + esc(RC.progressText(p)) + '</span></div>' + (multi ? '<div class="hint">' + esc(p.boss) + '</div>' : '') + (cause ? '<div class="rp-cause">' + cause + '</div>' : '') +
      '<div class="rp-row"><button class="btn sm" data-rp="start" data-no="' + p.no + '">▶ 開打</button><button class="btn sm" data-rp="wipe" data-no="' + p.no + '">▶ ' + (p.k ? "通關前" : "團滅前") + '</button>' + (p.misses.length ? '<span class="miss">漏放 ' + p.misses.length + '</span>' : '') + '</div></li>';
  }
  const err = m => { const e = $("#rpErr"); e.textContent = m || ""; e.hidden = !m; };
  const status = m => { $("#rpSt").textContent = m ? "　" + m : ""; };
  const fail = e => { console.error(e); c.toast("儲存失敗：" + (e.code || e.message)); };
  function saveVideo() { clearTimeout(saveT); saveT = setTimeout(() => { saveT = null; c.save({ video }).catch(fail); }, 700); }
  const inRange = s => { const D = ready ? player.getDuration() : 0; return s >= 0 && !(D > 0 && s > D); };

  function drawSel() {
    if (!sel) return;
    evs = eventsOf(sel, data);
    $("#rpTitle").textContent = "第 " + sel.no + " 場・" + fmtSec(sel.d / 1000) + "・" + RC.progressText(sel);
    const pc = t => Math.max(0, Math.min(100, t / sel.d * 100)).toFixed(2);
    $("#rpLine").innerHTML = evs.map((e, i) => '<button class="rp-dot ' + e.k + '" style="left:' + pc(e.t) + '%" data-rp="ev" data-i="' + i + '" title="' + esc(fmtSec(e.t / 1000) + " " + e.txt) + '" aria-label="' + esc(fmtSec(e.t / 1000) + " " + e.txt) + '" tabindex="-1"></button>').join("") + '<i id="rpHead" hidden></i>';
    $("#rpEvs").innerHTML = evs.map((e, i) => '<li><button class="rp-ev" data-rp="ev" data-i="' + i + '"><span class="k ' + e.k + '"></span><span class="rp-t">' + fmtSec(e.t / 1000) + '</span><span>' + esc(e.txt) + '</span></button></li>').join("") || '<li class="hint">這一場沒有可以跳的事件。</li>';
    root.querySelectorAll("#rpList li").forEach(li => li.classList.toggle("on", Number(li.dataset.no) === sel.no));
    const li = $('#rpList li[data-no="' + sel.no + '"]'), L = $("#rpList");
    if (li && L.scrollHeight > L.clientHeight) L.scrollTop = li.offsetTop - L.offsetTop - (L.clientHeight - li.offsetHeight) / 2;
    $("#rpPick").value = String(sel.no);
    if (c.onPull) c.onPull(sel.no);
  }
  function drawMarks() {
    const L = marks.slice().sort((a, b) => a.no - b.no || a.t - b.t);
    $("#rpMarks").innerHTML = L.map(m => '<li><button class="rp-ev" data-rp="mark" data-id="' + esc(m.id) + '"><span class="rp-t">#' + Number(m.no) + " " + (m.t < 0 ? "開打前" : fmtSec(m.t / 1000)) + '</span><span>' + esc(m.txt) + '</span></button><button class="btn sm" data-rp="mdel" data-id="' + esc(m.id) + '" aria-label="刪除這筆筆記">刪除</button></li>').join("");
  }
  function drawVideo() {
    $("#rpBody").hidden = !video;
    $("#rpUrl").value = video ? "https://youtu.be/" + video.v : "";
    if (!video) return;
    status(aligned() ? "已對齊" : "還沒對齊");
    if (!aligned()) $("#rpSync").open = true;
    $('[data-rp="align"]').disabled = !ready;
    root.querySelectorAll('[data-rp="nudge"]').forEach(b => { b.disabled = !aligned(); });
    root.querySelectorAll("#rpList li").forEach(li => {
      const p = byNo.get(Number(li.dataset.no)), out = aligned() && !inRange(videoSec(p, 0, video.t0)) && !inRange(videoSec(p, p.d, video.t0));
      li.classList.toggle("out", out); li.title = out ? "不在這部影片的範圍內" : "";
      li.querySelectorAll("button").forEach(b => { b.disabled = !aligned() || out; });
    });
  }
  function seek(p, ms) {
    if (!ready || !aligned()) { if (video && !aligned()) c.toast("請先對齊影片"); return; }
    const s = videoSec(p, ms, video.t0);
    if (!inRange(s)) { c.toast("這個時間點不在影片範圍內"); return; }
    last = { p, ms };
    if (!sel || sel.no !== p.no) { sel = p; drawSel(); }
    player.seekTo(s, true); player.playVideo();
    const r = $(".rp-player").getBoundingClientRect();
    if (r.bottom < 80 || r.top > innerHeight - 80) $(".rp-player").scrollIntoView({ block: "center" });
  }
  const jump = (no, at) => { const p = byNo.get(Number(no)); if (p) seek(p, at == null ? 0 : Math.max(-3000, at - lead * 1000)); };
  const wipeT = p => p.cause ? p.cause.t : p.d;
  function setT0(v, msg) { video.t0 = Math.round(v); saveVideo(); drawVideo(); c.toast(msg); }
  async function auto() {
    const id = video.v; status("查詢直播開始時間…");
    try {
      const t = await liveStart(id, c.key);
      if (dead || !video || video.v !== id) return;
      if (t) return setT0(t, "已用直播開始時間對齊，可能差幾秒，可以再微調");
      c.toast("這部影片不是直播存檔，請手動對一次");
    } catch (e) { c.toast(e.message + "，請手動對一次"); }
    drawVideo();
  }
  async function open() {
    const my = ++gen; ready = false; err("");
    if (player) { try { player.destroy(); } catch (e) { } player = null; }
    $(".rp-player").innerHTML = '<div id="rpYT"></div>';
    drawVideo();
    if (!aligned() && c.key) auto();
    let YT; try { YT = await loadYT(); } catch (e) { err(e.message); return; }
    if (dead || my !== gen) return;
    player = new YT.Player("rpYT", { videoId: video.v, playerVars: { rel: 0, playsinline: 1 }, events: {
      onReady: () => { if (dead || my !== gen) return; ready = true; drawVideo(); if (pendingJump && aligned()) { const j = pendingJump; pendingJump = null; jump(j.no, j.at); } },
      onStateChange: () => { if (!dead && my === gen) drawVideo(); },
      onError: e => { if (my === gen) err(ERR[e.data] || "影片播放失敗（" + e.data + "）"); }
    } });
  }
  function tick() {
    if (!ready || !aligned()) return;
    const now = video.t0 + player.getCurrentTime() * 1000, p = pullAt(pulls, now);
    if (p && (!sel || p.no !== sel.no)) { sel = p; drawSel(); }
    const h = $("#rpHead"); if (!h || !sel) return;
    const rel = now - sel.s; h.hidden = rel < 0 || rel > sel.d; h.style.left = Math.max(0, Math.min(100, rel / sel.d * 100)) + "%";
    let ci = -1; evs.forEach((e, i) => { if (e.t <= rel + 300) ci = i; });
    root.querySelectorAll("#rpEvs button").forEach((b, i) => b.classList.toggle("on", !h.hidden && i === ci));
  }
  function step(d) { const i = pulls.findIndex(p => sel && p.no === sel.no) + d; if (pulls[i]) seek(pulls[i], -2000); }
  const rel5 = d => { if (ready) player.seekTo(Math.max(0, player.getCurrentTime() + d), true); };
  const toggle = () => { if (ready) player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo(); };
  async function addMark(txt) {
    if (!ready || !aligned()) { c.toast("影片對齊後才能記筆記"); return; }
    const now = video.t0 + player.getCurrentTime() * 1000;
    const p = pullAt(pulls, now) || pulls.filter(x => x.s <= now).pop() || pulls[0];
    if (marks.length >= 200) { c.toast("筆記太多了，請先刪掉一些"); return; }
    marks.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), no: p.no, t: Math.round(now - p.s), txt });
    drawMarks(); try { await c.save({ marks }); } catch (e) { fail(e); }
  }
  function onClick(e) {
    const b = e.target.closest("[data-rp]"); if (!b || b.disabled) return;
    const a = b.dataset.rp, p = byNo.get(Number(b.dataset.no));
    if (a === "start") seek(p, -2000);
    else if (a === "wipe") jump(p.no, wipeT(p));
    else if (a === "ev") jump(sel.no, evs[Number(b.dataset.i)].t);
    else if (a === "mark") { const m = marks.find(x => x.id === b.dataset.id); if (m && byNo.has(m.no)) seek(byNo.get(m.no), m.t - lead * 1000); }
    else if (a === "mdel") { marks = marks.filter(x => x.id !== b.dataset.id); drawMarks(); c.save({ marks }).catch(fail); }
    else if (a === "prev") step(-1); else if (a === "next") step(1);
    else if (a === "back") rel5(-5); else if (a === "fwd") rel5(5); else if (a === "play") toggle();
    else if (a === "slow") { if (!ready) return; const on = b.getAttribute("aria-pressed") !== "true"; player.setPlaybackRate(on ? 0.5 : 1); b.setAttribute("aria-pressed", on); b.classList.toggle("primary", on); }
    else if (a === "align") { if (!ready) return; const q = byNo.get(Number($("#rpPick").value)); sel = q; setT0(q.s - player.getCurrentTime() * 1000, "已對齊第 " + q.no + " 場"); drawSel(); }
    else if (a === "nudge") { setT0(video.t0 - Number(b.dataset.n) * 1000, "已微調"); if (last) seek(last.p, last.ms); }
    else if (a === "auto") auto();
  }
  function onSubmit(e) {
    e.preventDefault();
    if (e.target.id === "rpNoteF") { const i = $("#rpNote"), t = i.value.trim(); if (t) { i.value = ""; addMark(t); } return; }
    const v = parseVideo($("#rpUrl").value);
    if (!v) { err("看不懂這個網址，請貼上 YouTube 影片的網址"); return; }
    if (video && v.v === video.v && v.t0 == null) return;
    video = v; last = null; saveVideo(); open();
  }
  function onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || !video) return;
    const k = e.key.toLowerCase(), f = { j: () => rel5(-5), l: () => rel5(5), k: toggle, n: () => step(1), p: () => step(-1), m: () => { if (ready) player.pauseVideo(); $("#rpNote").focus(); } }[k];
    if (f) { e.preventDefault(); f(); }
  }
  const onLead = e => { if (e.target.id !== "rpLead") return; lead = Number(e.target.value); try { localStorage.setItem(LEAD_KEY, lead); } catch (x) { } };
  root.addEventListener("click", onClick); root.addEventListener("submit", onSubmit); root.addEventListener("change", onLead); document.addEventListener("keydown", onKey);
  timer = setInterval(tick, 400);
  drawSel(); drawMarks(); drawVideo(); if (video) open();
  return {
    jump,
    destroy() {
      dead = true; clearInterval(timer); document.removeEventListener("keydown", onKey);
      root.removeEventListener("click", onClick); root.removeEventListener("submit", onSubmit); root.removeEventListener("change", onLead);
      if (saveT) { clearTimeout(saveT); c.save({ video }).catch(fail); }
      if (player) try { player.destroy(); } catch (e) { }
    }
  };
}
