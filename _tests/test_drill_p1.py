"""雙塔尼亞的固定職責、場標與所有選單情境。"""
import subprocess
from pathlib import Path

CHECK = r"""
import fs from "node:fs";
import assert from "node:assert/strict";
import {validateDrill,drawAssignment,resolveDrill} from "./arena-drill.js";
import {drillFloor} from "./drill-floors.js";
const file=id=>JSON.parse(fs.readFileSync("data/drills/ucob-"+id+".json"));
const {roles, waymarks}=file("p2-transition");
// 正式站 P2 已校正 3 號為 -132，其餘沿用共用場標。
waymarks.find(m=>m.name==="3").position=[0,-132];
const mark=n=>waymarks.find(m=>m.name===String(n)).position;
const same=(a,b)=>a.every((x,i)=>x===b[i]);
const floor=drillFloor("ucob-p1","test");
assert.ok(floor.includes('r="300"') && !floor.includes('<use'));
for(const name of ["fire","orb","pair"]){
  const d=file("p1-"+name);
  assert.deepEqual(validateDrill(d),[]);
  assert.deepEqual(d.waymarks,waymarks);
  assert.deepEqual(d.roles,roles);
  const all=d.options.reduce((rows,o)=>rows.flatMap(r=>o.choices.map(c=>({...r,[o.id]:c.id}))),[{}]);
  for(const options of all){
    const a=drawAssignment(d,{fixed:false,rng:()=>0.5});
    assert.deepEqual(Object.values(a.ids),roles);
    const model=resolveDrill(d,{...a,options});
    const at=t=>model.moves.findLast(([sec])=>sec<=t)[1];
    const group=(t,point)=>roles.filter(k=>same(at(t)[k],point));
    const pins=model.overlays.filter(e=>e.name==="headmark");
    const close=(a,b)=>Math.abs(a-b)<.001;
    const distance=(p,c)=>Math.hypot(p[0]-c[0],p[1]-c[1]);
    const hits=model.overlays.filter(e=>e.hit);
    const hitAt=e=>e.time+(e.hit==="end"?e.duration:0);
    const marksAt=t=>pins.filter(e=>close(e.until,t)).map(e=>e.role);
    assert.ok(JSON.stringify(d).length<=60000);
    assert.ok(!/碼|\d\s*[mM]\b|退仇/.test(JSON.stringify([d.meta,d.text])));
    assert.ok(model.moves.every(([,ps])=>roles.every(k=>Math.hypot(...ps[k])<300)));
    const wind=model.effects.filter(e=>close(e.layer.size*.07,1.25));
    const winds=name==="fire"?[12.5,32.1]:name==="pair"?[133.95]:options.route==="long"?[81.9]:[];
    assert.equal(wind.length,winds.length*4);
    for(const t of winds)assert.equal(wind.filter(e=>close(e.time,t)).length,4);
    // 讀條、落點與實際地火是分開的。場地半徑 21 米，畫布半徑 300。
    const pools=hits.filter(e=>close(e.size*.07,6));
    assert.equal(pools.length,{fire:0,orb:10,pair:20}[name]);
    for(const [i,e] of pools.entries()){
      assert.equal(e.hit,"start");
      if(i%5)assert.ok(close(e.time-pools[i-1].time,1.16));
      assert.ok(model.effects.some(z=>close(z.time,e.time+1.3)&&close(z.duration,11.7)&&
        z.layer.size===e.size&&same([z.layer.x,z.layer.y],e.at)));
    }
    for(const e of hits.filter(e=>e.type==="fan")){
      assert.ok(close(e.size*.07,12));assert.equal(e.angle,120);
      const tank=roles.filter(k=>{
        const [x,y]=at(e.time)[k],dx=x-e.at[0],dy=y-e.at[1];
        return Math.hypot(dx,dy)<=e.size&&Math.abs((Math.atan2(dx,dy)*180/Math.PI-e.dir+540)%360-180)<60;
      });
      assert.equal(tank.length,1);assert.ok(["MT","ST"].includes(tank[0]));
    }
    function fire(t,k,n){
      const e=hits.find(x=>close(hitAt(x),t));
      assert.ok(close(e.size*.07,4));
      assert.deepEqual(marksAt(t),[k]);
      const pile=group(t,e.at);
      assert.equal(pile.length,n);assert.ok(pile.includes(k));
      assert.deepEqual(roles.filter(r=>distance(at(t)[r],e.at)<=e.size),pile);
      if(n===5)assert.deepEqual(pile.sort(),["D1","D2","H1","H3",k==="H2"?"H2":"D3"].sort());
      else assert.ok(pile.includes("MT")&&pile.includes("ST"));
    }
    function orb(t,n,k){
      const e=hits.find(x=>close(hitAt(x),t));
      assert.ok(close(e.size*.07,8));assert.deepEqual(marksAt(t),[k]);
      assert.deepEqual(group(t,mark(n)),[k]);
      assert.ok(distance(at(t)[k],e.at)<e.size);
      for(const r of roles)if(r!==k)assert.ok(distance(at(t)[r],e.at)>e.size+19);
    }
    if(name==="fire"){
      fire(15.5,options.first,5);fire(35.1,options.second,5);
    }else if(name==="orb"){
      assert.ok(!hits.some(e=>close(e.size*.07,4)));
      orb(60.4,1,options.target);
      if(options.route==="long"){
        assert.equal(group(81.9,mark(1)).length,0);orb(83.5,1,options.next);
      }else assert.equal(pins.length,1);
    }else{
      for(const [l,r,p] of [[105,105.1,options.pair],[135.3,135.5,options.pair2],[154.2,154.3,"p13"]]){
        orb(l,1,"D"+p[1]);orb(r,2,"D"+p[2]);
      }
      for(const n of [1,2])assert.equal(group(133.95,mark(n)).length,0);
      fire(111.2,options.link,options.link==="H3"?8:7);
      assert.equal(group(111.2,at(111.2).MT).includes("H3"),options.link==="H3");
      fire(160.2,"H1",8);assert.equal(group(166.9,mark(3)).length,8);
    }
  }
  assert.equal(all.length,{fire:36,orb:18,pair:54}[name]);
  console.log("PASS P1",name,all.length,"種分支與場標");
}
"""
if __name__ == "__main__":
    subprocess.run(["node", "--input-type=module"], input=CHECK, text=True,
                   cwd=Path(__file__).resolve().parents[1], check=True)
