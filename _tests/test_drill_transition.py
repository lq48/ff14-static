"""絕巴哈 P2 轉場。用正式解析器檢查幾何，再以模擬攻略驗證實際播放器。"""
import asyncio
import subprocess
from lib import REPO, OUT, async_playwright, browser
from test_guide_drill import article, writes
from test_drill_generic import seek

SRC = "ucob-p2-transition"

CHECK = r"""
import assert from "node:assert/strict";
import fs from "node:fs";
import {validateDrill,drawAssignment,resolveDrill,enabled} from "./arena-drill.js";
const data=JSON.parse(fs.readFileSync("data/drills/ucob-p2-transition.json"));
assert.deepEqual(validateDrill(data),[]);
const roles=["MT","ST","H1","H2","H3","D1","D2","D3"];
assert.deepEqual(data.roles,roles);
assert.deepEqual(data.statuses,[]);
assert.equal(data.boss.appear,12);
const marks=Object.fromEntries(data.waymarks.map(m=>[m.name,m.position]));
assert.deepEqual(marks[4],[0,0]);
const midpoint=marks.A.map((v,i)=>(v+marks[4][i])/2);
const meteors=data.draws.find(d=>d.kind==="permutation").ids;
const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v);
const bearing=([x,y])=>(Math.atan2(x,y)*180/Math.PI+360)%360;
const delta=(a,b)=>Math.abs((a-b+540)%360-180);
const point=l=>[l.x,l.y];
console.log("PASS 轉場範本通過驗證，隕石流採完整排列且不以狀態預告點名");

let seed=0x117118;
const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const samples=Array.from({length:200},()=>drawAssignment(data,{fixed:false,rng}));
const landings=[];
for(const order of ["cardinal","intercard"]){
  const options={order}, first=order==="cardinal";
  const run=a=>resolveDrill(data,{...a,options});
  const model=run(drawAssignment(data));
  const frame=(m,t)=>m.moves.find(([time])=>time===t)[1];
  // 判定前已停穩，判定後才換位。確認兩端相同後，取該段的實際站位。
  const hold=(m,t)=>{
    const i=m.moves.findLastIndex(([time])=>time<t);
    assert.ok(m.moves[i+1][0]>t);
    assert.deepEqual(m.moves[i][1],m.moves[i+1][1]);
    return m.moves[i][1];
  };
  assert.deepEqual(frame(model,0).MT,marks[3]);
  const slots=[], positions=[hold(model,6),hold(model,9)];
  for (const [round,hit] of [6,9].entries()){
    const fans=model.overlays.filter(e=>e.type==="fan" && e.time+e.duration===hit);
    assert.equal(fans.length,8);
    const offset=(first?round:1-round)*22.5;
    for (const fan of fans){
      assert.equal(fan.time,round?8:4);
      assert.equal(fan.angle,22.5);
      assert.equal(fan.size,300);
      assert.deepEqual(fan.at,marks[4]);
      assert.equal(fan.dir%45,offset);
      slots.push(fan.dir);
    }
    // 直接檢查八人兩兩的最短距離，不依賴亂數是否抽到最接近的一對。
    const circles=model.effects.filter(e=>e.time===hit).map(e=>e.layer);
    assert.equal(circles.length,4);
    const maxRadius=Math.max(...circles.map(c=>c.size));
    for(const [i,role] of roles.entries()){
      const p=positions[round][role], dir=bearing(p);
      assert.ok(p[1]<=0 && Math.hypot(...p)<=300,role);
      assert.ok(fans.every(f=>delta(dir,f.dir)>f.angle/2),role);
      for(const other of roles.slice(i+1))
        assert.ok(distance(p,positions[round][other]) - 2*maxRadius >= 15);
    }
    for(const [line,radius] of [[["D1","MT","ST","D2"],158],[["D3","H1","H2","H3"],278]]){
      line.forEach((role,i)=>{
        const p=positions[round][role];
        const expected=(first?247.5:270)-i*45-round*22.5;
        assert.ok(delta(bearing(p),expected)<0.001 && Math.abs(Math.hypot(...p)-radius)<0.001,role);
      });
    }
  }
  assert.deepEqual(slots.sort((a,b)=>a-b),Array.from({length:16},(_,i)=>22.5*i));
  console.log("PASS",order,"兩輪各八道扇形完整交錯，八人站在安全格，逆時針換格，所有配對間距均達標");

  let minGap=Infinity;
  for(const a of samples){
    const m=run(a), seen=new Set();
    for(const [round,t] of [6,9].entries()){
      const hits=m.effects.filter(e=>e.time===t).map(e=>e.layer);
      assert.equal(hits.length,4);
      const p=hold(m,t);
      assert.deepEqual(p,positions[round]);
      const targets=meteors.slice(round*4,round*4+4).map(id=>a.ids[id]);
      for(const [i,c] of hits.entries()){
        assert.equal(c.type,"circle");
        const role=roles.find(k=>distance(p[k],point(c))===0);
        assert.ok(targets.includes(role) && !seen.has(role));
        seen.add(role);
        for(const d of hits.slice(i+1)){
          const gap=distance(point(c),point(d))-c.size-d.size;
          assert.ok(gap>=15);
          minGap=Math.min(minGap,gap);
        }
      }
    }
    assert.equal(seen.size,8);
    assert.deepEqual(m.bossAt(12).position,frame(m,12).MT);
  }
  console.log("PASS",order,"200 組點名各輪四人，兩輪不重複，最小圈邊間距",minGap);
  const key=data.boss.keys.find(k=>k.time===12 && enabled(k,options));
  assert.equal(key.at.who,"MT");
  assert.ok(data.moves.some(r=>r.id===key.at.frame && enabled(r,options) && r.time===12));
  const dive=frame(model,12);
  assert.deepEqual(dive,positions[1]);
  assert.deepEqual(frame(model,12.5),dive);
  assert.deepEqual(model.bossAt(12.5).position,dive.MT);
  landings.push(dive.MT);
  const splash=model.effects.filter(e=>e.time===12);
  assert.equal(splash.length,1);
  const {layer}=splash[0];
  assert.equal(layer.type,"circle");
  assert.deepEqual(point(layer),dive.MT);
  assert.deepEqual(roles.filter(r=>distance(dive[r],point(layer))<=layer.size),["MT"]);
  assert.equal(model.moves.at(-1)[0],18);
  const end=frame(model,18);
  assert.deepEqual(model.bossAt(18),{position:midpoint,face:0});
  assert.equal(end.MT[0],midpoint[0]);
  assert.ok(end.MT[1]>midpoint[1]);
  for (const r of roles.slice(1)) assert.deepEqual(end[r],marks[4]);
  assert.ok(data.widgets.some(w=>w.type==="strike" && w.role==="MT" && w.time===14));
  console.log("PASS",order,"月華衝綁定 MT 且只打 MT，拉王後面北停在 4 與 A 中點，七人回 4");
}
assert.notDeepEqual(...landings);
"""


