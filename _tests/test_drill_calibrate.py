"""校對的純資料操作與作者／成員往返。僅使用模擬 Firestore。"""
import asyncio
import json
import subprocess

from lib import OUT, REPO, async_playwright, browser
from test_guide_drill import SRC, TEMPLATE, article, writes, export_file

PURE = r"""
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {drawAssignment,resolveDrill,validateDrill} from "./arena-drill.js";
import {identityAt,moveAt,nudge,sourceAt,editLine,historyOf,change} from "./drill-calibrate.js";
const raw = readFileSync("data/drills/ucob-p2-nael1.json", "utf8");
const d = JSON.parse(raw), a = drawAssignment(d), both = drawAssignment(d,{mode:"both"});
assert.equal(identityAt(d,2,a.ids,"H3"),"雷L");
assert.equal(identityAt(d,2,a.ids,"MT"),undefined);
assert.equal(identityAt(d,17,both.ids,both.ids.火2),"火2");
console.log("PASS 依影格與 priority 判別人群、特殊身分及二火兼雷");
const m = moveAt(d,2,"雷L",[-109.3,139.1]);
for(const i of [2,3]) assert.deepEqual(m.moves[i].positions,{雷L:"boss+[-109,82]",雷R:"boss+[75,58]"});
assert.equal(moveAt(d,3,"雷L",[-109,139],false).moves[2].positions.雷L,"boss+[-75,58]");
assert.deepEqual(moveAt(d,10,"短死",[7.6,10.1]).moves[10].positions.短死,[8,10]);
const g = moveAt(d,1,undefined,[-3,12]);
assert.deepEqual(g.moves.slice(0,5).map(x=>x.group),[...Array(4).fill("@4+[-3,12]"),"@3"]);
assert.equal(g.moves[6].group,"@4");
assert.equal(moveAt(d,8,null,[8,113]).moves[8].group,"@A+[8,-1]");
assert.deepEqual(g.moves[2].positions,d.moves[2].positions);
console.log("PASS 身分及人群拖曳、取整、保留參照、雙向連動與取消連動");
const hit = resolveDrill(m,a).effects[0].layer;
assert.deepEqual([hit.x,hit.y],[-109,139]);
assert.deepEqual(m.effects,d.effects);
console.log("PASS 依影格與身分引用的判定圓跟著位置移動，原 effects 不變");
assert.equal(nudge(d,"moves",2,1).moves[2].time,33.65);
assert.equal(nudge(d,"text",2,-1).text[2].time,34.9);
for(const key of ["moves","text"]) {
  const sample = {...d,[key]:[{time:30},{time:30.1},{time:30.2}]};
  for(const dir of [1,-1]) assert.throws(()=>nudge(sample,key,1,dir),/遞增/);
}
console.log("PASS 影格與段落各自微調 0.1 秒，前後撞期都禁止");
assert.equal(sourceAt(d.text[0],a.ids,true),0);
assert.equal(sourceAt(d.text[0],a.ids,false),-1);
assert.equal(sourceAt(d.text[14],both.ids,true),0);
assert.equal(sourceAt(d.text[14],drawAssignment(d,{mode:"separate"}).ids,true),-1);
const v = editLine(d,0,0,2,"{雷L} 向左");
assert.equal(v.text[0].variants[0].lines[2],"{雷L} 向左");
assert.equal(resolveDrill(v,a).text[0][3],"H3 向左");
assert.deepEqual(v.text[0].lines,d.text[0].lines);
assert.deepEqual(editLine(d,0,-1,1,"{雷R}").text[0].variants,d.text[0].variants);
assert.deepEqual(validateDrill(v),[]);
console.log("PASS 使用播放時的分支與原始模板，保留佔位符");
const state = change(historyOf(d),"edit",m), undo = change(state,"undo");
assert.deepEqual(undo.data,d);
assert.deepEqual(change(undo,"redo").data,m);
assert.equal(change(undo,"edit",v).future.length,0);
assert.deepEqual(d,JSON.parse(raw));
console.log("PASS 復原、重做、另作修改清空重做，不改原物件");
"""

