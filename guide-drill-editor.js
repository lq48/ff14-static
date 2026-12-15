// 只在作者操作 JSON 工具時載入。預覽與確認共用同一份檢查通過的資料。
export async function exportJSON(src, data, action, toast) {
  const text = JSON.stringify(data, null, 2) + "\n";
  if (action === "copy") {
    await navigator.clipboard.writeText(text);
    toast("已複製演練 JSON");
    return;
  }
  const a = document.createElement("a");
  a.download = src + ".json";
  a.href = URL.createObjectURL(new Blob([text], {type:"application/json;charset=utf-8"}));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const clock = seconds => {
  const t = Math.abs(seconds);
  const mm = String(Math.floor(t / 60)).padStart(2, "0");
  const ss = String(Math.floor(t % 60)).padStart(2, "0");
  const fraction = String(t).split(".")[1];
  return (seconds < 0 ? "−" : "") + mm + ":" + ss + (fraction ? "." + fraction : "");
};

export function importDialog(name, inspect, preview, apply) {
  const dialog = document.createElement("dialog");
  dialog.className = "g-dialog drill-import";
  dialog.setAttribute("aria-labelledby", "drill-heading");
  dialog.innerHTML = `
    <header>
      <div><small></small><h2 id="drill-heading">匯入演練 JSON</h2></div>
      <button type="button" aria-label="關閉匯入" class="btn" data-close>取消</button>
    </header>
    <div class="drill-cols">
      <section>
        <div class="drill-source">
          <label for="drill-raw">貼上 JSON</label>
          <button class="btn" data-pick>選擇檔案</button>
          <input hidden type="file" accept=".json,application/json">
        </div>
        <textarea id="drill-raw" class="f" spellcheck="false" autocapitalize="off"
          placeholder="把修改後的完整 JSON 貼在這裡，或選擇 .json 檔案。"></textarea>
      </section>
      <section class="drill-summary" aria-live="polite">
        <div class="drill-state" role="status"></div>
        <dl hidden></dl>
        <ol hidden></ol>
        <p></p>
      </section>
    </div>
    <footer>
      <span>確認匯入只會更新草稿。儲存攻略後，團員才會看到變更。</span>
      <button class="btn" data-preview disabled>預覽演練</button>
      <button class="btn primary" data-apply disabled>確認匯入</button>
    </footer>`;
  const $ = selector => dialog.querySelector(selector);
  const area = $("textarea"), file = $("input"), state = $("[role=status]");
  const list = $("ol"), stats = $("dl"), note = $("p");
  const show = $("[data-preview]"), confirm = $("[data-apply]");
  let revision = 0, timer, candidate;
  function reset() {
    clearTimeout(timer);
    revision++;
    candidate = null;
    show.disabled = confirm.disabled = true;
    stats.hidden = list.hidden = true;
    stats.replaceChildren();
    list.replaceChildren();
    state.dataset.state = "";
    state.textContent = area.value.trim() ? "正在檢查…" : "等待匯入";
    note.textContent = "貼上或讀取檔案後，這裡會顯示檢查結果與演練摘要。";
    return revision;
  }
  function fail(errors) {
    state.dataset.state = "error";
    state.textContent = `發現 ${errors.length} 個問題`;
    note.textContent = "請依欄位位置修正，修改後會自動重新檢查。";
    for (const message of errors) {
      const li = document.createElement("li");
      li.textContent = message;
      list.append(li);
    }
    list.hidden = false;
  }
  async function validate(token) {
    try {
      const {data, errors} = await inspect(area.value);
      if (token !== revision || !dialog.open) return;
      if (errors.length) return fail(errors);
      const raw = JSON.stringify(data);
      const metrics = [
        ["時間範圍", clock(data.moves[0].time) + " – " + clock(data.moves.at(-1).time)],
        ["機制身分", data.draws.reduce((count, d) => count + d.ids.length, 0)],
        ["關鍵影格", data.moves.length],
        ["文字段數", data.text.length],
        ["儲存字元數", raw.length.toLocaleString("zh-TW") + " / 60,000"]
      ];
      for (const [key, value] of metrics) {
        const dt = document.createElement("dt"), dd = document.createElement("dd");
        dt.textContent = key;
        dd.textContent = value;
        stats.append(dt, dd);
      }
      state.dataset.state = "valid";
      state.textContent = "驗證通過";
      note.textContent = "預覽會使用目前區塊的開始時間與情境，不會更動草稿。";
      stats.hidden = false;
      candidate = {data, raw};
      show.disabled = confirm.disabled = false;
    } catch {
      if (token === revision) fail(["無法檢查 JSON，請重新貼上或選擇檔案。"]);
    }
  }
  area.oninput = () => {
    const token = reset();
    if (area.value.trim()) timer = setTimeout(() => validate(token), 160);
  };
  $("[data-pick]").onclick = () => file.click();
  file.onchange = async () => {
    const selected = file.files[0];
    if (!selected) return;
    file.value = "";
    const token = reset();
    try {
      const text = await selected.text();
      if (token !== revision || !dialog.open) return;
      area.value = text;
      await validate(token);
    } catch {
      if (token === revision) fail(["讀取檔案失敗，請重新選擇。"]);
    }
  };
  show.onclick = async () => {
    const current = candidate;
    if (!current) return;
    show.disabled = true;
    try { await preview(current.data); }
    catch { note.textContent = "無法開啟預覽，請再試一次。"; }
    finally { if (candidate === current) show.disabled = false; }
  };
  confirm.onclick = () => {
    if (!candidate) return;
    dialog.close();
    apply(candidate.raw);
  };
  $("small").textContent = name;
  $("[data-close]").onclick = () => dialog.close();
  dialog.onclose = () => { clearTimeout(timer); dialog.remove(); };
  document.body.append(dialog);
  reset();
  dialog.showModal();
  area.focus();
}
