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
  if (record(boss)) {
    fields(boss,"boss",["position","appear"],["keys","twinKeys"]);
    check(Number.isFinite(boss.appear),"boss.appear 必須是數字秒數");
    boss = boss.position;
  }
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
function point(anchors, value, path, boss) {
  if (Array.isArray(value)) return pair(value, path);
  const m = typeof value === "string" && pointPattern.exec(value);
  check(m && anchors.has(m[1]), path + " 座標或參照點不合法");
  const [x, y] = m[1] === "boss" && boss ? boss : anchors.get(m[1]);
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
  if (!fields(data, "演練", ["roles", "boss", "waymarks", "draws", "priority", "moves", "effects", "statuses", "text"], ["options","meta","widgets"])) return;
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
    if (!fields(draw, p, ["kind", "ids", "fixed"], ["rosterOrder", "modes", "excludeIds"])) return;
    const ids = names(draw.ids, p + ".ids");
    const fixed = names(draw.fixed, p + ".fixed");
    const n = ids.length;
    check(["unique", "one", "permutation"].includes(draw.kind), p + " 未知抽選題型");
    if (draw.kind === "one") check(n === 1, p + " 單抽只能指定一個身分");
    if (draw.kind === "permutation") check(n === roles.length, p + " 完整排列必須包含所有隊員");
    check(fixed.length >= n && fixed.every(k => roles.includes(k)), p + " 固定名單人數不足或隊員不存在");
    if (own(draw, "rosterOrder")) check(typeof draw.rosterOrder === "boolean", p + " 排序設定必須是布林值");
    // 分輪點名時跳過先前已抽中的隊員。完整候選順序也用於固定演練。
    if (own(draw,"excludeIds")) {
      const skipped = names(draw.excludeIds, p + ".excludeIds");
      skipped.forEach(id => identity(id, p + ".excludeIds"));
      check(draw.kind === "unique" && !draw.modes && fixed.length === roles.length,
        p + " 排除先前點名需使用完整候選順序的無條件 unique");
      check(n + skipped.length <= roles.length, p + " 排除後人數不足");
    }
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
  const label = (s, p) => check(typeof s === "string" && s.trim().length && s.length <= 200, p + " 需要 1–200 字的文字");
  if (own(data, "meta") && fields(data.meta, "meta", ["title","subtitle"],
      ["arenaLabel","note","stack","modes","modeStart","modeLabel","floor"])) {
    const m = data.meta;
    if (own(m,"floor")) check(m.floor==="ucob-p2" || m.floor==="ucob-p1" || m.floor==="ucob-p3" || m.floor==="ucob-p4","meta.floor 未知場地");
    for (const k of ["title","subtitle","arenaLabel","note","modeLabel"])
      if (own(m,k)) label(m[k],"meta."+k);
    for (const [key, count] of [["stack",2],["modes",3]]) if (own(m,key)) {
      const entries = list(m[key],"meta."+key);
      check(entries.length === count, "meta."+key+" 選項數量不符");
      entries.forEach(s => label(s,"meta."+key));
    }
    if (own(m,"modeStart")) time(m.modeStart,"meta.modeStart");
  }
  const options = new Map();
  if (own(data, "options")) list(data.options,"options",0).forEach((option,i) => {
    const declare = (item,path,map) => {
      check(typeof item.id === "string" && namePattern.test(item.id) &&
        !["constructor","prototype","__proto__","toJSON"].includes(item.id), path+".id 不合法");
      check(!map.has(item.id),path+".id 重複");
      label(item.label,path+".label");
    };
    const p = "options["+i+"]";
    if (!fields(option,p,["id","label","choices"])) return;
    declare(option,p,options);
    const choices = new Set();
    options.set(option.id,choices);
    list(option.choices,p+".choices").forEach((choice,j) => {
      const path = p+".choices["+j+"]";
      if (!fields(choice,path,["id","label"])) return;
      declare(choice,path,choices);
      choices.add(choice.id);
    });
  });
  function condition(row,p) {
    if (!own(row,"when")) return;
    if (!check(record(row.when) && Object.keys(row.when).length, p+".when 必須是非空條件")) return;
    for (const [id,choice] of Object.entries(row.when))
      check(options.get(id)?.has(choice),p+".when."+id+" 未宣告的選項或值");
  }
  if (own(data,"widgets")) list(data.widgets,"widgets",0).forEach((w,i) => {
    const p = "widgets["+i+"]";
    if (w?.type === "strike") {
      if (!fields(w,p,["type","role","time","duration"])) return;
      check(roles.includes(w.role),p+".role 隊員不存在");
      time(w.time,p+".time");
      check(Number.isFinite(w.duration) && w.duration > 0,p+".duration 必須為正數");
      return;
    }
    if (!fields(w,p,["type","ids","label"],["untilFrom"])) return;
    check(w.type === "sequence",p+".type 未知元件");
    label(w.label,p+".label");
    const ids = names(w.ids,p+".ids");
    if (own(w,"untilFrom")) check(Number.isInteger(w.untilFrom) && w.untilFrom >= 0 && w.untilFrom < ids.length,p+".untilFrom 超出範圍");
    ids.forEach((id,j) => {
      identity(id,p+".ids["+j+"]");
      const key = j >= w.untilFrom ? "until" : "from";
      check(Array.isArray(data.statuses) && Number.isFinite(data.statuses.find(s=>s?.who===id)?.[key]),
        p+".ids["+j+"] 缺少狀態時間 "+key);
    });
  });
  const keys = record(data.boss) && own(data.boss,"keys") ? list(data.boss.keys,"boss.keys") : [];
  // 任一情境拿來定位王的影格，都要在抽選前排除所有回指王的座標。
  const twinKeys = record(data.boss) && own(data.boss,"twinKeys") ? list(data.boss.twinKeys,"boss.twinKeys") : [];
  const bossFrames = new Set([...keys,...twinKeys].map(k=>k?.at?.frame).filter(id=>typeof id==="string"));
  const frames = new Map();
  list(data.moves, "moves").forEach((move, i) => {
    const p = "moves[" + i + "]";
    if (!fields(move, p, ["time", "group"], ["positions", "id", "when"])) return;
    condition(move,p);
    time(move.time, p + ".time");
    if (!options.size) check(!i || move.time > data.moves[i - 1]?.time, p + " 關鍵影格時間必須遞增");
    if (own(move, "id")) {
      check(typeof move.id === "string" && namePattern.test(move.id), p + " 影格 id 不合法");
      check(!frames.has(move.id), p + " 重複的影格 id " + move.id);
      frames.set(move.id,move.when);
    }
    function movePoint(value, path) {
      location(value,path);
      if (bossFrames.has(move.id) && relativeToBoss(value))
        errors.push(path+" 影格「"+move.id+"」由 boss.keys 引用，使用 boss 座標會造成循環參照");
    }
    movePoint(move.group, p + ".group");
    if (!own(move, "positions")) return;
    if (!check(record(move.positions), p + " 位置必須是物件")) return;
    for (const [id, pos] of Object.entries(move.positions)) {
      identity(id, p + ".positions." + id);
      check(priority.includes(id), p + " 身分未列入 priority：" + id);
      movePoint(pos, p + ".positions." + id);
    }
  });
  function frame(row, value, path) {
    check(frames.has(value),path+" 找不到參照影格 id "+value);
    const when = frames.get(value);
    if (when) for (const [k,v] of Object.entries(when))
      check(row.when?.[k] === v,path+" 引用的影格在部分情境不存在");
  }
  for (const [name,track] of Object.entries({keys,twinKeys})) track.forEach((key,i) => {
    const p = "boss."+name+"["+i+"]";
    if (!fields(key,p,["time","at"],["face","when"])) return;
    condition(key,p);
    time(key.time,p+".time");
    if (own(key,"face")) check(Number.isFinite(key.face) && key.face>=0 && key.face<=359,
      p+".face 朝向必須在 0–359 度之間");
    if (record(key.at)) {
      fields(key.at,p+".at",["frame","who"]);
      frame(key,key.at.frame,p+".at.frame");
      identity(key.at.who,p+".at.who");
    } else {
      location(key.at,p+".at");
      check(!relativeToBoss(key.at),p+".at 王的位置不能參照自己");
    }
  });
  list(data.effects, "effects", 0).forEach((e, i) => {
    const p = "effects[" + i + "]";
    const shapes = new Map([
      ["circle", ["at","size"]], ["donut", ["at","size","inside"]],
      ["fan", ["at","size","dir","angle"]], ["rect", ["at","w","h","rot"]],
      ["arrow", ["from","to","width"]], ["tether", ["from","to"]]
    ]);
    const type = e?.type, shape = shapes.get(type);
    const area = ["circle","donut"].includes(type);
    if (!check(shape, p+".type 形狀不合法")) return;
    const optional = ["stack","when"];
    if (area || type==="fan" || type==="rect") optional.push("hit");
    if (area) optional.push("hollow");
    if (type === "tether") optional.push("width");
    if (type === "circle" || type === "tether") optional.push("visual");
    if (!area) optional.push("color","alpha");
    if (!fields(e,p,["type","time","duration",...shape,...(area?["color","alpha"]:[])],optional)) return;
    if (own(e,"hit")) check(e.hit==="start" || e.hit==="end",p+".hit 只能是 start 或 end");
    condition(e,p);
    if (record(e.time)) {
      fields(e.time,p+".time",["frame"],["offset"]);
      frame(e,e.time.frame,p+".time.frame");
      if (own(e.time,"offset")) time(e.time.offset,p+".time.offset");
    } else time(e.time,p+".time");
    for (const key of ["duration","size","w","h","width"]) if (own(e,key))
      check(Number.isFinite(e[key]) && e[key] > 0, p+"."+key+" 必須是有限正數");
    for (const key of ["dir","angle","rot"]) if (own(e,key) && !(type==="fan" && key==="dir" && e.dir==="face"))
      check(Number.isFinite(e[key]) && (key==="angle" ? e[key]>0 && e[key]<=360 : e[key]>=0 && e[key]<360),
        p+"."+key+" 角度超出範圍");
    if (type==="donut") check(Number.isFinite(e.inside) && e.inside>=0 && e.inside<e.size, p+".inside 內圈半徑不合法");
    if (own(e,"color")) check(typeof e.color === "string" && /^#[\da-f]{6}$/i.test(e.color), p+".color 顏色不合法");
    if (own(e,"alpha")) check(Number.isFinite(e.alpha) && e.alpha>=0 && e.alpha<=100,p+".alpha 透明度不合法");
    for (const k of ["stack","hollow"]) if (own(e,k)) check(typeof e[k] === "boolean",p+"."+k+" 必須是布林值");
    for (const key of ["at","from","to"]) if (own(e,key)) {
      const value = e[key], path = p+"."+key;
      if (!record(value)) { location(value,path); continue; }
      fields(value,path,type==="tether"?["who"]:["frame","who"]);
      identity(value.who,path+".who");
      if (type!=="tether") frame(e,value.frame,path+".frame");
    }
    if (own(e,"visual")) {
      const v=e.visual, path=p+".visual";
      if (type==="tether") {
        if (!fields(v,path,["name","label"])) return;
        check(v.name==="fire" && !record(e.from) && record(e.to),path+" 火連線需要由座標連向身分");
        label(v.label,path+".label");
      } else {
        if (!fields(v,path,["name","duration"])) return;
        check(["wing","spark","burst"].includes(v.name),path+".name 未知特效");
        if (v.name==="spark") check(record(e.at),path+" 雷擊需要身分");
        check(Number.isFinite(v.duration) && v.duration>0,path+".duration 必須為正數");
      }
    }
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
    if (!fields(row, p, ["time", "lines"], ["variants","when","pause"])) return;
    condition(row,p);
    time(row.time, p + ".time");
    if (own(row,"pause") && row.pause!==false)
      check(Number.isFinite(row.pause) && row.pause>=row.time,p+".pause 必須為 false 或不早於本段的秒數");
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
  // 同秒可放互斥分支。只枚舉會影響影格、段落的選項，避免不受限的組合展開。
  if (!errors.length && (options.size || keys.length || twinKeys.length || data.text.some(r=>own(r,"pause")))) {
    const used = new Set([...data.moves,...data.text,...keys,...twinKeys].flatMap(row => Object.keys(row.when ?? {})));
    let cases = [{}];
    for (const key of used) {
      const values = [...options.get(key)];
      if (!check(cases.length * values.length <= 512, "影格與文字情境組合不可超過 512 組")) return;
      cases = cases.flatMap(s => values.map(v=>({...s,[key]:v})));
    }
    for (const values of cases) {
      const moves = data.moves.filter(m=>enabled(m,values)), text = data.text.filter(r=>enabled(r,values));
      const id = JSON.stringify(values);
      const twinTrack = twinKeys.filter(k=>enabled(k,values));
      if (!check(twinTrack.every((k,i)=>!i || k.time>twinTrack[i-1].time), "boss.twinKeys "+id+" 王的關鍵影格時間必須遞增")) break;
      const track = keys.filter(k=>enabled(k,values));
      if (!check(track.every((k,i)=>!i || k.time>track[i-1].time),
        "boss.keys "+id+" 王的關鍵影格時間必須遞增")) break;
      // 相同秒數的互斥文字分支不會彼此限制，只檢查該情境實際出現的下一段。
      for (const [i,row] of text.entries()) {
        if (!Number.isFinite(row.pause)) continue;
        const valid = i+1<text.length ? row.pause<text[i+1].time : row.pause<=moves.at(-1).time;
        if (!check(valid,"text["+data.text.indexOf(row)+"].pause 須早於下一段且不超出演練時間 "+id)) return;
      }
      if (!options.size) continue;
      if (!check(moves.length >= 2 && moves.every((m,i)=>!i || m.time>moves[i-1].time),
        "moves "+id+" 需要至少兩個時間遞增的關鍵影格")) break;
      if (!check(text.length && text[0].time <= moves[0].time && text.every((r,i)=>!i || r.time>text[i-1].time),
        "text "+id+" 說明須涵蓋首格且時間遞增")) break;
    }
  }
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
    const skipped = draw.excludeIds?.map(id => entries.get(id));
    const rule = draw.modes?.[mode];
    const target = rule && entries.get(rule.include ?? rule.exclude);
    let picked;
    if (replay) {
      picked = draw.ids.map(id => replay[id]);
      check(picked.every(k => data.roles.includes(k)) && new Set(picked).size === picked.length, "固定點名缺漏、重複或隊員不存在");
      if (skipped) check(picked.every(k=>!skipped.includes(k)), "固定點名與先前輪次重複");
      if (rule) check(picked.includes(target) === own(rule, "include"), "固定點名與抽選模式不符");
    } else {
      let order = fixed ? draw.fixed : shuffle(data.roles, rng);
      if (skipped) order = order.filter(k=>!skipped.includes(k));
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

// 省略選項時採用每個選單的第一項。校對與播放都用同一個篩選。
export function optionValues(data, selected = {}) {
  return Object.fromEntries((data.options ?? []).map(o =>
    [o.id, o.choices.find(c => c.id === selected[o.id])?.id ?? o.choices[0].id]));
}
export function enabled(row, values) {
  return !row.when || Object.entries(row.when).every(([id,value]) => values[id] === value);
}

const relativeToBoss = v => typeof v === "string" && v.startsWith("boss");

// 王與隊員各用自己的時間軸。首格晚於登場時，從登場座標、正北開始移動。
function bossTrack(data, values, ids, frames, anchors) {
  const {appear,position} = data.boss;
  const keys = data.boss.keys.filter(k=>enabled(k,values) && (!record(k.at) || own(ids,k.at.who)));
  if (!keys.length || keys[0].time>appear) keys.unshift({time:appear,at:position});
  let face = 0;
  const track = keys.map(k=>{
    face = k.face ?? face;
    return {...k,face};
  });
  // 保留解析時的循環檢查，防止未經驗證的資料無限遞迴。
  function locate(k) {
    if (k.xy) return k.xy;
    check(!k.pending,"boss.keys 與隊員影格循環參照");
    k.pending = true;
    if (record(k.at)) {
      const {time,players} = frames.get(k.at.frame);
      const v = players[ids[k.at.who]];
      k.xy = point(anchors,v,"王的落點",relativeToBoss(v) ? pose(time).position : null);
    } else k.xy = point(anchors,k.at,"王的落點");
    k.pending = false;
    return k.xy;
  }
  function pose(t) {
    const i = Math.max(0,track.findLastIndex(k=>k.time<=t));
    const a = track[i], b = track[i+1], start = locate(a);
    if (!b || t<=a.time) return {position:start,face:a.face};
    const end = locate(b), q = (t-a.time)/(b.time-a.time), u = q*q*(3-2*q);
    const turn = (b.face-a.face+540)%360-180;
    return {position:start.map((v,j)=>v+(end[j]-v)*u),face:(a.face+turn*u+360)%360};
  }
  track.forEach(locate);
  return pose;
}

function motion(data, values, ids, anchors) {
  const frames = new Map();
  const rows = data.moves.filter(row=>enabled(row,values)).map(({id,time,group,positions={}}) => {
    const players = Object.fromEntries(data.roles.map(role => {
      const who = data.priority.find(k=>own(positions,k) && ids[k]===role);
      return [role,who===undefined ? group : positions[who]];
    }));
    const row = {time,players,id};
    if (id !== undefined) frames.set(id,row);
    return row;
  });
  const bossAt = Array.isArray(data.boss.keys) ? bossTrack(data,values,ids,frames,anchors) : null;
  const moves = rows.map(({time,players,id})=>{
    const boss = bossAt?.(time).position;
    const resolved = Object.fromEntries(data.roles.map(role=>[role,point(anchors,players[role],role,boss)]));
    if (id !== undefined) frames.set(id,{time,players:resolved});
    return [time,resolved];
  });
  return {moves,frames,bossAt};
}

// 已發布的攻略也要能在舊播放器讀取。用具名影格串接相同的箭頭，
// 舊版照原座標播放，新版依抽選結果跟著隊員走。只合併相接的區間。
function bindHeadmarks(active, ids, frames) {
  const tracks = new Map(), result = [];
  for (const e of active) {
    const frame = e.time?.frame;
    if (e.type !== "arrow" || !frame?.startsWith("頭標#")) {
      result.push(e);
      continue;
    }
    const who = frame.split("#").slice(1).find(id => own(ids,id));
    if (!who) {
      result.push(e);
      continue;
    }
    const time = frames.get(frame).time + (e.time.offset ?? 0);
    const last = tracks.get(frame);
    if (last && last.color === e.color && Math.abs(last.until-time) < 1e-8) {
      last.until = time + e.duration;
    } else {
      const mark = {name:"headmark", role:ids[who], time, until:time+e.duration, color:e.color};
      tracks.set(frame,mark);
      result.push(mark);
    }
  }
  return result;
}

export function resolveDrill(data, {ids, stack, options}) {
  const values = optionValues(data,options);
  const anchors = anchorsOf(data);
  const {moves,frames,bossAt} = motion(data,values,ids,anchors);
  // at.frame 只決定座標，time.frame 才連動開始時間。動態連線只解析到隊員，繪製時再取位置。
  const endpoint = (v,pose) => !record(v) ? point(anchors,v,"判定",pose?.position) :
    own(v,"frame") ? frames.get(v.frame)?.players[ids[v.who]] : ids[v.who];
  const active = bindHeadmarks(data.effects.filter(e=>enabled(e,values) && (!own(e,"stack") || e.stack===stack)), ids, frames);
  function layersAt(current) {
    const effects = [], overlays = [];
    for (const e of active) {
      if (e.name === "headmark") {
        overlays.push(e);
        continue;
      }
      const time = record(e.time) ? frames.get(e.time.frame).time + (e.time.offset ?? 0) : e.time;
      const pose = current ?? bossAt?.(time);
      const type = e.type;
      if (type === "arrow" || type === "tether") {
        const from = endpoint(e.from,pose), to = endpoint(e.to,pose);
        if (from && to) overlays.push({...e, time, from, to});
        continue;
      }
      const at = endpoint(e.at,pose);
      if (!at) continue;
      if (type === "fan" || type === "rect") {
        overlays.push({...e, time, at, ...(e.dir==="face" ? {dir:pose?.face ?? 0} : {})});
        continue;
      }
      // 圓形仍是可查詢的判定。指定閃光時四種形狀都由同一個 SVG 圖層繪製。
      if (e.hit) overlays.push({...e,time,at});
      const [x,y] = at;
      const layer = {type, size:e.size, x, y, color:e.color, alpha:e.alpha, mode:"always", strike15:0};
      if (own(e,"inside")) layer.inside = e.inside;
      if (own(e,"hollow")) layer.hollow = e.hollow;
      effects.push({time, duration:e.duration, layer, ...(e.hit?{hit:e.hit}:{})});
      if (e.visual) overlays.push({...e.visual, time, at, role:ids[e.at.who]});
    }
    return {effects,overlays};
  }
  const text = [], pauses = [];
  for (const row of data.text) {
    if (!enabled(row,values)) continue;
    const source = textSource(row, ids, stack);
    if (!source) continue;
    const lines = source.lines.map(line => line.replace(/\{([^{}]+)\}/g, (_, id) => ids[id]));
    text.push([row.time, ...lines]);
    if (row.pause!==false) pauses.push(row.pause??row.time);
  }
  // 保留既有 Canvas 判定輸出，SVG 動畫獨立繪製。
  const {effects,overlays} = layersAt();
  const model = {moves,effects,text,overlays,pauses};
  // 預設保留判定起始時的位置。播放時依當下的王位置重算參照，不累積位移。
  if (Array.isArray(data.boss.twinKeys)) model.twinAt = bossTrack({boss:{...data.boss,keys:data.boss.twinKeys}},values,ids,frames,anchors);
  if (bossAt) Object.assign(model,{bossAt,layersAt});
  return model;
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
