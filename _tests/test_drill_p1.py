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
    assert.ok(model.moves.every(([,ps])=>roles.every(k=>Math.hypot(...ps[k])<300)));
    // 非點名者的圖示也要完全離開爆散圈，不能只檢查是否同站圈心。
    for(const e of model.overlays.filter(x=>x.type==="circle" && x.size===103)){
      const ps=Object.values(at(Math.round(e.time+e.duration)));
      for(const p of ps)assert.ok(same(e.at,p)||Math.hypot(p[0]-e.at[0],p[1]-e.at[1])>e.size+19);
    }
    if(name==="fire"){
      for(const [t,key] of [[15,"first"],[35,"second"]]){
        const h=options[key]==="h2";
        const pile=group(t,at(t).H1);
        assert.deepEqual(pile.sort(),["D1","D2","H1","H3",h?"H2":"D3"].sort());
        assert.ok(pile.includes(pins.find(e=>e.until===t).role));
      }
    }else if(name==="orb"){
      for(const t of [60,83])assert.deepEqual(group(t,mark(1)),[options.target]);
      assert.equal(group(81,mark(1)).length,0);
    }else{
      const [x,y]=options.pair.slice(1);
      for(const t of [113,143]){
        assert.deepEqual(group(t,mark(1)),["D"+x]);
        assert.deepEqual(group(t,mark(2)),["D"+y]);
      }
      for(const n of [1,2])assert.equal(group(142,mark(n)).length,0);
      const pile=group(119,at(119).MT);
      assert.equal(pile.length,options.link==="apart"?7:8);
      assert.equal(pile.includes("H3"),options.link==="both");
      assert.ok(pile.includes(pins.find(e=>e.until===119).role));
    }
  }
  console.log("PASS P1",name,all.length,"種分支與場標");
}
"""
if __name__ == "__main__":
    subprocess.run(["node", "--input-type=module"], input=CHECK, text=True,
                   cwd=Path(__file__).resolve().parents[1], check=True)
