"""僅靠測試資料載入另一種演練，驗證實際 SVG、時間軸、閱讀與校對分支。"""
import asyncio
import copy
import json
import subprocess
from pathlib import Path

from lib import OUT, REPO, async_playwright, browser
from test_guide_drill import SRC, TEMPLATE, article, export_file, writes

DATA = json.loads((Path(__file__).parent / "fixtures/drill-generic.json").read_text(encoding="utf8"))
SAMPLE = dict(id="sample", t="drill", src=SRC, data=json.dumps(DATA, ensure_ascii=False), start=4)
NAEL = dict(id="nael", t="drill", src=SRC, start=33.55, cap="確認第一輪雙雷的位置，再試著重新抽點名。")
ENTRY = '.g-drill [data-a="proofread"]'
ORDER = '.na-options [data-option="0"]'

CHECK = r"""
import assert from "node:assert/strict";
import fs from "node:fs";
import {validateDrill, drawAssignment, resolveDrill} from "./arena-drill.js";
import {moveAt, nudge, branchView, writeBranch} from "./drill-calibrate.js";
const data=JSON.parse(fs.readFileSync("_tests/fixtures/drill-generic.json"));
assert.deepEqual(validateDrill(data),[]);
for (const [key,edit,pattern] of [
  ["方向", d=>d.effects[0].dir=360,/dir/],
  ["扇形", d=>d.effects[0].angle=361,/angle/],
  ["零角度", d=>d.effects[0].angle=0,/angle/],
  ["旋轉", d=>d.effects[2].rot=-1,/rot/],
  ["高度", d=>d.effects[2].h=0,/\.h/],
  ["箭頭", d=>d.effects[3].width=-1,/width/],
  ["未知時間影格", d=>d.effects[0].time.frame="無",/time.frame/],
  ["未知連線身分", d=>d.effects[4].to.who="無",/未知身分/],
  ["跨情境影格", d=>d.effects[3].when.order="east",/情境不存在/],
  ["未宣告選項", d=>d.text[2].when.bad="east",/when.bad/],
  ["未宣告值", d=>d.moves[1].when.order="wrong",/when.order/],
  ["選項重複", d=>d.options[0].choices[1].id="north",/重複/],
  ["王登場", d=>d.boss.appear="2",/appear/],
  ["未知外掛", d=>d.widgets=[{type:"script"}],/未知元件/],
  ["未知欄位", d=>d.effects[1].onload="run()",/未知欄位/]
]) {
  const d=structuredClone(data); edit(d);
  assert.match(validateDrill(d).join(" "),pattern,key);
}
console.log("PASS 新欄位拒絕 15 種不合法輸入");
const pick={order:"north"}, a=drawAssignment(data), view=branchView(data,pick);
assert.equal(moveAt(view,1,"引導",[-130,77]).moves[1].positions.引導,"boss+[-130,77]");
const shifted=writeBranch(data,pick,"moves",nudge(view,"moves",1,1));
assert.deepEqual(validateDrill(shifted),[]);
assert.equal(resolveDrill(shifted,a).overlays[0].time,4.1);
assert.equal(resolveDrill(shifted,{...a,options:{order:"east"}}).overlays[0].time,4);
assert.equal(shifted.moves[2],data.moves[2]);
console.log("PASS 互斥影格可同秒，時間綁定跟隨調整，另一條分支保持原時刻");

for (const [edit,pattern] of [
  [k=>k[2].time=2,/boss.keys.*遞增/],
  [k=>k[2].time=1,/boss.keys.*遞增/],
  [k=>k[1].face=360,/face/],
  [k=>k[2].face=-1,/face/],
  [k=>k[1].at.who="不存在",/未知身分/],
  [k=>k[1].at.frame="無",/at.frame/],
  [k=>k[0].at.frame="東側定位",/情境不存在/],
  [k=>k[0].when.order="無",/when.order/],
  [k=>k[3].at="boss",/參照自己/],
  [k=>k[4].at="@Z",/參照點/]
]) {
  const d=structuredClone(data); edit(d.boss.keys);
  assert.match(validateDrill(d).join(" "),pattern);
}
const cycle=structuredClone(data);
cycle.moves[0].positions.引導="boss+[1,2]";
assert.match(validateDrill(cycle).join(" "),/循環參照/);
console.log("PASS 王的影格依情境檢查時間、角度、座標和影格身分參照");
// 固定點名時額外身分落在 ST，王只會找 MT 或 H1。重抽後才可能是同一人。
const hidden=structuredClone(data);
hidden.draws.push({kind:"one",ids:["額外"],fixed:["ST"]});
hidden.priority.unshift("額外");
hidden.moves[0].positions.額外="boss+[0,10]";
hidden.moves[0].group="boss";
const issues=validateDrill(hidden);
for (const field of ["group","positions.額外"]) {
  assert.ok(issues.some(s=>s.includes("moves[0]."+field) && s.includes("起點") && s.includes("循環參照")));
}
hidden.moves[0].group="@A";
hidden.moves[0].positions.額外="@B+[0,10]";
hidden.moves[1].group="boss";
assert.deepEqual(validateDrill(hidden),[]);
console.log("PASS 王引用的影格禁止人群與任何身分回指王，指出欄位與影格 id，其他影格仍可使用 boss");
const north=resolveDrill(data,a),east=resolveDrill(data,{...a,options:{order:"east"}});
assert.deepEqual(north.bossAt(2),{position:north.moves[0][1][a.ids.引導],face:350});
assert.deepEqual(east.bossAt(2),{position:east.moves[0][1][a.ids.連線],face:90});
assert.deepEqual(north.bossAt(3).position,[-100,0]);
assert.deepEqual(north.bossAt(5),{position:[50,50],face:0});
assert.deepEqual(north.bossAt(6),{position:[100,100],face:10});
assert.deepEqual(north.bossAt(8),{position:[258,0],face:10});
assert.equal(north.bossAt(4.5).face,353.125);
assert.equal(north.bossAt(5.5).face,6.875);
const sample=north.layersAt(north.bossAt(5));
assert.deepEqual(sample.overlays.at(-1).at,[50,50]);
assert.equal(sample.overlays.at(-1).dir,0);
const {x,y}=sample.effects[0].layer;
assert.deepEqual([x,y],[65,30]);
const follow=structuredClone(data);
follow.moves.at(-1).group="boss+[1,2]";
assert.deepEqual(resolveDrill(follow,a).moves.at(-1)[1].ST,[259,2]);
console.log("PASS 依情境跳向指定身分，朝向 350° 經北轉到 10°，省略沿用，判定與跑位跟著當時的王");
"""


