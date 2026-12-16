// 只有進入校對才載入。使用播放器的場地、判定和小隊，不啟動播放時鐘。
import {validateDrill, optionValues} from "./arena-drill.js?v=4";
import {branchView, writeBranch, identityAt, moveAt, nudge, sourceAt, editLine, historyOf, change} from "./drill-calibrate.js?v=2";

export function loadStyle(retry) {
  return new Promise((resolve, reject) => {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "./drill-calibrate.css?v=2" + retry;
    css.onload = resolve;
    css.onerror = () => { css.remove(); reject(new Error("校對樣式載入失敗")); };
    document.head.append(css);
  });
}

function clock(t) {
  const n = Math.round(Math.abs(t) * 100);
  const pad = x => String(x).padStart(2, "0");
  return (t < 0 ? "−" : "") + pad(Math.floor(n / 6000)) + ":" + pad(Math.floor(n / 100) % 60) + "." + pad(n % 100);
}

function stepper(key, label) {
  return `<div class="cal-step" data-time="${key}">
    <button data-dir="-1" aria-label="${label}減少 0.1 秒">−0.1</button>
    <output></output>
    <button data-dir="1" aria-label="${label}增加 0.1 秒">+0.1</button>
  </div>`;
}

function layout(root, $) {
  root.classList.add("cal");
  root.setAttribute("aria-label", "校對演練");
  $(".na-title small").textContent = "校對中";
  $(".na-exit").remove();
  if ($(".na-scenario")) $(".na-scenario").title = "切換點名組合，停留在目前影格";
  $(".na-timeline").innerHTML = `<div class="cal-heading">關鍵影格 <span></span></div>
    <div class="cal-frames"></div>`;
  $(".na-control").outerHTML = `<div class="cal-nav">
    <button data-prev aria-label="上一個關鍵影格">‹ 上一格</button>
    <div><strong></strong>${stepper("moves","影格")}</div>
    <button data-next aria-label="下一個關鍵影格">下一格 ›</button>
  </div>`;
  $(".na-call").outerHTML = `<div class="cal-link">
    <label><input type="checkbox" checked> 連動相鄰靜止影格</label>
    <span>向右 +X　向北 +Y</span></div>`;
  $(".na-keys").remove();
  $(".na-board").insertAdjacentHTML("beforeend", '<output class="cal-coord"></output>');
  $(".na-ph").innerHTML = '<b>本次點名</b><span></span>';
  $(".na-toggle").remove();
  if (!$(".na-key")) $(".na-side").insertAdjacentHTML("beforeend",'<div class="na-key"></div>');
  $(".na-key").outerHTML = `<section class="cal-copy">
    <div class="cal-heading">說明文字 <span></span></div>
    <select aria-label="說明段落"></select>
    ${stepper("text","段落")}
    <label>標題<input type="text"></label>
    <label>提示<input type="text"></label>
    <label>說明<textarea rows="3"></textarea></label>
    <small>保留 {身分}，播放時會換成該次點名的隊員。</small>
  </section>`;
  $(".na-foot").outerHTML = `<div class="cal-errors" role="alert" hidden></div>
    <footer class="cal-actions">
      <button data-undo>復原</button><button data-redo>重做</button>
      <button data-reset>全部還原</button>
      <span>只更新草稿，儲存攻略後才會生效。</span>
      <button data-exit>離開校對</button><button data-apply>套用到草稿</button>
    </footer>`;
}

