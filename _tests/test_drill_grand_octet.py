"""群龍的八重奏。逐一檢查站位、八條俯衝、白環、塔和旋風。"""
from pathlib import Path
import subprocess

CHECK = r"""
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {validateDrill,resolveDrill,drawAssignment} from './arena-drill.js';
const load=n=>JSON.parse(fs.readFileSync('data/drills/ucob-'+n+'.json'));
const d=load('p3-grand-octet'),{roles,waymarks}=load('p1-fire');
assert.deepEqual(validateDrill(d),[]);
assert.deepEqual(d.waymarks,waymarks);
assert.equal(d.meta.floor,'ucob-p3');
assert.ok(fs.readFileSync('guide.html','utf8').includes('drillTemplate("ucob-p3-grand-octet"'));
const meters=([x,y],[u,v]=[0,0])=>.07*Math.hypot(x-u,y-v);
const near=(a,b)=>Math.abs(a-b)<.001;
const cases=d.options.reduce((a,o)=>a.flatMap(v=>o.choices.map(c=>({...v,[o.id]:c.id}))),[{}]);
assert.equal(cases.length,12);
for(const options of cases){
  const {moves,overlays,effects,text,pauses}=resolveDrill(d,{...drawAssignment(d,{fixed:true}),options});
  const at=t=>{
    const i=moves.findLastIndex(([s])=>s<=t);
    const [start,a]=moves[i],[end,b]=moves[i+1]??moves[i];
    const q=end===start?0:(t-start)/(end-start), u=q*q*(3-2*q);
    return Object.fromEntries(roles.map(k=>[k,a[k].map((x,j)=>x+(b[k][j]-x)*u)]));
  };
  assert.ok(moves.every(([,p])=>roles.every(k=>meters(p[k])<21)));
  assert.equal(pauses.at(-1),343.1);
  const marks=overlays.filter(e=>e.name==='headmark');
  const icons=marks.filter(e=>e.color!=='#ffffff');
  assert.deepEqual(icons.map(e=>e.role).sort(),roles.slice().sort());
  assert.deepEqual(icons.map(e=>e.time),[310.8,310.8,312.8,314.8,316.8,318.8,327.8,337.1]);
  const last=icons.at(-1).role;
  assert.equal(last,['D2','MT','H3'][options.bait]);
  assert.equal(text.find(t=>t[0]===333.9)[2],(last==='MT'?'ST':'MT')+' 開坦 LB3');
  const angle=t=>{const [x,y]=at(t).MT;return (Math.atan2(x,y)*180/Math.PI+360)%360};
  assert.ok(Math.abs(angle(314.8)-[270,135,225,180][options.pos])<1);
  const sign=options.pos%2?1:-1;
  for(let i=0;i<26;i++){
    const t=314.8+i*.5;
    assert.ok(meters(at(t).MT)>19);
    assert.ok(sign*((angle(t+.5)-angle(t)+540)%360-180)>0);
  }
  const lines=overlays.filter(e=>e.type==='rect').sort((a,b)=>a.time-b.time);
  assert.equal(lines.length,8);
  for(const [i,l] of lines.entries()){
    const hit=[314.8,321.8,323.8,325.8,327.8,329.8,332.1,341.1][i];
    assert.equal(l.hit,'end');
    assert.ok(near(l.time+l.duration,hit));
    assert.ok(near(l.w*.07,[8,20,20,20,20,20,12,8][i]));
    const a=l.rot*Math.PI/180, [x,y]=l.at;
    const dist=([u,v])=>Math.abs((u-x)*Math.cos(a)-(v-y)*Math.sin(a));
    assert.ok(dist(at(l.time)[icons[i].role])<1);
    assert.ok(roles.every(k=>dist(at(hit)[k])>l.w/2));
  }
  const rings=marks.filter(e=>e.color==='#ffffff');
  assert.equal(rings.length,4);
  const circles=overlays.filter(e=>e.type==='circle'&&e.hit);
  const stack=circles.filter(e=>near(e.time,339.9));
  assert.equal(stack.length,1);
  assert.ok(near(stack[0].size*.07,5));
  for(const {role:k} of rings){
    assert.ok(roles.every(j=>j===k||meters(at(339.9)[k],at(339.9)[j])>5));
  }
  const marked=new Set(rings.map(e=>e.role));
  assert.equal(marked.size,4);
  assert.ok(rings.every(e=>near(e.time,334.8)));
  const victim=roles.find(k=>meters(at(339.9)[k],stack[0].at)<.01);
  assert.ok(marked.has(victim));
  assert.ok(text.find(t=>t[0]===339.9)[2].includes(victim));
  const towers=circles.filter(e=>near(e.time,341.9));
  assert.equal(towers.length,4);
  const soakers=new Set();
  for(const e of towers){
    assert.ok(near(e.size*.07,3));
    const soak=roles.filter(k=>meters(at(341.9)[k],e.at)<=3);
    assert.equal(soak.length,1);
    soakers.add(soak[0]);
    assert.ok(Math.abs(meters(at(341.1)[soak[0]],e.at)-3)<.6);
  }
  // 坦 LB3 範例同時呈現有、無白環者踩塔，單吃白環的人也留在原塔。
  assert.equal(soakers.size,4);
  assert.ok(soakers.has(victim));
  assert.ok([...soakers].some(k=>!marked.has(k)));
  assert.ok(towers.some(e=>[339.9,341.9].every(t=>meters(at(t)[victim],e.at)<=3)));
  const winds=effects.filter(e=>near(e.time,342.4));
  assert.equal(winds.length,4);
  for(const {layer:l} of winds){
    assert.ok(near(l.size*.07,1.25));
    for(const t of [342.4,342.7,343.1])assert.ok(roles.every(k=>meters(at(t)[k],[l.x,l.y])>1.25));
  }
  console.log('PASS 群龍',options);
}
"""
if __name__ == "__main__":
    subprocess.run(["node", "--input-type=module"], cwd=Path(__file__).resolve().parents[1],
                   input=CHECK, text=True, check=True)
