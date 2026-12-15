// 同一功能共用一次載入。網路失敗後換 URL，避開瀏覽器的模組失敗快取。
export function lazyAction(label, load) {
  let pending, ready, attempt = 0;
  function request() {
    if (pending) return pending;
    const retry = attempt ? "&retry=" + attempt : "";
    let timer;
    const limit = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label + "載入逾時")), 15000);
    });
    pending = Promise.race([load(retry), limit])
      .then(value => ready = value)
      .catch(error => { attempt++; throw error; })
      .finally(() => { clearTimeout(timer); pending = null; });
    return pending;
  }
  return async (button, toast) => {
    if (ready) return ready;
    if (!button) {
      if (!toast) return request();
      try { return await request(); }
      catch { toast(label + "載入失敗，請再試一次"); return null; }
    }
    if (button.disabled) return null;
    const nodes = [...button.childNodes];
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    button.textContent = "載入中…";
    try {
      const result = await request();
      return button.isConnected ? result : null;
    } catch (error) {
      console.warn(label, error);
      if (button.isConnected) toast(label + "載入失敗，請再試一次");
      return null;
    } finally {
      button.replaceChildren(...nodes);
      button.removeAttribute("aria-busy");
      button.disabled = false;
    }
  };
}
