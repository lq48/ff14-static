// 連續演練資料。載入時先 validateDrill 一次，播放與拖曳只讀取已驗證的資料。
// 文字是未跳脫的純文字，輸出一律由畫面端跳脫或使用 textContent。
// 場標、王、跑位、判定共用場地座標：原點在中央，向右為 +x，向北為 +y。轉 SVG 時才反轉 y。
const own = (obj, key) => Object.hasOwn(obj, key);
const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const namePattern = /^[\p{L}\p{N}_#-]+$/u;
const markPattern = /^[\p{L}\p{N}_-]+$/u;
const pointPattern = /^(boss|@[\p{L}\p{N}_-]+)(?:\+\[(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)\])?$/u;

function check(ok, message) {
  if (!ok) throw new Error(message);
}

// 先檢查資料描述子，再序列化。拒絕 getter、函式、非 JSON 物件與隱藏欄位。
function checkJSON(value, path, depth = 0) {
  if (value === null || ["string", "boolean"].includes(typeof value) || Number.isFinite(value)) return;
  check(typeof value === "object" && depth < 16, path + " 必須是純 JSON 資料，不能含程式或循環引用");
  const array = Array.isArray(value);
  const proto = Object.getPrototypeOf(value);
  check(array ? proto === Array.prototype : proto === Object.prototype || proto === null, path + " 含非 JSON 物件");
  const keys = Reflect.ownKeys(value);
  if (array) check(keys.length === value.length + 1, path + " 陣列不完整");
  for (const k of keys) {
    if (array && k === "length") continue;
    check(typeof k === "string" && !["__proto__", "constructor", "prototype", "toJSON"].includes(k)
      && (!array || /^(0|[1-9]\d*)$/.test(k)), path + " 欄位名稱不合法");
    const d = Object.getOwnPropertyDescriptor(value, k);
    check(d.enumerable && own(d, "value"), path + " 不能含存取器或隱藏欄位");
    checkJSON(d.value, path + "." + k, depth + 1);
  }
}

function pair(xy, path) {
  check(Array.isArray(xy) && xy.length === 2 && xy.every(Number.isFinite), path + " 必須是兩個有限數字的座標");
  return xy.slice();
}

// 同一套欄位檢查。匯入時累積各欄錯誤，解析場標時維持遇錯即停。
function checks(errors) {
  function check(ok, message) {
    if (!ok) {
      if (!errors) throw new Error(message);
      errors.push(message);
    }
    return ok;
  }
  function position(value, path) {
    try { return pair(value, path); }
    catch (e) { check(false, e.message); return [0, 0]; }
  }
  function fields(obj, path, required, optional = []) {
    if (!check(record(obj), path + " 必須是物件")) return false;
    for (const k of required) check(own(obj, k), path + " 缺少欄位 " + k);
    for (const k of Object.keys(obj)) {
      check(required.includes(k) || optional.includes(k), path + " 未知欄位 " + k);
    }
    return true;
  }
  function list(xs, path, min = 1) {
    if (!check(Array.isArray(xs) && xs.length >= min, path + " 必須是至少有 " + min + " 項的陣列")) return [];
    return xs;
  }
  function names(xs, path) {
    xs = list(xs, path);
    check(xs.every(x => typeof x === "string" && namePattern.test(x)), path + " 名稱不合法");
    check(new Set(xs).size === xs.length, path + " 不可重複");
    return xs;
  }
  function time(t, path) {
    check(Number.isFinite(t), path + " 必須是數字秒數");
  }
  return {check, fields, list, names, time, position};
}

function anchorsOf({boss, waymarks}, {check, fields, list, position} = checks()) {
  const anchors = new Map([["boss", position(boss, "boss")]]);
  list(waymarks, "waymarks", 0).forEach((mark, i) => {
    const p = "waymarks[" + i + "]";
    if (!fields(mark, p, ["name", "position", "color"])) return;
    check(typeof mark.name === "string" && markPattern.test(mark.name), p + " 場標名稱不合法");
    check(typeof mark.color === "string" && /^#[\da-f]{6}$/i.test(mark.color), p + ".color 場標顏色不合法");
    const key = "@" + mark.name;
    check(!anchors.has(key), p + " 場標重複 " + key);
    anchors.set(key, position(mark.position, p + ".position"));
  });
  return anchors;
}

// 字串只接受場標、王或其加上一組數字位移。無運算式求值。
function point(anchors, value, path) {
  if (Array.isArray(value)) return pair(value, path);
  const m = typeof value === "string" && pointPattern.exec(value);
  check(m && anchors.has(m[1]), path + " 座標或參照點不合法");
  const [x, y] = anchors.get(m[1]);
  return pair([x + Number(m[2] ?? 0), y + Number(m[3] ?? 0)], path);
}
// 結構與資料大小先檢查，通過後才走訪欄位。收集診斷不改變原本的判定條件。
function verify(data, errors) {
  checkJSON(data, "演練");
  if (JSON.stringify(data).length > 60000) throw new Error("演練序列化後不可超過 60000 字元");
  const rules = checks(errors);
  const {check, fields, list, names, time} = rules;
  function location(value, path) {
    try { point(anchors, value, path); }
    catch (e) { errors.push(e.message); }
  }
  if (!fields(data, "演練", ["roles", "boss", "waymarks", "draws", "priority", "moves", "effects", "statuses", "text"])) return;
  const roles = names(data.roles, "roles");
  const anchors = anchorsOf(data, rules);
  const known = new Set();
  function identity(id, path) {
    check(known.has(id), path + " 未知身分 " + String(id));
  }
  list(data.draws, "draws").forEach((draw, i) => {
    const p = "draws[" + i + "]";
    if (draw?.kind === "rest") {
      if (!fields(draw, p, ["kind", "ids", "from", "minus"])) return;
      const ids = names(draw.ids, p + ".ids");
      check(ids.length === 1, p + " rest 只能衍生一個身分");
      const from = names(draw.from, p + ".from");
      from.forEach(id => identity(id, p + ".from"));
      identity(draw.minus, p + ".minus");
      const [id] = ids;
      check(!known.has(id), p + " 重複宣告身分 " + id);
      known.add(id);
      return;
    }
    if (!fields(draw, p, ["kind", "ids", "fixed"], ["rosterOrder", "modes"])) return;
    const ids = names(draw.ids, p + ".ids");
    const fixed = names(draw.fixed, p + ".fixed");
    const n = ids.length;
    check(["unique", "one", "permutation"].includes(draw.kind), p + " 未知抽選題型");
    if (draw.kind === "one") check(n === 1, p + " 單抽只能指定一個身分");
    if (draw.kind === "permutation") check(n === roles.length, p + " 完整排列必須包含所有隊員");
    check(fixed.length >= n && fixed.every(k => roles.includes(k)), p + " 固定名單人數不足或隊員不存在");
    if (own(draw, "rosterOrder")) check(typeof draw.rosterOrder === "boolean", p + " 排序設定必須是布林值");
    if (draw.modes) {
      check(draw.kind === "unique" && fixed.length === roles.length, p + " 條件抽選需提供完整候選順序");
      if (!fields(draw.modes, p + ".modes", ["both", "separate"])) return;
      if (!fields(draw.modes.both, p + ".both", ["include"])) return;
      if (!fields(draw.modes.separate, p + ".separate", ["exclude"])) return;
      identity(draw.modes.both.include, p + ".both");
      identity(draw.modes.separate.exclude, p + ".separate");
      check(n < roles.length, p + " 排除指定身分後人數不足");
    } else check(!own(draw, "modes"), p + " 模式設定不合法");
    for (const id of ids) {
      check(!known.has(id), p + " 重複宣告身分 " + id);
      known.add(id);
    }
  });
  const priority = names(data.priority, "priority");
  priority.forEach((id, i) => identity(id, "priority[" + i + "]"));
  const frames = new Set();
  list(data.moves, "moves").forEach((move, i) => {
    const p = "moves[" + i + "]";
    if (!fields(move, p, ["time", "group"], ["positions", "id"])) return;
    time(move.time, p + ".time");
    check(!i || move.time > data.moves[i - 1]?.time, p + " 關鍵影格時間必須遞增");
    if (own(move, "id")) {
      check(typeof move.id === "string" && namePattern.test(move.id), p + " 影格 id 不合法");
      check(!frames.has(move.id), p + " 重複的影格 id " + move.id);
      frames.add(move.id);
    }
    location(move.group, p + ".group");
    if (!own(move, "positions")) return;
    if (!check(record(move.positions), p + " 位置必須是物件")) return;
    for (const [id, pos] of Object.entries(move.positions)) {
      identity(id, p + ".positions." + id);
      check(priority.includes(id), p + " 身分未列入 priority：" + id);
      location(pos, p + ".positions." + id);
    }
  });
  list(data.effects, "effects", 0).forEach((e, i) => {
    const p = "effects[" + i + "]";
    if (!fields(e, p, ["time", "duration", "at", "type", "size", "color", "alpha"], ["stack", "inside", "hollow"])) return;
    time(e.time, p + ".time");
    check(Number.isFinite(e.duration) && e.duration > 0 && Number.isFinite(e.size) && e.size > 0, p + ".duration / " + p + ".size 持續時間和大小必須是正數");
    check(["circle", "donut"].includes(e.type), p + ".type 形狀不合法");
    check(e.type === "donut" ? Number.isFinite(e.inside) && e.inside >= 0 && e.inside < e.size : !own(e, "inside"), p + " 內圈半徑不合法");
    check(typeof e.color === "string" && /^#[\da-f]{6}$/i.test(e.color), p + ".color 顏色不合法");
    check(Number.isFinite(e.alpha) && e.alpha >= 0 && e.alpha <= 100, p + ".alpha 透明度不合法");
    for (const k of ["stack", "hollow"]) if (own(e, k)) check(typeof e[k] === "boolean", p + "." + k + " 必須是布林值");
    if (record(e.at)) {
      if (!fields(e.at, p + ".at", ["frame", "who"])) return;
      identity(e.at.who, p + ".at.who");
      check(frames.has(e.at.frame), p + ".at.frame 找不到參照影格 id " + e.at.frame);
    } else location(e.at, p + ".at");
  });
  list(data.statuses, "statuses", 0).forEach((s, i) => {
    const p = "statuses[" + i + "]";
    if (!fields(s, p, ["who", "label"], ["from", "until", "due"])) return;
    identity(s.who, p + ".who");
    check(typeof s.label === "string" && namePattern.test(s.label), p + " 狀態名稱不合法");
    for (const k of ["from", "until", "due"]) if (own(s, k)) time(s[k], p + "." + k);
    check((s.from ?? -Infinity) < (s.until ?? Infinity), p + " 狀態時間範圍不合法");
  });
  function lines(values, path) {
    if (!check(Array.isArray(values) && values.length === 3, path + " 需要標題、提示及說明")) return;
    for (const [i, value] of values.entries()) {
      const p = path + "[" + i + "]";
      if (!check(typeof value === "string", p + " 需要文字")) continue;
      check([...value].length <= 200, p + " 每行文字不可超過 200 字");
      const literal = value.replace(/\{([^{}]+)\}/g, (_, id) => { identity(id, p); return ""; });
      check(!/[{}]/.test(literal), p + " 身分佔位符格式錯誤");
    }
  }
  list(data.text, "text", 0).forEach((row, i) => {
    const p = "text[" + i + "]";
    if (!fields(row, p, ["time", "lines"], ["variants"])) return;
    time(row.time, p + ".time");
    lines(row.lines, p + ".lines");
    if (!own(row, "variants")) return;
    const path = p + ".variants";
    for (const [j, v] of list(row.variants, path).entries()) {
      const p = path + "[" + j + "]";
      const conditions = ["stack", "same", "in"];
      if (!fields(v, p, ["lines"], conditions)) continue;
      check(conditions.filter(k => own(v, k)).length === 1, p + " 每個文字分支需指定一種條件");
      if (own(v, "stack")) check(typeof v.stack === "boolean", p + " stack 必須是布林值");
      else if (own(v, "same")) {
        check(Array.isArray(v.same) && v.same.length === 2, p + " 兼任條件需要兩個身分");
        if (Array.isArray(v.same)) v.same.forEach(id => identity(id, p));
      } else {
        check(Array.isArray(v.in) && v.in.length === 2, p + " in 需要身分與候選身分陣列");
        if (!Array.isArray(v.in)) continue;
        identity(v.in[0], p + ".in");
        list(v.in[1], p + ".in").forEach(id => identity(id, p + ".in"));
      }
      lines(v.lines, p + ".lines");
    }
  });
}

// 回傳中文錯誤清單，空陣列表示通過。通過純 JSON 與大小檢查後，逐欄回報。
export function validateDrill(data) {
  const errors = [];
  try { verify(data, errors); }
  catch (error) { errors.push(error.message); }
  return errors;
}

function shuffle(roles, rng) {
  const result = roles.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const r = rng();
    check(Number.isFinite(r) && r >= 0 && r < 1, "亂數必須介於 0（含）和 1（不含）之間");
    const j = Math.floor(r * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// fixed=true 使用資料中的候選順序，也可直接傳入以前抽好的 {ids, stack}。
// 未提供 rng 時預設固定，亂數來源全由呼叫端提供。
export function drawAssignment(data, {rng, fixed = rng === undefined, mode = "random", stack = fixed?.stack ?? true} = {}) {
  check(["random", "both", "separate"].includes(mode), "未知抽選模式");
  check(typeof stack === "boolean", "stack 必須是布林值");
  const replay = record(fixed) ? (fixed.ids ?? fixed) : null;
  check(replay || typeof fixed === "boolean", "固定點名必須是身分對照表或布林值");
  if (!fixed) check(typeof rng === "function", "隨機點名需要提供亂數函式");
  const entries = new Map();
  for (const draw of data.draws) {
    if (draw.kind === "rest") {
      // 固定重播也從來源重算。沒有兼任或剩餘人選不唯一時，不建立該身分。
      const minus = entries.get(draw.minus);
      const source = draw.from.map(id => entries.get(id));
      if (minus !== undefined && !source.includes(undefined) && source.includes(minus)) {
        const rest = source.filter(role => role !== minus);
        if (rest.length === 1) entries.set(draw.ids[0], rest[0]);
      }
      continue;
    }
    const rule = draw.modes?.[mode];
    const target = rule && entries.get(rule.include ?? rule.exclude);
    let picked;
    if (replay) {
      picked = draw.ids.map(id => replay[id]);
      check(picked.every(k => data.roles.includes(k)) && new Set(picked).size === picked.length, "固定點名缺漏、重複或隊員不存在");
      if (rule) check(picked.includes(target) === own(rule, "include"), "固定點名與抽選模式不符");
    } else {
      let order = fixed ? draw.fixed : shuffle(data.roles, rng);
      if (rule) order = order.filter(k => k !== target);
      // 必選者固定放在本題最後一格，其他人維持抽出順序。
      picked = order.slice(0, draw.ids.length - (rule?.include ? 1 : 0));
      if (rule?.include) picked.push(target);
      if (draw.rosterOrder) picked = data.roles.filter(k => picked.includes(k));
    }
    draw.ids.forEach((id, i) => entries.set(id, picked[i]));
  }
  return {ids: Object.fromEntries(entries), stack};
}

function matches(variant, ids, stack) {
  if (own(variant, "stack")) return variant.stack === stack;
  const [subject, options] = variant.in ?? [variant.same[0], [variant.same[1]]];
  return own(ids, subject) && options.every(id => own(ids, id)) &&
    options.some(id => ids[id] === ids[subject]);
}

function available(lines, ids) {
  return lines.every(line => {
    for (const [, id] of line.matchAll(/\{([^{}]+)\}/g)) if (!own(ids, id)) return false;
    return true;
  });
}

// 校對與播放共用相同的分支選擇，保留原始模板的參照。
export function textSource(row, ids, stack) {
  return row.variants?.find(v => matches(v, ids, stack) && available(v.lines, ids))
    ?? (available(row.lines, ids) ? row : null);
}

export function resolveDrill(data, {ids, stack}) {
  const anchors = anchorsOf(data);
  const frames = new Map();
  const moves = data.moves.map(({id: frameId, time, group, positions = {}}) => {
    const players = Object.fromEntries(data.roles.map(role => [role, point(anchors, group, "群")]));
    const placed = new Set();
    for (const id of data.priority) {
      if (!own(positions, id) || !own(ids, id)) continue;
      const role = ids[id];
      if (placed.has(role)) continue;
      players[role] = point(anchors, positions[id], id);
      placed.add(role);
    }
    if (frameId !== undefined) frames.set(frameId, players);
    return [time, players];
  });
  // 保留宣告順序（包含同時命中的圖層）。先決定兼任時的站位，再取該玩家的判定座標。
  const effects = [];
  for (const e of data.effects) {
    if (own(e, "stack") && e.stack !== stack) continue;
    if (record(e.at) && !own(ids, e.at.who)) continue;
    const [x, y] = record(e.at) ? frames.get(e.at.frame)[ids[e.at.who]] : point(anchors, e.at, "判定");
    const layer = {type: e.type, size: e.size, x, y, color: e.color, alpha: e.alpha, mode: "always", strike15: 0};
    if (own(e, "inside")) layer.inside = e.inside;
    if (own(e, "hollow")) layer.hollow = e.hollow;
    effects.push({time: e.time, duration: e.duration, layer});
  }
  const text = [];
  for (const row of data.text) {
    const source = textSource(row, ids, stack);
    if (!source) continue;
    const lines = source.lines.map(line => line.replace(/\{([^{}]+)\}/g, (_, id) => ids[id]));
    text.push([row.time, ...lines]);
  }
  return {moves, effects, text};
}

// 顯示區間為 [from, until)，提前解除不改變原始倒數終點 due。
export function statusAt(data, {ids}, t) {
  const players = Object.fromEntries(data.roles.map(k => [k, []]));
  for (const s of data.statuses) {
    if (!own(ids, s.who)) continue;
    if (t < (s.from ?? -Infinity) || t >= (s.until ?? Infinity)) continue;
    players[ids[s.who]].push([s.label, s.due === undefined ? "" : Math.ceil(s.due - t)]);
  }
  return players;
}
