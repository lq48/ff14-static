// node _tests/nael-lightning.mjs
import assert from 'node:assert/strict';
import { drawAssignment, validateDrill } from '../arena-drill.js';
import { readFileSync } from 'node:fs';

const drill = JSON.parse(readFileSync(new URL('../data/drills/ucob-p2-nael1.json', import.meta.url)));
const first = drill.draws.find(d => d.ids.includes('雷L'));
const second = drill.draws.find(d => d.ids.includes('雷2a'));
drill.draws = drill.draws.filter(d => d !== first);
drill.draws.splice(drill.draws.indexOf(second) + 1, 0, first);
first.fixed = [...drill.roles];
first.excludeIds = [...second.ids];
assert.deepEqual(validateDrill(drill), []);
let seed = 12;
const rng = () => (seed = seed * 16807 % 2147483647) / 2147483647;
for (const mode of ['random', 'both', 'separate']) {
  for (let i = 0; i < 100; i++) {
    const result = drawAssignment(drill, { mode, ...(i ? { rng } : {}) });
    const { 雷L, 雷R, 雷2a, 雷2b, 火2 } = result.ids;
    assert.equal(new Set([雷L, 雷R, 雷2a, 雷2b]).size, 4);
    if (mode !== 'random') assert.equal([雷2a, 雷2b].includes(火2), mode === 'both');
    assert.deepEqual(drawAssignment(drill, { mode, fixed: result }), result);
    result.ids.雷L = 雷2a;
    assert.throws(() => drawAssignment(drill, { mode, fixed: result }), /先前輪次重複/);
  }
}
first.excludeIds = ['未定義'];
assert.ok(validateDrill(drill).some(s => s.includes('未知身分')));