async def seek(p, seconds):
    await p.eval_on_selector(".na-seek", """(el,t)=>{
      el.value=t;el.dispatchEvent(new Event("input"));
    }""", seconds)


async def picture(p, label, mobile):
    await p.mouse.move(0,0)
    await p.screenshot(path=f"{OUT}/{label}-{'mobile' if mobile else 'desktop'}.png")


async def play(p):
    await p.click(".g-drill .na-full")
    await p.wait_for_selector("dialog.na-app[open] .na-row")


async def check_fixture(b, mobile):
    p, requests, errors = await article(b,[SAMPLE],member=True)
    if not mobile:
        await p.set_viewport_size({"width":1440,"height":900})
    assert not await p.locator(ENTRY).count()
    await play(p)
    await seek(p,4)
    assert await p.inner_text(".na-title h2") == DATA["meta"]["title"]
    assert not await p.locator(".na-ice,.na-scenario,.na-segment,.na-key").count()
    assert "奈爾" not in await p.inner_text("dialog.na-app")
    assert not any(url.endswith("nael1.json") for url in requests)
    assert await p.locator("dialog.na-app").evaluate("d=>d.scrollWidth<=d.clientWidth+1")
    await picture(p,"generic",mobile)
    if not mobile:
        assert await p.input_value(ORDER) == "north"
        assert "北側扇形" in await p.inner_text(".na-phase")
        assert await p.get_attribute("[data-unit=MT]","data-world") == "-140,-90"
        assert await p.evaluate("""()=>{
          const inside=(name,x,y)=>{
            const node=document.querySelector('[data-shape='+name+']');
            const point=new DOMPoint(x,y).matrixTransform(node.transform.baseVal.consolidate().matrix.inverse());
            return node.isPointInFill(point);
          };
          return inside('fan',0,-225)&&!inside('fan',0,-227)&&!inside('fan',90,-100)
            &&inside('rect',128,93)&&!inside('rect',128,-93)&&inside('rect',78,164)&&!inside('rect',128,0)
            &&inside('arrow',-170,12.5)&&!inside('arrow',-130,12.5);
        }""")
        await seek(p,1.99)
        assert "foe" not in await p.get_attribute(".na-board svg","data-hits")
        await seek(p,2)
        assert "foe" in await p.get_attribute(".na-board svg","data-hits")
        for t, transform in [(5,"translate(50 -50) rotate(0)"),
                             (6,"translate(100 -100) rotate(10)"),
                             (7,"translate(258 0) rotate(10)"),
                             (4.5,"translate(15.625 -15.625) rotate(353.125)")]:
            await seek(p,t)
            assert await p.locator("[data-shape=fan]").last.get_attribute("transform")==transform
        print("PASS 實際扇形 SVG 隨王移動與轉向，倒轉時間仍一致")
        for t in [0.99,1,2.5,4,6.99,7]:
            await seek(p,t)
            if 1 <= t < 7:
                assert await p.evaluate("""()=>{
                  const line=document.querySelector('[data-shape=tether]');
                  return ['MT','H1'].every((role,i)=>{
                    const unit=document.querySelector('[data-unit='+role+']');
                    return unit.dataset.world===[line.getAttribute('x'+(i+1)),line.getAttribute('y'+(i+1))].join(',');
                  });
                }""")
            else:
                assert not await p.locator("[data-shape=tether]").count()
        await seek(p,4)
        await p.select_option(ORDER,"east")
        assert "東側扇形" in await p.inner_text(".na-phase")
        assert await p.get_attribute("[data-unit=MT]","data-world") == "-100,-150"
        assert "rotate(90)" in await p.get_attribute("[data-shape=fan]","transform")
        assert not await p.locator("[data-shape=arrow]").count()
        print("PASS 四種 SVG 圖形的幾何、連線兩端及起迄、王登場、情境切換同步影格／特效／文字")
    assert not errors and not await writes(p), errors
    await p.context.close()
    print("PASS 一般成員無校對入口，純 JSON 播放不含奈爾元件", "手機" if mobile else "桌機")