ENTRY = '[data-action="calibrate"]'
FILES = {"drill-calibrate.js", "drill-calibrate-ui.js", "drill-calibrate.css"}
BLOCK = dict(id="dd", t="drill", src=SRC, start=33.55)


async def shot(p, name):
    await p.screenshot(path=f"{OUT}/calibrate-{name}.png")


async def drag(p, selector, dx, dy, capture=False):
    x, y, scale = await p.locator(selector).evaluate("""el=>{
        const m=el.getScreenCTM();
        return [m.e, m.f, m.a];
    }""")
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + dx * scale, y - dy * scale, steps=8)
    if capture:
        assert "雷L" in await p.inner_text(".cal-coord")
        assert "boss+[-109,82]" in await p.inner_text(".cal-coord")
        await shot(p, "drag")
    await p.mouse.up()


async def author(b):
    p, req, errors = await article(b, [BLOCK])
    assert not await p.locator(ENTRY).count()
    await p.click("[data-a=edit]")
    await p.set_viewport_size({"width": 739, "height": 900})
    assert not await p.is_visible(ENTRY)
    await p.set_viewport_size({"width": 740, "height": 900})
    assert await p.is_visible(ENTRY)
    await p.set_viewport_size({"width": 1440, "height": 900})
    assert not FILES.intersection(req)
    await p.click(ENTRY)
    await p.wait_for_selector("dialog.cal[open]")
    assert FILES.issubset(req)
    assert await p.inner_text(".cal-nav strong") == "一雷站位"
    assert await p.get_attribute("[data-unit=H3]", "data-identity") == "雷L"
    await shot(p, "overview")
    print("PASS 只有桌機編輯中有入口，進入才載入校對程式與樣式")
    await p.click(".cal [data-next]")
    await p.click(".cal [data-prev]")
    await drag(p, ".na-pack", 12, -17)
    assert await p.get_attribute("[data-unit=MT]", "data-world") == "12,17"
    await p.click(".cal [data-undo]")
    assert await p.get_attribute("[data-unit=MT]", "data-world") == "0,0"
    await p.click(".cal [data-redo]")
    assert await p.get_attribute("[data-unit=MT]", "data-world") == "12,17"
    await p.click(".cal [data-reset]")
    assert await p.get_attribute("[data-unit=MT]", "data-world") == "0,0"
    print("PASS 上下格、人群拖曳、復原、重做與全部還原")
    await p.click(".cal [data-frame='0']")
    area = p.locator(".cal-copy textarea")
    assert "分支" in await p.inner_text(".cal-copy .cal-heading")
    assert "{雷L}" in await area.input_value()
    await area.fill("{雷L} 往王左上，{雷R} 往王右上。其餘六人在王下方集合。")
    await shot(p, "text")
    await area.fill("{不存在} 往左，{雷R} 往右。")
    await p.click(".cal [data-apply]")
    await p.locator(".cal-errors").wait_for()
    assert "text[0].variants[0]" in await p.inner_text(".cal-errors")
    assert not await writes(p)
    await shot(p, "error")
    p.once("dialog", lambda d: asyncio.create_task(d.dismiss()))
    await p.keyboard.press("Escape")
    assert await p.is_visible("dialog.cal")
    p.once("dialog", lambda d: asyncio.create_task(d.accept()))
    await p.click(".cal [data-exit]")
    await p.wait_for_selector("dialog.cal", state="detached")
    assert await export_file(p, p.locator('[data-bid="dd"]')) == TEMPLATE
    assert not await writes(p)
    print("PASS 無效分支列出錯誤，Esc 可取消離開，放棄後草稿及範本未變")
    await p.click(ENTRY)
    await p.wait_for_selector("dialog.cal[open]")
    await drag(p, "[data-unit=H3]", -34, 24, True)
    await p.evaluate("window.realRandom=Math.random;Math.random=()=>0.999")
    await p.click(".na-shuffle")
    assert await p.get_attribute("[data-unit=MT]", "data-identity") == "雷L"
    assert await p.get_attribute("[data-unit=MT]", "data-world") == "-109,-139"
    await p.evaluate("Math.random=window.realRandom")
    await p.click(".cal [data-frame='0']")
    await area.fill("{雷L} 往左，{雷R} 往右。")
    await p.click(".cal [data-frame='2']")
    await p.select_option(".cal-copy select", "2")
    await p.click('.cal [data-time=text] [data-dir="-1"]')
    await p.click(".cal [data-apply]")
    await p.wait_for_selector("dialog.cal", state="detached")
    assert "自訂資料" in await p.inner_text(".drill-actions")
    assert "已套用至草稿" in await p.inner_text("#toast") and not await writes(p)
    await p.click(ENTRY)
    await p.wait_for_selector("dialog.cal[open]")
    assert await p.get_attribute("[data-unit=H3]", "data-world") == "-109,-139"
    await p.click(".cal [data-exit]")
    await p.click("[data-a=done]")
    await p.wait_for_selector(".g-drill")
    blocks = (await writes(p))[-1]
    saved = json.loads(blocks[0]["data"])
    assert saved["moves"][2]["positions"]["雷L"] == saved["moves"][3]["positions"]["雷L"] == "boss+[-109,82]"
    assert saved["text"][2]["time"] == 34.9 and saved["text"][0]["lines"] == TEMPLATE["text"][0]["lines"]
    assert saved["text"][0]["variants"][0]["lines"][2] == "{雷L} 往左，{雷R} 往右。"
    assert saved["effects"] == TEMPLATE["effects"] and not errors, errors
    print("PASS 拖曳雷L、重抽、校對指定文字段落、套用只改草稿，重新開啟讀自訂內容，儲存後才寫入")
    await p.context.close()
    return blocks


