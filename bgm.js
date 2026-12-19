// 播放器獨立於導覽列。換主題、開選單或登入重畫時，沿用同一個按鈕和音源。
const key = "enclave:music:mata-ashita";
const button = document.createElement("button");
button.type = "button";
button.className = "sb-music";
button.setAttribute("aria-label", "背景音樂〈また明日〉");
button.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+
  '<path d="M9 17V5l12-2v12M9 9l12-2"/><ellipse cx="6" cy="17" rx="3" ry="2.5"/><ellipse cx="18" cy="15" rx="3" ry="2.5"/></svg>'+
  '<span aria-hidden="true"><i></i><i></i><i></i><i></i></span>';

let audio, position = 0, mounted = false;
function isPlaying() { return !!audio && !audio.error && !audio.paused; }
function update(message) {
  const playing = isPlaying();
  button.setAttribute("aria-pressed", String(playing));
  button.title = message || (playing ? "暫停" : "播放") + "背景音樂 · また明日";
}
async function play() {
  if (!audio || audio.error) {
    audio = new Audio(new URL("./audio/mata-ashita.mp3", import.meta.url).href);
    audio.loop = true;
    audio.volume = 0.35;
    audio.onpause = audio.onplaying = () => update();
    audio.onerror = () => update("背景音樂載入失敗，點一下重試");
  }
  if (position > 0) audio.currentTime = position;
  position = 0;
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
  let saved;
  try {
    saved = JSON.parse(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
  } catch (_) {}
  if (Number.isFinite(saved?.time)) position = saved.time;
  if (saved?.on) play();
  else update();
}
export function mountMusic(slot) {
  slot.replaceWith(button);
  if (mounted) return;
  mounted = true;
  restore();
  window.addEventListener("pagehide", () => {
    const state = {time: position || audio?.currentTime || 0, on: isPlaying()};
    try { sessionStorage.setItem(key, JSON.stringify(state)); } catch (_) {}
    audio?.pause();
  });
  window.addEventListener("pageshow", e => { if (e.persisted) restore(); });
  document.addEventListener("click", e => {
    if (e.target.closest('[data-a="vplay"],[data-nav="logout"]')) audio?.pause();
  }, true);
}