async def author(b):
    p, _, errors = await article(b,[NAEL,SAMPLE])
    await p.locator('[data-vb="sample"] [data-a=proofread]').wait_for()
    await p.click('[data-vb="sample"] '+ENTRY)
    await p.wait_for_selector(".cal[open]")
    assert await p.is_visible('[data-bid="sample"] .drill-fields')
    assert await p.inner_text(".cal-nav strong")=="北側定位"
    assert "東側定位" not in await p.inner_text(".cal-frames")
    assert "東側扇形" not in await p.inner_text(".cal-copy select")
    await p.fill(".cal-copy textarea","{引導} 沿箭頭移動")
    await p.click('.cal [data-time=moves] [data-dir="1"]')
    assert await p.inner_text('.cal [data-time=moves] output')=="00:04.10"
    assert await p.locator("[data-shape=fan]").count()==1
    await p.select_option(ORDER,"east")
    assert await p.inner_text(".cal-nav strong")=="東側定位"
    assert await p.input_value(".cal-copy textarea")==DATA["text"][3]["lines"][2]
    await p.click(".cal [data-apply]")
    await p.wait_for_selector("dialog.cal",state="detached")
    edited=await export_file(p,p.locator('[data-bid="sample"]'))
    expected=copy.deepcopy(DATA)
    expected["moves"][1]["time"]=4.1
    expected["text"][2]["lines"][2]="{引導} 沿箭頭移動"
    assert edited==expected and not await writes(p)
    assert await export_file(p,p.locator('[data-bid="nael"]'))==TEMPLATE
    assert not errors, errors
    await p.context.close()
    print("PASS 作者從第二張卡片進入校對，切換情境只編輯所選分支，套用不寫入資料庫")