async def playback(b, mobile):
    device = "mobile" if mobile else "desktop"
    page, requests, errors = await article(b, [dict(id="transition", t="drill", src=SRC)], member=True, below_fold=True)
    try:
        await page.set_viewport_size(dict(width=390, height=844) if mobile else dict(width=1440, height=960))
        assert "絕巴哈 P2 轉場" in await page.inner_text(".g-drill")
        assert SRC + ".json" not in requests
        await page.locator(".g-drill").scroll_into_view_if_needed()
        await page.click(".na-full")
        dialog = page.locator("dialog.na-app[open]")
        await dialog.locator(".na-row").first.wait_for()
        assert SRC + ".json" in requests and "ucob-p2-nael1.json" not in requests
        await page.mouse.move(0, 0)
        for order in ("cardinal", "intercard"):
            await page.select_option(".na-options [data-option]", order)
            for t in (0, 0.3, 1, 4, 5.99, 6, 8, 8.99, 9, 9.6, 11.99, 12, 14, 18):
                await seek(page, t)
                hits = (await dialog.locator(".na-board svg").get_attribute("data-hits")).split()
                assert ("foe" in hits) == (t >= 12)
                assert hits.count("circle") == (4 if t in (6, 9) else 1 if t == 12 else 0)
                assert await dialog.locator("[data-shape=rect]").count() == int(0.3 <= t < 9.6)
                assert await dialog.locator("[data-shape=fan]").count() == (8 if 4 <= t < 6 or 8 <= t < 9 else 0)
                assert not await dialog.locator(".na-debuffs img,.na-icons image").count()
                if t == 0:
                    assert await dialog.locator("[data-shape=arrow]").count() == 1
                    assert await dialog.locator(".na-total").text_content() == "8"
                if t == 18:
                    assert await dialog.locator(".na-total").text_content() == "7"
                if t in (0, 6, 9, 12, 18):
                    await page.screenshot(path=f"{OUT}/transition-{order}-{device}-{t:02d}.jpg", quality=94)
        assert not errors and not await writes(page), errors
        print("PASS", device, "兩種順序均按時顯示擊退、即死區、扇形、判定和王，未提前顯示點名")
    finally:
        await page.context.close()


async def main():
    subprocess.run(["node", "--input-type=module"], input=CHECK, text=True, cwd=REPO, check=True)
    async with async_playwright() as pw:
        b = await browser(pw)
        try:
            await playback(b, False)
            await playback(b, True)
        finally:
            await b.close()


if __name__ == "__main__":
    asyncio.run(main())
