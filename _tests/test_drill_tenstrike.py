"""連擊的三重奏。以每次傷害的實際座標檢查接球、分散及兩次換位。"""
from pathlib import Path
import subprocess

CHECK = r"""
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {validateDrill,resolveDrill,drawAssignment} from './arena-drill.js';
const load=n=>JSON.parse(fs.readFileSync('data/drills/ucob-'+n+'.json'));
const d=load('p3-tenstrike'),{roles,waymarks}=load('p1-fire');
assert.deepEqual(validateDrill(d),[]);
assert.deepEqual(d.waymarks,waymarks);
assert.equal(d.meta.floor,'ucob-p3');
assert.ok(fs.readFileSync('guide.html','utf8').includes('drillTemplate("ucob-p3-tenstrike"'));
const meters=([x,y],[u,v]=[0,0])=>.07*Math.hypot(x-u,y-v);
const near=(a,b)=>Math.abs(a-b)<.001;
const model=vm.runInNewContext(fs.readFileSync('sim/ucob/tenstrike/plan.js','utf8')+'\n;tenstrikeModel');
assert.equal(model.plans.length,56);
assert.equal(model.fromNames('H1,H1,MT'),undefined);
for(const plan of model.plans){
  const {primary,reserve,outside,paths}=plan;
  assert.equal(new Set([...primary,...reserve,...outside]).size,8);
  assert.equal(model.fromNames(primary.map(i=>model.names[i]).reverse().join(',')),plan);
  for(const [side,row] of model.sides.entries()){
    const marked=row.filter(i=>plan.hit.includes(i)), free=row.filter(i=>!plan.hit.includes(i));
    if(marked.length)assert.equal(primary[side],marked[0]);
    if(marked.length>=2)assert.equal(primary[2],marked.at(-1));
    if(marked.length===3)assert.equal(primary[1-side],marked[1]);
    assert.equal(reserve[side],free[0]);
    if(free.length===2||free.length===4)assert.equal(reserve[2],free.at(-1));
  }
  for(const row of paths)for(let j=1;j<row.length;j++){
    assert.ok(meters(row[j][1],row[j-1][1]) <= 6.001*(row[j][0]-row[j-1][0]));
  }
  for(let tick=123;tick<=193;tick++){
    const points=paths.map(row=>model.routePoint(row,tick/10));
    for(const [i,p] of points.entries())for(let j=0;j<i;j++)assert.ok(meters(p,points[j])>4);
    if(tick===143||tick===183)for(const [k,pad] of model.pads.entries()){
      const player=(tick===143?primary:reserve)[k];
      assert.ok(meters(points[player],pad)<.001);
      assert.ok(points.every((p,i)=>i===player||meters(p,pad)>8));
    }
  }
}
console.log('PASS 全部 56 組紫標的補位、跑速、隕石流與兩輪黑球間距');
const cases=d.options.reduce((a,o)=>a.flatMap(v=>o.choices.map(c=>({...v,[o.id]:c.id}))),[{}]);
assert.equal(cases.length,8);
for (const options of cases) {
  const {moves,pauses,overlays,effects}=resolveDrill(d,{...drawAssignment(d,{fixed:true}),options});
  const at=t=>{
    const i=moves.findLastIndex(([time])=>time<=t);
    const [start,a]=moves[i],[end,b]=moves[i+1]??moves[i];
    const q=end===start?0:(t-start)/(end-start), u=q*q*(3-2*q);
    return Object.fromEntries(roles.map(k=>[k,a[k].map((x,j)=>x+(b[k][j]-x)*u)]));
  };
  const hits=t=>overlays.filter(e=>e.hit==='start'&&near(e.time,t));
  const marked=t=>overlays.filter(e=>e.name==='headmark'&&e.time<=t&&t<e.until).map(e=>e.role).sort();
  const within=(t,p,r)=>roles.filter(k=>meters(at(t)[k],p)<=r);
  assert.ok(moves.every(([,p])=>roles.every(k=>meters(p[k])<21)));
  const first=marked(249.6);
  assert.equal(first.length,3);
  assert.deepEqual(marked(253.7),first);
  const left=['H1','MT','ST','H2'],right=['D1','D2','D3','H3'];
  const west=left.filter(k=>first.includes(k)),east=right.filter(k=>first.includes(k));
  assert.equal(west.length,[2,1,3,0][options.v]);
  const targets=west.length===3?[west[0],west[1],west[2]]:
    east.length===3?[east[1],east[0],east[2]]:[west[0],east[0],(west.length===2?west:east)[1]];
  const caught=[];
  for (const t of [255.5,259.5]) {
    const eggs=hits(t).filter(e=>near(e.size*.07,8));
    assert.equal(eggs.length,3);
    for (const [i,key] of ['1','2','3'].entries()) {
      const p=waymarks.find(w=>w.name===key).position;
      assert.ok(eggs.some(e=>meters(e.at,p)===0));
      const team=within(t,p,8);
      assert.equal(team.length,1);
      assert.deepEqual(within(t,p,2),team);
      if(t===255.5)assert.equal(team[0],targets[i]);
      caught.push(team[0]);
    }
  }
  assert.equal(new Set(caught).size,6);
  const plan=model.fromNames(first.join(','));
  assert.equal(caught.join(),[...plan.primary,...plan.reserve].map(i=>model.names[i]).join());
  for(const t of [255.5,259.5])for(const [i,row] of plan.paths.entries()){
    assert.ok(meters(at(t)[model.names[i]],model.routePoint(row,t-241.2))<.1);
  }
  if(west.length===3)assert.ok(left.includes(caught[3]));
  if(east.length===3)assert.ok(right.includes(caught[4]));
  const meteors=[];
  for(let j=0;j<8;j++){
    const t=253.5+j, es=hits(t).filter(e=>near(e.size*.07,4));
    assert.equal(es.length,1);
    const team=within(t,es[0].at,4);
    assert.equal(team.length,1);
    meteors.push(team[0]);
  }
  assert.deepEqual(meteors.sort(),roles.slice().sort());
  // 第二輪頭標略早於第一輪傷害，逐步停在判定當下時只應看到新一輪。
  assert.deepEqual(marked(261.4),marked(265.7));
  assert.equal(marked(266.6).length,8);
  assert.deepEqual(marked(266.7),marked(270.7));
  assert.deepEqual(marked(271.7),[]);
  const shaken=[];
  for(const t of [266.7,271.7]){
    const cones=hits(t);
    assert.equal(cones.length,4);
    const bait=marked(t-1);
    assert.equal(bait.length,4);
    shaken.push(...bait);
    const puddles=effects.filter(e=>near(e.time,t+1.4)&&e.layer.type==='circle');
    assert.equal(puddles.length,4);
    for(const e of cones){
      assert.ok(e.type==='fan'&&e.angle===90&&near(e.size*.07,60));
      const inside=roles.filter(k=>{
        const [x,y]=at(t)[k], angle=Math.atan2(x,y)*180/Math.PI;
        return Math.abs((angle-e.dir+540)%360-180)<=45;
      });
      assert.equal(inside.length,1);
      assert.ok(bait.includes(inside[0]));
      assert.ok(puddles.some(({layer:l})=>near(l.size*.07,4)&&meters([l.x,l.y],at(t)[inside[0]])<.1));
    }
    const safe=waymarks.find(w=>w.name===(t===266.7?'3':'A')).position;
    assert.deepEqual(within(t,safe,3).sort(),roles.filter(k=>!bait.includes(k)).sort());
    for (const {layer:l} of puddles)
      for(let dt=1.4;t+dt<279.8;dt+=.1)assert.equal(within(t+dt,[l.x,l.y],4).length,0);
  }
  assert.equal(new Set(shaken).size,8);
  assert.equal(pauses.at(-1),279.8);
  assert.equal(within(279.8,[0,0],1).length,8);
  assert.equal(hits(279.8).length,1);
  console.log('PASS 連擊',options);
}
"""
if __name__ == "__main__":
    subprocess.run(["node", "--input-type=module"], cwd=Path(__file__).resolve().parents[1],
                   input=CHECK, text=True, check=True)