async def reader(b, blocks):
    p, req, errors = await article(b, blocks, member=True)
    await p.set_viewport_size({"width": 1440, "height": 900})
    assert not await p.locator(ENTRY).count()
    await p.click(".g-drill .na-play")
    await p.wait_for_selector('.na-play[aria-label="暫停"]')
    # 擷取實際 Canvas 畫紫色判定圈的中心，轉回場地座標，避免只測資料解析結果。
    await p.evaluate("""()=>{
        const ctx=document.querySelector('.na-board canvas').getContext('2d');
        const stroke=ctx.stroke;
        ctx.stroke=function(...args){
          if(this.strokeStyle==='#c38bff'){
            const m=this.getTransform(), scale=this.canvas.width/692;
            window.centers.push([Math.round(m.e/scale-346),Math.round(346-m.f/scale)]);
          }
          return stroke.apply(this,args);
        };
        window.centers=[];
    }""")
    for role in ["H3","MT"]:
        if role == "MT":
            await p.evaluate("window.realRandom=Math.random;Math.random=()=>0.999")
            await p.click(".na-shuffle")
        await p.eval_on_selector(".na-seek", """el=>{
          el.value=33.55;el.dispatchEvent(new Event('input'));
        }""")
        assert await p.get_attribute(f"[data-unit={role}]", "data-world") == "-109,-139"
        await p.eval_on_selector(".na-seek", """el=>{
          window.centers=[];el.value=35;el.dispatchEvent(new Event('input'));
        }""")
        assert await p.evaluate("window.centers") == [[-109,139],[75,115]]
        assert role in await p.inner_text(".na-call b")
    assert not FILES.intersection(req) and not await writes(p) and not errors, errors
    await p.context.close()
    print("PASS 一般成員無入口且不下載校對工具，固定 H3 與重抽 MT 皆到新座標，Canvas 兩個判定圈正確")


async def main():
    subprocess.run(["node", "--input-type=module"], input=PURE, text=True, cwd=REPO, check=True)
    async with async_playwright() as pw:
        b = await browser(pw)
        try:
            await reader(b, await author(b))
        finally:
            await b.close()


if __name__ == "__main__":
    asyncio.run(main())
