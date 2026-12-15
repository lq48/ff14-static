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
  Buffer.from(source + "\nexport {commentary};").toString("base64"));
const raw = readFileSync("data/drills/ucob-p2-nael1.json", "utf8");
const data = JSON.parse(raw);
const compact = JSON.stringify(data);
assert.deepStrictEqual(validateDrill(data), []);
console.log("PASS 演練資料通過驗證，原檔", raw.length, "字元，序列化", compact.length, "字元");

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
reject("文字夾帶程式", d => d.text[1].lines[1] = "<script>alert(1)</script>", /純文字/);
reject("函式", d => d.effects[0].at = () => 1, /純 JSON/);
reject("未知欄位", d => d.effects[0].onclick = "run()", /未知欄位/);
reject("存取器", d => Object.defineProperty(d, "text", {
  get() { throw new Error("不可呼叫 getter"); }
}), /存取器/);
reject("無法回溯的影格", d => d.effects[0].at.frame = 32, /參照影格/);
reject("重複點名", d => d.draws[0].fixed[0] = d.draws[0].fixed[1], /不可重複/);
const limit = structuredClone(data);
limit.text[0].lines[0] += "字".repeat(60000 - compact.length);
assert.equal(JSON.stringify(limit).length, 60000);
assert.deepStrictEqual(validateDrill(limit), []);
limit.text[0].lines[0] += "字";
assert.match(validateDrill(limit).join(""), /60000/);
console.log("PASS 60000 字元可用，60001 字元拒絕");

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
    "火1": s.fire1, "火2": s.fire2, "雷2a": s.last[0], "雷2b": s.last[1]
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
      const assignment = {ids: identities(s), stack};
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
