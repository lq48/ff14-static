// 編輯操作只複製異動的路徑，不改寫原始範本、已套用的草稿或歷史快照。
import {enabled, textSource} from "./arena-drill.js?v=10";

export function identityAt(data, frame, ids, role) {
  const positions = data.moves[frame].positions ?? {};
  return data.priority.find(id => ids[id] === role && Object.hasOwn(positions, id));
}

// 輸入為場地絕對座標，北為正。依原始寫法保留參照點。
export function encodePoint(data, original, [x, y], boss) {
  if (Array.isArray(original)) return [Math.round(x), Math.round(y)];
  const anchor = original.split("+")[0];
  const [ax, ay] = anchor === "boss" ? (boss ?? data.boss.position ?? data.boss) :
    data.waymarks.find(m => "@" + m.name === anchor).position;
  return anchor + "+[" + Math.round(x - ax) + "," + Math.round(y - ay) + "]";
}

export function moveAt(data, index, id, xy, linked = true, boss) {
  const moves = data.moves.slice();
  const read = i => id ? moves[i]?.positions?.[id] : moves[i]?.group;
  const original = read(index);
  const value = encodePoint(data, original, xy, boss);
  const equal = i => JSON.stringify(read(i)) === JSON.stringify(original);
  let first = index, last = index;
  if (linked) {
    while (first > 0 && equal(first - 1)) first--;
    while (last + 1 < moves.length && equal(last + 1)) last++;
  }
  for (let i = first; i <= last; i++) {
    const row = moves[i];
    moves[i] = id ? {...row, positions:{...row.positions, [id]:value}} : {...row, group:value};
  }
  return {...data, moves};
}

export function nudge(data, key, index, dir) {
  const list = data[key].slice();
  const time = Number((list[index].time + dir / 10).toFixed(10));
  if (time <= list[index - 1]?.time || time >= list[index + 1]?.time)
    throw new Error("時間必須遞增，不能碰到或越過相鄰的" + (key === "moves" ? "影格" : "段落"));
  // 播放器在第一個影格便需要有一段說明。
  if (index === 0 && (key === "moves" ? time < data.text[0].time : time > data.moves[0].time))
    throw new Error("首段說明必須在第一個影格之前或同時出現");
  list[index] = {...list[index], time};
  return {...data, [key]:list};
}

// 先依點名定位來源。編輯中固定該分支，即使暫時打到一半的佔位符無法解析。
export function sourceAt(row, ids, stack) {
  const source = textSource(row, ids, stack);
  if (!source) return null;
  return source === row ? -1 : row.variants.indexOf(source);
}

export function editLine(data, index, branch, line, value) {
  const text = data.text.slice(), row = text[index];
  const update = source => {
    const lines = source.lines.slice();
    lines[line] = value;
    return {...source, lines};
  };
  if (branch < 0) text[index] = update(row);
  else {
    const variants = row.variants.slice();
    variants[branch] = update(variants[branch]);
    text[index] = {...row, variants};
  }
  return {...data, text};
}

export const historyOf = data => ({past:[], data, future:[]});
export function change(state, action, next) {
  const {past, data, future} = state;
  if (action === "undo") return !past.length ? state :
    {past:past.slice(0,-1), data:past.at(-1), future:[data,...future]};
  if (action === "redo") return !future.length ? state :
    {past:[...past,data], data:future[0], future:future.slice(1)};
  if (next === data) return state;
  return {past:action === "merge" ? past : [...past,data], data:next, future:[]};
}

// 校對只編輯目前可見的列，歷史紀錄和套用則保留所有分支。影格 id 與時間綁定保持原狀。
export function branchView(data, values) {
  const pick = row => enabled(row, values);
  return {...data, moves:data.moves.filter(pick), text:data.text.filter(pick)};
}
export function writeBranch(data, values, key, edited) {
  let index = 0;
  return {...data,[key]:data[key].map(row => enabled(row,values) ? edited[key][index++] : row)};
}

// 直接編輯原始索引，互斥情境的同秒影格不會一起改動。
// 拖離隊員後改存絕對座標，單改朝向時保留原本的身分參照。
export function editBoss(data, index, {position, face}) {
  const keys = data.boss.keys.slice();
  const key = {...keys[index]};
  if (position) key.at = encodePoint(data, typeof key.at === "string" ? key.at : [], position);
  if (face !== undefined) {
    if (face === null) delete key.face;
    else if (Number.isFinite(face) && face >= 0 && face <= 359) key.face = face;
    else throw new Error("朝向必須在 0–359 度之間");
  }
  keys[index] = key;
  return {...data,boss:{...data.boss,keys}};
}
