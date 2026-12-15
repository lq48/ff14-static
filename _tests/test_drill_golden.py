"""只比對純函式。用 Node 的記憶體模組讀取原始演練，不改正式匯出或資料來源。"""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
TEST = r"""
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {validateDrill, drawAssignment, resolveDrill, statusAt} from "./arena-drill.js";

const source = readFileSync("arena-nael.js", "utf8")
  .replaceAll('from "./', 'from "' + pathToFileURL(process.cwd() + "/").href);
const legacy = await import("data:text/javascript;base64," +
  Buffer.from(source + "\nexport {commentary, waymarks, boss};").toString("base64"));
const raw = readFileSync("data/drills/ucob-p2-nael1.json", "utf8");
await legacy.loadDrill?.("data:application/json;charset=utf-8," + encodeURIComponent(raw));
const data = JSON.parse(raw);
const compact = JSON.stringify(data);
assert.deepStrictEqual(validateDrill(data), []);
console.log("PASS 演練資料通過驗證，原檔", raw.length, "字元，序列化", compact.length, "字元");
// 原演練的場標是 SVG 座標（向下為正），王與跑位是場地座標（向北為正）。
const svgMarks = data.waymarks.map(({name, position: [x, y], color}) => [name, x, y === 0 ? 0 : -y, color]);
assert.deepStrictEqual(svgMarks, legacy.waymarks);
assert.deepStrictEqual(data.boss, legacy.boss);
assert.ok(!Object.hasOwn(data, "anchors"));
console.log("PASS 七個場標轉為 SVG 後與原演練相同，王與站位共用場地座標");

function reject(name, change, reason) {
  const copy = structuredClone(data);
  change(copy);
  const errors = validateDrill(copy);
  assert.match(errors.join("，"), reason, name + "：" + errors);
  console.log("PASS 拒絕" + name);
}
reject("未知跑位身分", d => d.moves[2].positions["不存在"] = "@A", /未知身分/);
reject("未知狀態身分", d => d.statuses[0].who = "不存在", /未知身分/);
reject("未知文字身分", d => d.text[0].lines[1] = "{不存在}", /未知身分/);
reject("缺少頂層欄位", d => delete d.draws, /缺少欄位 draws/);
reject("缺少判定時間", d => delete d.effects[0].time, /缺少欄位 time/);
reject("時間運算式", d => d.moves[1].time = "33+2i", /數字秒數/);
reject("座標運算式", d => d.moves[1].group = "@A+[0,33+2i]", /座標/);
reject("超過每行 200 字", d => d.text[1].lines[1] = "雷".repeat(201), /200/);
reject("缺右括號", d => d.text[0].lines[1] = "{火2", /佔位符/);
reject("空佔位符", d => d.text[0].lines[1] = "{}", /佔位符/);
reject("巢狀佔位符", d => d.text[0].lines[1] = "{{火2}}", /佔位符/);
reject("函式", d => d.effects[0].at = () => 1, /純 JSON/);
reject("未知欄位", d => d.effects[0].onclick = "run()", /未知欄位/);
reject("存取器", d => Object.defineProperty(d, "text", {
  get() { throw new Error("不可呼叫 getter"); }
}), /存取器/);
reject("時間數值作為影格參照", d => d.effects[0].at.frame = 33.55, /參照影格/);
reject("不存在的影格", d => d.effects[0].at.frame = "未定義", /參照影格/);
reject("重複影格 id", d => d.moves[0].id = d.moves[2].id, /重複的影格/);
reject("重複場標", d => d.waymarks[1].name = d.waymarks[0].name, /場標重複/);
reject("未定義場標", d => d.waymarks.shift(), /參照點/);
reject("未知 rest 來源", d => d.draws.at(-1).from[0] = "未宣告", /未知身分/);
reject("rest 引用自身", d => d.draws.at(-1).minus = "雷2單", /未知身分/);
reject("未知 in 身分", d => d.text.at(-1).variants[0].in[0] = "未知", /未知身分/);
reject("未知 in 候選", d => d.text.at(-1).variants[0].in[1][0] = "未知", /未知身分/);
reject("混用文字條件", d => d.text.at(-1).variants[0].stack = true, /一種條件/);
reject("重複點名", d => d.draws[0].fixed[0] = d.draws[0].fixed[1], /不可重複/);
const limit = structuredClone(data);
// 分行填滿，避免單行上限掩蓋序列化大小的邊界。
while (JSON.stringify(limit).length < 59400) {
  limit.text.push({time: limit.text.length + 100, lines: ["字".repeat(200), "", ""]});
}
for (const row of limit.text) {
  const left = 60000 - JSON.stringify(limit).length;
  if (!left) break;
  row.lines[0] += "字".repeat(Math.min(200 - row.lines[0].length, left));
}
assert.equal(JSON.stringify(limit).length, 60000);
assert.deepStrictEqual(validateDrill(limit), []);
limit.text.at(-1).lines[1] += "字";
assert.match(validateDrill(limit).join(""), /60000/);
console.log("PASS 60000 字元可用，60001 字元拒絕");

const fixed = drawAssignment(data, {fixed: true});
const moved = structuredClone(data);
moved.moves[2].time = 33.75;
assert.deepStrictEqual(validateDrill(moved), []);
assert.deepStrictEqual(resolveDrill(moved, fixed).effects, resolveDrill(data, fixed).effects);
moved.waymarks.find(m => m.name === "A").position = [11, 116];
const shifted = resolveDrill(moved, fixed);
assert.deepStrictEqual(shifted.moves.at(-1)[1][fixed.ids["火2"]], [11, 116]);
const fire = shifted.effects.find(e => e.time === 57).layer;
assert.deepStrictEqual([fire.x, fire.y], [11, 116]);
console.log("PASS 改影格時間仍能引用，改動場標同步反映在跑位和判定");

const sample = structuredClone(data);
const literal = "0:55 → A / B (+20%) & <標記>！";
sample.text[0].lines = [literal, "⚡".repeat(200), "{火2}"];
delete sample.text[0].variants;
assert.deepStrictEqual(validateDrill(sample), []);
assert.deepStrictEqual(resolveDrill(sample, fixed).text[0], [30, literal, "⚡".repeat(200), fixed.ids["火2"]]);
console.log("PASS 放寬標點，保留原始文字與 200 個 Unicode 字元，只替換身分");

const optional = structuredClone(data);
optional.priority.unshift("雷2單");
optional.moves[0].positions = {"雷2單": [9, 10]};
optional.text[0].variants = [
  {stack: true, lines: ["單雷", "{雷2單}", ""]},
  {same: ["雷2單", "雷2單"], lines: ["未成立不能相等", "", ""]},
  {same: ["火2", "火2"], lines: ["原有 same", "", ""]}
];
assert.deepStrictEqual(validateDrill(optional), []);
const absent = drawAssignment(optional, {fixed: true, mode: "separate"});
assert.ok(!Object.hasOwn(absent.ids, "雷2單"));
const skipped = resolveDrill(optional, absent);
assert.deepStrictEqual(skipped.moves[0], resolveDrill(data, fixed).moves[0]);
assert.equal(skipped.text[0][1], "原有 same");
const present = drawAssignment(optional, {fixed: true, mode: "both"});
assert.equal(present.ids["雷2單"], present.ids["雷2a"]);
const selected = resolveDrill(optional, present);
assert.deepStrictEqual(selected.moves[0][1][present.ids["雷2單"]], [9, 10]);
assert.equal(selected.text[0][2], present.ids["雷2單"]);
optional.draws.at(-1).from.push("雷L");
assert.ok(!Object.hasOwn(drawAssignment(optional, {fixed: true, mode: "both"}).ids, "雷2單"));
console.log("PASS rest 僅在剩一人時成立，缺少身分時跳過跑位與文字分支，保留 same");

// 同一亂數串流各播放一次。原函式內部使用 Math.random，只在同步抽選期間代換。
function generator(seed) {
  let n = seed;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return n / 4294967296;
  };
}
function original(seed, mode) {
  if (seed === null) return legacy.targeting(false, mode);
  const saved = Math.random;
  try {
    Math.random = generator(seed);
    return legacy.targeting(true, mode);
  } finally {
    Math.random = saved;
  }
}
function identities(s) {
  return {
    "雷L": s.first[0], "雷R": s.first[1],
    ...Object.fromEntries(s.ice.map((k, i) => ["冰#" + (i + 1), k])),
    "短死": s.doom[0], "長死": s.doom[1],
    "火1": s.fire1, "火2": s.fire2, "雷2a": s.last[0], "雷2b": s.last[1],
    ...(s.last.includes(s.fire2) ? {"雷2單": s.last.find(k => k !== s.fire2)} : {})
  };
}
const modes = ["random", "both", "separate"];
const overlap = new Set();
const times = Array.from({length: 641}, (_, i) => (580 + i) / 20);
let cases = 0, comparisons = 0;
for (const seed of [null, ...Array.from({length: 200}, (_, i) => 0xC0FFEE + i)]) {
  for (const mode of modes) {
    const s = original(seed, mode);
    const key = "seed=" + seed + " mode=" + mode;
    if (mode === "random" && seed !== null) overlap.add(s.last.indexOf(s.fire2));
    const drawn = drawAssignment(data, seed === null ? {fixed: true, mode} : {mode, rng: generator(seed)});
    assert.deepStrictEqual(drawn.ids, identities(s), key + " 點名");
    for (const stack of [true, false]) {
      const label = key + " stack=" + stack;
      const assignment = {...drawn, stack};
      assert.deepStrictEqual(drawAssignment(data, {fixed: assignment, mode}), assignment, label + " 重播");
      const actual = resolveDrill(data, assignment);
      const expected = legacy.sequence(s, stack);
      assert.deepStrictEqual(actual.moves, expected.moves, label + " 跑位");
      assert.deepStrictEqual(actual.effects, expected.effects, label + " 判定");
      assert.deepStrictEqual(actual.text, legacy.commentary(s, stack), label + " 文字");
      // 一半正播，一半倒退。以整數刻度除以 20 避免累加誤差。
      for (let i = 0; i < times.length; i++) {
        const t = times[stack ? i : times.length - 1 - i];
        assert.deepStrictEqual(statusAt(data, assignment, t), legacy.conditions(s, t), label + " t=" + t);
        comparisons++;
      }
      cases++;
    }
  }
  if (seed === null) console.log("PASS 固定點名 × 三模式 × 分攤／鋼鐵");
}
assert.deepStrictEqual(overlap, new Set([-1, 0, 1]));
assert.equal(JSON.stringify(data), compact);
assert.equal(cases, 1206);
assert.equal(comparisons, 773046);
console.log("PASS 200 組亂數 × 三模式 × 分攤／鋼鐵，涵蓋兩個兼雷位置與不兼雷");
console.log("PASS 共", cases, "種情境，逐一比對", times.length, "個時間點，共", comparisons, "次狀態比對");
"""

if __name__ == "__main__":
    subprocess.run(["node", "--input-type=module"], input=TEST, text=True, cwd=ROOT, check=True)
