// 播放器獨立於導覽列。換主題、開選單或登入重畫時，沿用同一個按鈕和音源。
const key = "enclave:music";
const day = { file: "mata-ashita", title: "また明日" };
const night = { file: "yuki-no-furu-yoru-ni", title: "雪の降る夜に" };
function scheduledTrack() {
  // 台灣時間 22:00 至翌日 06:00，不受訪客所在時區影響。
  const hour = new Date(Date.now() + 8 * 3600000).getUTCHours();
  return hour >= 22 || hour < 6 ? night : day;
}

const button = document.createElement("button");
button.type = "button";
button.className = "sb-music";
button.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+
  '<path d="M9 17V5l12-2v12M9 9l12-2"/><ellipse cx="6" cy="17" rx="3" ry="2.5"/><ellipse cx="18" cy="15" rx="3" ry="2.5"/></svg>'+
  '<span aria-hidden="true"><i></i><i></i><i></i><i></i></span>';

let audio, track, saved, mounted = false;
function isPlaying() { return !!audio && !audio.error && !audio.paused; }
function update(message) {
  const playing = isPlaying();
  const title = (playing ? track : scheduledTrack()).title;
  button.setAttribute("aria-label", "背景音樂〈" + title + "〉");
  button.setAttribute("aria-pressed", String(playing));
  button.title = message || (playing ? "暫停" : "播放") + "背景音樂 · " + title;
}
async function play() {
  const next = scheduledTrack();
  if (!audio) {
    audio = new Audio();
    // 跨時段時讓這一輪播完，沿用同一個播放器換曲。
    audio.ontimeupdate = () => {
      const repeat = track === scheduledTrack();
      if (audio.loop !== repeat) audio.loop = repeat;
    };
    audio.onended = play;
    audio.volume = 0.35;
    audio.onpause = audio.onplaying = () => update();
    audio.onerror = () => update("背景音樂載入失敗，點一下重試");
  }
  if (track !== next || audio.error) {
    track = next;
    audio.src = new URL("./audio/" + track.file + ".mp3", import.meta.url).href;
  }
  audio.loop = true;
  if (saved?.file === track.file && Number.isFinite(saved.time)) audio.currentTime = saved.time;
  saved = null;
  try {
    const started = audio.play();
    update();
    await started;
  } catch (e) {
    if (e.name !== "AbortError") update("點一下重新播放背景音樂");
  }
}
button.onclick = () => {
  if (isPlaying()) audio.pause();
  else play();
  update();
};

// 只在同一分頁交接播放位置。新分頁預設關閉，不預載音檔。
function restore() {
  saved = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
  } catch (_) {}
  if (saved?.on) play();
  else update();
}
export function mountMusic(slot) {
  slot.replaceWith(button);
  if (mounted) return;
  mounted = true;
  restore();
  button.addEventListener("focus", () => update());
  button.addEventListener("pointerenter", () => update());
  window.addEventListener("pagehide", () => {
    const state = saved || {file: track?.file, time: audio?.currentTime || 0, on: isPlaying()};
    try { sessionStorage.setItem(key, JSON.stringify(state)); } catch (_) {}
    audio?.pause();
  });
  window.addEventListener("pageshow", e => { if (e.persisted) restore(); });
  document.addEventListener("click", e => {
    if (e.target.closest('[data-a="vplay"],[data-nav="logout"]')) audio?.pause();
  }, true);
}