async def boss_editor(b):
    from test_drill_calibrate import drag
    p, _, errors = await article(b,[SAMPLE])
    await p.click(ENTRY)
    menu, face, handle = ".cal-boss select", ".cal-boss input", ".cal-boss-handle"
    await p.select_option(menu,"2")
    assert await p.get_attribute(handle,"transform")=="translate(-200 0)"
    await p.fill(face,"20")
    await p.locator(face).blur()
    await p.select_option(ORDER,"east")
    await p.select_option(menu,"2")
    assert await p.get_attribute(handle,"transform")=="translate(200 0)"
    assert await p.input_value(face)=="90"
    await drag(p,handle,-20,30)
    assert await p.get_attribute(handle,"transform")=="translate(180 -30)"
    await p.click(".cal [data-undo]")
    assert await p.get_attribute(handle,"transform")=="translate(200 0)"
    await p.click(".cal [data-redo]")
    await p.select_option(menu,"6")
    await drag(p,handle,10,20)
    assert await p.get_attribute(handle,"transform")=="translate(110 -120)"
    await p.click(".cal [data-apply]")
    await p.wait_for_selector("dialog.cal",state="detached")
    edited=await export_file(p,p.locator('[data-bid="sample"]'))
    expected=copy.deepcopy(DATA)
    keys=expected["boss"]["keys"]
    keys[0]["face"]=20
    keys[1]["at"]=[180,30]
    keys[3]["at"]="@A+[110,-138]"
    assert edited==expected and not await writes(p) and not errors, errors
    await p.context.close()
    print("PASS 王的獨立影格可拖曳及復原重做，保留場標，修改朝向保留隊員參照，分支互不覆蓋")


async def resolution_failure(b):
    p, _, errors = await article(b,[NAEL],below_fold=True)
    # 只替換解析函式，驗證、抽選、播放器和校對都使用正式模組。
    shim = """
      export * from './arena-drill.js';
      import {resolveDrill as real} from './arena-drill.js';
      export function resolveDrill(...args) {
        if (window.failOnce) {
          window.failOnce=false;
          throw new Error('mock resolveDrill');
        }
        return real(...args);
      }
    """
    await p.route("**/arena-drill.js?v=*",lambda r:r.fulfill(body=shim,content_type="text/javascript"))
    try:
        await p.locator(".g-drill").scroll_into_view_if_needed()
        entry = ".g-drill .na-full"
        await p.wait_for_selector(entry)
        for action in [entry, ".na-shuffle", "[data-route=iron]", ".cal .na-shuffle"]:
            if action != entry:
                await p.click(ENTRY if action.startswith(".cal") else entry)
                await p.locator("dialog.na-app[open] .na-row").first.wait_for()
            await p.evaluate("window.failOnce=true")
            await p.click(action)
            alert = p.locator("dialog.na-app[open] [role=alert]")
            assert await alert.inner_text()=="無法載入演練資料，請關閉後重試。"
            assert not await p.evaluate("window.failOnce")
            await p.keyboard.press("ArrowRight")
            await p.click(".na-exit")
            await p.wait_for_selector("dialog.na-app",state="detached")
        assert not errors and not await writes(p), errors
        print("PASS 模擬解析失敗，初次播放、重抽、切換路線與校對都顯示錯誤卡片，可關閉並重開")
    finally:
        await p.context.close()


async def legacy(b,mobile):
    p, _, errors=await article(b,[NAEL])
    if mobile:
        await p.set_viewport_size({"width":390,"height":900})
    assert (await p.is_visible(ENTRY)) == (not mobile)
    await picture(p,"card",mobile)
    await play(p)
    await seek(p,39)
    await picture(p,"nael",mobile)
    assert not errors, errors
    await p.context.close()


async def old_json(b):
    data=copy.deepcopy(TEMPLATE)
    del data["meta"], data["widgets"]
    data["effects"]=[e for e in data["effects"] if e["type"]!="tether"]
    for e in data["effects"]:
        e.pop("visual",None)
    p, _, errors=await article(b,[dict(NAEL,data=json.dumps(data))])
    await play(p)
    await seek(p,39)
    assert await p.is_visible(".na-ice") and await p.locator(".na-line path").count()
    assert await p.locator(".na-scenario option").all_text_contents()==["隨機組合","一般雙雷","二火兼雷"]
    await p.select_option(".na-scenario","both")
    assert await p.input_value(".na-seek")=="52"
    assert not errors and not await writes(p), errors
    await p.context.close()
    print("PASS 舊 JSON 未改寫仍有原有點名、計數器、火連線與切換時間")


async def main():
    subprocess.run(["node","--input-type=module"],input=CHECK,text=True,cwd=REPO,check=True)
    async with async_playwright() as pw:
        b=await browser(pw)
        try:
            for mobile in (False,True):
                await check_fixture(b,mobile)
                await legacy(b,mobile)
            await author(b)
            await old_json(b)
            await boss_editor(b)
            await resolution_failure(b)
        finally:
            await b.close()


if __name__=="__main__":
    asyncio.run(main())
