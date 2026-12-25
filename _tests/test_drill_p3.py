"""以 BMR UCOB bcd3087 的相對事件間隔及三補分工，檢查四段演練。"""
import subprocess
from pathlib import Path

CHECK = r"""
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {validateDrill,resolveDrill,drawAssignment} from './arena-drill.js';
const load=n=>JSON.parse(fs.readFileSync('data/drills/ucob-'+n+'.json'));
const {roles,waymarks}=load('p1-fire');
const near=(a,b)=>Math.abs(a-b)<.001;
const meters=([x,y],[a,b]=[0,0])=>Math.hypot(x-a,y-b)*.07;
const hitTime=e=>e.time+(e.hit==='end'?e.duration:0);
const guide=fs.readFileSync('guide.html','utf8');
for(const [name,total,finish] of [['quickmarch',8,60.6],['blackfire',18,104.4],['fellruin',32,155.8],['heavensfall',12,219.6]]){
  const d=load('p3-'+name);
  assert.deepEqual(validateDrill(d),[]);
  assert.deepEqual(d.waymarks,waymarks);
  assert.equal(d.meta.floor,'ucob-p3');
  assert.ok(guide.includes('drillTemplate("ucob-p3-'+name+'"'));
  const all=d.options.reduce((rows,o)=>rows.flatMap(row=>o.choices.map(c=>({...row,[o.id]:c.id}))),[{}]);
  assert.equal(all.length,total);
  for(const options of all){
    const model=resolveDrill(d,{...drawAssignment(d,{fixed:true}),options});
    const at=t=>{
      const i=model.moves.findLastIndex(([s])=>s<=t);
      const [start,a]=model.moves[i], [end,b]=model.moves[i+1]||model.moves[i];
      const q=end===start?0:(t-start)/(end-start), u=q*q*(3-2*q);
      return Object.fromEntries(roles.map(k=>[k,a[k].map((x,j)=>x+(b[k][j]-x)*u)]));
    };
    assert.equal(model.pauses.at(-1),finish);
    assert.ok(model.moves.every(([,p])=>roles.every(k=>meters(p[k])<21)));
    const hits=model.overlays.filter(e=>e.hit);
    const events=t=>hits.filter(e=>near(hitTime(e),t));
    function circles(t,r,count,people){
      const es=events(t);
      assert.equal(es.length,count);
      for(const e of es){
        assert.ok(e.type==='circle'&&near(e.size*.07,r));
        if(people!==undefined)assert.equal(roles.filter(k=>meters(at(t)[k],e.at)<=r).length,people,name+' '+t);
      }
      return es;
    }
    const lines=hits.filter(e=>e.type==='rect');
    const widths=lines.map(e=>Math.round(e.w*.07)).sort((a,b)=>a-b);
    for(const e of lines){
      const a=e.rot*Math.PI/180;
      for(const [x,y] of Object.values(at(hitTime(e))))assert.ok(Math.abs(x*Math.cos(a)-y*Math.sin(a))>e.w/2);
    }
    if(name==='quickmarch'||name==='heavensfall'){
      const winds=model.effects.filter(e=>near(e.layer.size*.07,1.25));
      assert.equal(winds.length,4);
      assert.ok(winds.every(e=>near(e.time-hitTime(lines[0]),1.3)));
      const big=circles(name==='quickmarch'?53:198.3,6,4,0);
      assert.ok(big.every(e=>e.duration===3&&e.hit==='end'));
    }
    if(name==='quickmarch'){
      assert.deepEqual(widths,[8,8,12]);
      circles(51,5,4,1); circles(55,5,1,3); circles(60.6,5,2,1);
      const cones=events(57.3);
      assert.equal(cones.length,3);
      assert.ok(cones.every(e=>e.type==='fan'&&e.angle===90));
      for(const k of roles){
        const [x,y]=at(57.3)[k];
        assert.equal(cones.filter(e=>Math.abs((Math.atan2(x,y)*180/Math.PI-e.dir+540)%360-180)<=45).length,k.startsWith('D')?0:1);
      }
    }else if(name==='blackfire'){
      assert.deepEqual(widths,[12]);
      circles(87.1,4,1,8); circles(96.1,5,1,4);
      const towers=circles(98,3,4,1);
      const assigned=roles.filter(k=>towers.some(e=>meters(at(98)[k],e.at)<=3));
      assert.deepEqual(assigned,roles.filter(k=>k===options.dd||(!k.startsWith('D')&&k!==options.tank&&k!==options.heal)));
      for(const t of [84.1,85.3,86.5,87.6,88.8])circles(t,6,1);
      for(const t of [94.2,95.8,97.5,99.1])circles(t,5,1);
    }else if(name==='fellruin'){
      const [l,j]=options.first==='先月環'?[140.5,143.6]:[143.6,140.5];
      const [moon]=events(l);
      assert.ok(near(moon.inside*.07,6)&&near(moon.size*.07,22));
      assert.ok(roles.every(k=>meters(at(l)[k],moon.at)<6));
      assert.deepEqual(circles(j,3,1,1)[0].at,at(j)[options.target]);
      for(const [i,k] of roles.entries())assert.deepEqual(at(147.1)[k],waymarks.find(m=>m.name===String(Math.min(i+1,3))).position);
      circles(147.5,5,2,1); circles(151,4,4,1);
    }else{
      assert.deepEqual(widths,[8,12]);
      circles(202.3,3,8,1);
      for(const k of roles){
        assert.ok(Math.abs(meters(at(199.9)[k])-9)<.06);
        assert.ok(Math.abs(meters(at(200.45)[k],at(199.9)[k])-11)<.1);
      }
      const fans=hits.filter(e=>e.type==='fan');
      assert.equal(fans.length,16);
      for(const e of fans){
        assert.equal(e.duration,3);assert.equal(e.angle,22.5);
        for(const [x,y] of Object.values(at(hitTime(e))))assert.ok(Math.abs((Math.atan2(x,y)*180/Math.PI-e.dir+540)%360-180)>11.25);
      }
      for(const t of [205.5,207.1,208.7])circles(t,5,1);
      circles(214.8,4,1,8);
    }
  }
  console.log('PASS',name,total);
}
"""
if __name__ == "__main__":
    subprocess.run(["node","--input-type=module"],cwd=Path(__file__).resolve().parents[1],
                   input=CHECK,text=True,check=True)