export function calibration(start, apply) {
  return (root, {drill}, {drawTargets, close, paint}) => {
    const $ = selector => root.querySelector(selector);
    layout(root, $);
    const svg = $(".na-board svg"), frames = $(".cal-frames"), menu = $(".na-scenario");
    const errors = $(".cal-errors"), coord = $(".cal-coord"), rows = $(".cal-copy select");
    const inputs = [...root.querySelectorAll(".cal-copy input,.cal-copy textarea")];
    const original = JSON.stringify(drill);
    let state = historyOf(drill), stack = true, expanded = false;
    const values = optionValues(drill);
    const view = () => branchView(state.data,values);
    const merge = (key,edited) => writeBranch(state.data,values,key,edited);
    let frame = Math.max(0, view().moves.findLastIndex(m => m.time <= start));
    let targets = drawTargets(false, menu?.value ?? "random"), row, branch, typing, drag;

    function report(messages = []) {
      errors.hidden = !messages.length;
      errors.textContent = messages.join("\n");
      if (messages.length) errors.scrollIntoView({block:"nearest"});
    }
    function buttons() {
      $("[data-undo]").disabled = !state.past.length;
      $("[data-redo]").disabled = !state.future.length;
      $("[data-reset]").disabled = JSON.stringify(state.data) === original;
    }
    function commit(data) {
      state = change(state, "edit", data);
      render();
    }
    function draw(data) {
      paint(data, frame, targets, stack, expanded, values);
      $(".na-expand").textContent = expanded ? "收合人群" : "展開人群";
      $(".na-expand").setAttribute("aria-pressed", String(expanded));
    }
    const identity = role => identityAt(view(), frame, targets.ids, role);
    function assignments() {
      $(".na-ph span").textContent = targets.rolls.length ? "隨機點名" : "固定點名";
      for (const el of root.querySelectorAll(".na-person")) {
        const role = el.dataset.role, current = identity(role);
        const ids = Object.keys(targets.ids).filter(id => targets.ids[id] === role);
        let label = el.querySelector(".cal-ids");
        if (!label) {
          label = document.createElement("span");
          label.className = "cal-ids";
          el.append(label);
          el.removeAttribute("aria-pressed");
          el.tabIndex = -1;
        }
        label.textContent = ids.join(" · ") || "—";
        label.title = label.textContent;
        label.classList.toggle("active", !!current);
        el.setAttribute("aria-label", role + " " + label.textContent);
        svg.querySelector('[data-unit="' + role + '"]').dataset.identity = current ?? "群";
      }
    }

    // 有些提醒在兩格之間。可以單獨選取該段，不必把場地移離關鍵影格。
    function selectText(chosen) {
      typing = null;
      const {text, moves} = view();
      // 佔位符打錯時仍可回到原分支修正，不能讓壞掉的文字消失。
      const fallback = validateDrill(state.data).length ? branchView(drill,values) : null;
      const sources = text.map((r,i) => sourceAt(fallback ? fallback.text[i] : r, targets.ids, stack));
      const visible = i => sources[i] != null;
      const active = text.findLastIndex((r,i) => r.time <= moves[frame].time && visible(i));
      row = chosen ?? (active >= 0 ? active : Math.max(0, sources.findIndex(v => v != null)));
      branch = sources[row] ?? -1;
      const source = (r,i) => sources[i] >= 0 ? r.variants[sources[i]] : r;
      rows.replaceChildren(...text.map((r,i) => {
        const option = new Option(clock(r.time) + "　" + source(r,i).lines[0], i);
        option.disabled = !visible(i);
        return option;
      }));
      rows.value = row;
      $(".cal-copy .cal-heading span").textContent = branch < 0 ? "預設文字" : "分支 " + (branch + 1);
      $('[data-time="text"] output').textContent = clock(text[row].time);
      inputs.forEach((input,i) => { input.value = source(text[row],row).lines[i]; });
      $(".na-phase").textContent = active < 0 ? "" : source(text[active],active).lines[0]
        .replace(/\{([^{}]+)\}/g, (_,id) => targets.ids[id] ?? "—");
    }
    function render(chosen) {
      report();
      const {moves} = view(), move = moves[frame];
      $(".na-timeline .cal-heading span").textContent = (frame + 1) + " / " + moves.length;
      frames.replaceChildren(...moves.map((m,i) => {
        const btn = document.createElement("button");
        btn.dataset.frame = i;
        btn.innerHTML = "<time></time><span></span>";
        btn.firstChild.textContent = clock(m.time);
        btn.lastChild.textContent = m.id ?? (Object.keys(m.positions ?? {}).join("、") || ("人群 " + (typeof m.group === "string" ? m.group.split("+")[0] : "")));
        if (i === frame) btn.setAttribute("aria-current","step");
        return btn;
      }));
      const item = frames.children[frame];
      if (item.offsetTop < frames.scrollTop || item.offsetTop + item.offsetHeight > frames.scrollTop + frames.clientHeight)
        frames.scrollTop = item.offsetTop - frames.clientHeight / 2;
      if (frames.scrollWidth > frames.clientWidth) frames.scrollLeft = item.offsetLeft - frames.clientWidth/2;
      $("[data-prev]").disabled = frame === 0;
      $("[data-next]").disabled = frame === moves.length - 1;
      $(".cal-nav strong").textContent = move.id ?? "第 " + (frame + 1) + " 格";
      $('[data-time="moves"] output').textContent = clock(move.time);
      for (const btn of root.querySelectorAll("[data-route]"))
        btn.setAttribute("aria-pressed", String((btn.dataset.route === "stack") === stack));
      coord.textContent = "拖曳隊員或「群」調整位置";
      selectText(chosen);
      assignments();
      buttons();
      draw(view());
    }

    rows.onchange = () => selectText(+rows.value);
    inputs.forEach((input, i) => {
      input.onblur = () => { typing = null; };
      input.oninput = () => {
        report();
        const data = merge("text",editLine(view(), row, branch, i, input.value));
        state = change(state, typing === input ? "merge" : "edit", data);
        typing = input;
        buttons();
      };
    });
    function exit() {
      if (JSON.stringify(state.data) === original || confirm("還有未套用的修改，確定放棄並離開校對？")) close();
    }
    root.oncancel = e => { e.preventDefault(); exit(); };
    $("[data-exit]").onclick = exit;
    $("[data-apply]").onclick = () => {
      const issues = validateDrill(state.data);
      if (issues.length) return report(issues);
      if (apply(JSON.stringify(state.data))) close();
      else report(["草稿已變更或無編輯權限，請重新開啟校對"]);
    };
    $("[data-reset]").onclick = () => commit(drill);
    for (const action of ["undo","redo"]) {
      $("[data-" + action + "]").onclick = () => {
        state = change(state, action);
        render(row);
      };
    }
    for (const btn of root.querySelectorAll("[data-dir]")) {
      btn.onclick = () => {
        const key = btn.parentElement.dataset.time;
        try {
          const next = merge(key,nudge(view(), key, key === "moves" ? frame : row, +btn.dataset.dir));
          const conflict = validateDrill(next).find(s => /^(moves|text) .*遞增/.test(s));
          if (conflict) throw new Error(conflict);
          state = change(state, "edit", next);
          render(key === "text" ? row : undefined);
        } catch (e) { report([e.message]); }
      };
    }
    function jump(i) { frame = i; render(); }
    frames.onclick = e => {
      const btn = e.target.closest("[data-frame]");
      if (btn) jump(+btn.dataset.frame);
    };
    $("[data-prev]").onclick = () => jump(frame - 1);
    $("[data-next]").onclick = () => jump(frame + 1);
    for (const btn of root.querySelectorAll("[data-route]"))
      btn.onclick = () => { stack = btn.dataset.route === "stack"; render(); };
    for (const select of root.querySelectorAll("[data-option]")) select.onchange = () => {
      const at = view().moves[frame].time;
      values[drill.options[select.dataset.option].id] = select.value;
      frame = Math.max(0,view().moves.findLastIndex(m => m.time <= at));
      render();
    };
    if (menu) menu.onchange = () => {
      targets = drawTargets(!!targets.rolls.length, menu.value, targets.rolls);
      render();
    };
    $(".na-shuffle").onclick = () => { targets = drawTargets(true, menu?.value ?? "random"); render(); };
    $(".na-expand").onclick = () => { expanded = !expanded; draw(view()); };

    // 拖曳使用起點的真實座標及指標位移，排除展開人群時的顯示偏移。
    const point = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    svg.onpointerdown = e => {
      const token = e.target.closest("[data-unit],.na-pack");
      if (!token || e.button !== 0 || drag) return;
      const isPack = token.classList.contains("na-pack");
      const members = isPack ? token.dataset.members.split(" ") : [token.dataset.unit];
      const role = members.find(k => !identity(k)) ?? members[0];
      if (isPack && identity(role)) {
        expanded = true;
        draw(view());
        coord.textContent = "多個特殊身分重疊，請分別拖曳";
        return;
      }
      report();
      const [x,y] = svg.querySelector('[data-unit="' + role + '"]').dataset.world.split(",").map(Number);
      drag = {pointer:e.pointerId, start:point(e), x, y, id:identity(role), isPack, token};
      svg.setPointerCapture(e.pointerId);
      token.classList.add("tracked");
      e.preventDefault();
    };
    svg.onpointermove = e => {
      if (!drag || drag.pointer !== e.pointerId) return;
      const p = point(e), dx = p.x - drag.start.x, dy = p.y - drag.start.y;
      if (!drag.next && Math.hypot(dx,dy) < 2) return;
      const x = Math.round(drag.x + dx), y = Math.round(-drag.y - dy);
      drag.next = moveAt(view(),frame,drag.id,[x,y],$(".cal-link input").checked);
      const m = drag.next.moves[frame], value = drag.id ? m.positions[drag.id] : m.group;
      draw(drag.next);
      coord.textContent = (drag.id ?? "人群") + "　X " + x + "　Y " + y +
        (typeof value === "string" ? "　" + value : "");
    };
    function finish(e) {
      if (!drag || drag.pointer !== e.pointerId) return;
      const {token, next, isPack} = drag;
      token.classList.remove("tracked");
      drag = null;
      if (e.type !== "pointerup") return draw(view());
      if (next) commit(merge("moves",next));
      else if (isPack) $(".na-expand").click();
    }
    svg.onpointerup = svg.onpointercancel = svg.onlostpointercapture = finish;
    $(".na-pack").onkeydown = e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $(".na-expand").click(); }
    };
    render();
    return {focusTarget:".cal-frames [aria-current]"};
  };
}
