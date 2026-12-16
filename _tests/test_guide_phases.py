"""階段導覽、前置知識、標題編輯。只使用模擬攻略。"""
import asyncio
from lib import OUT, async_playwright, browser
from test_guide_drill import SRC, article, writes

NAMES = ["轉場", "台詞一", "台詞二", "台詞三", "小龍俯衝", "第七靈災"]


def heading(id, text, **flags):
    return dict(t="h", id=id, text=text, **flags)


def paragraph(id, text):
    return dict(t="p", id=id, text=text)


def sample():
    blocks = [heading("intro", "場地方向與標記", kb=True),
              heading("north", "如何辨認場北", sub=True),
              paragraph("northText", "先確認 A 點的位置，再對照小地圖。")]
    for n, name in enumerate(NAMES, 1):
        flags = dict(key=True, span="01:00–01:35") if n == 3 else {}
        blocks.append(heading(f"p{n}", name, phase=True, **flags))
        if n == 3:
            blocks += [
                paragraph("lead", "先看自己的狀態，再看隊友的位置。確認雷點名和火連線後，再決定要跟隊伍集合，還是先離隊。"),
                heading("bolt", "雙雷站位", sub=True),
                paragraph("boltText", "兩名雷點名分別往左右散開，其他人留在集合點。等雷判定結束再回到人群。"),
                heading("why", "為什麼要先放雷再吃火？", sub=True, kb=True),
                paragraph("reason", "雷的判定比火球早。如果同時被點名，先到 A 點放雷，避免波及隊伍。"),
                paragraph("reason2", "放完雷後留在 A 點，等火球判定完成，再回到集合點。"),
                heading("fire", "第二次火球", sub=True),
                paragraph("fireText", "看到火連線後，先確認自己身上有沒有雷，再對照下方演練的小隊列表。"),
                dict(t="drill", id="demo", src=SRC, start=55, cap="觀察二火與雷的點名順序。")
            ]
        else:
            blocks.append(paragraph(f"text{n}", "確認場標與隊伍的相對位置。先看機制順序，再依自己的職責選擇站位。"*10))
    return blocks


async def shot(p, name):
    await p.mouse.move(0, 0)
    await p.evaluate("document.fonts.ready")
    await p.screenshot(path=f"{OUT}/phases-{name}.jpg", quality=94)


async def at_heading(p, id):
    await p.wait_for_function("""id=>{
      const target=document.getElementById('b-'+id).getBoundingClientRect();
      const bar=document.querySelector('.g-progress').getBoundingClientRect();
      const top=document.querySelector('.sitebar').getBoundingClientRect().bottom;
      return Math.abs(bar.top-top)<=1 && bar.height<=44 && target.height>0 &&
        target.top>=bar.bottom && target.top<bar.bottom+35 && target.bottom<=innerHeight;
    }""", arg=id)


async def reader(b):
    p, _, errors = await article(b, sample(), member=True)
    await p.set_viewport_size(dict(width=1440, height=900))
    nav = p.locator(".g-progress")
    assert await nav.locator(".g-phase > span:first-child").all_text_contents() == NAMES
    assert await nav.locator("[data-phase-target]").evaluate_all("a=>a.map(x=>x.dataset.phaseTarget)") == [
        "intro","p1","p2","p3","why","p4","p5","p6"]
    assert await nav.locator(".g-book").last.get_attribute("title") == "為什麼要先放雷再吃火？"
    assert await p.locator(".g-phase-card").count() == 6
    assert "★" in await nav.locator('[data-phase-target="p3"]').inner_text()
    for toc in (".toc", ".tocm"):
        assert "3. ★" in await p.locator(toc+' a[href="#b-p3"]').text_content()
        assert "📖" in await p.locator(toc+' a[href="#b-why"]').text_content()
    assert not await p.is_visible("#b-north") and not await p.is_visible('[data-vb="northText"]')
    assert await p.is_visible("#b-p1") and await p.is_visible("#b-fire")
    assert not await p.is_visible('[data-vb="reason"]')
    await nav.locator('[data-phase-target="p2"]').click()
    await at_heading(p,"p2")
    await p.eval_on_selector("#b-p3","e=>e.scrollIntoView()")
    await at_heading(p,"p3")
    await p.wait_for_selector('.g-phase[aria-current=step][data-phase-target="p3"]')
    assert await nav.locator(".g-phase-count").inner_text() == "3 / 6"
    assert await nav.locator(".done").all_text_contents() == NAMES[:2]
    colors = await nav.locator(".g-phase").evaluate_all("a=>a.map(e=>getComputedStyle(e).backgroundColor)")
    assert colors[0] == colors[1] and len(set(colors[:4])) == 3
    card = p.locator('[data-vb="p3"] .g-phase-card')
    assert await card.is_visible()
    text = await card.inner_text()
    assert all(x in text for x in ["階段 3 / 6", "01:00–01:35", "★ 重點"])
    assert await card.locator(".g-topics button").all_text_contents() == ["雙雷站位","第二次火球"]
    assert await card.locator(".g-drill-hint").count() == await p.locator(".g-drill-hint").count() == 1
    await p.wait_for_selector(".na-inline .na-play")
    await shot(p,"desktop")
    await card.screenshot(path=f"{OUT}/phases-card.jpg",quality=95)
    await nav.locator('[data-phase-target="p6"]').click()
    await p.wait_for_selector('.g-phase[aria-current=step][data-phase-target="p6"]')
    await nav.locator('[data-phase-target="p3"]').click()
    await at_heading(p,"p3")
    await card.locator('[data-phase-target="fire"]').click()
    await at_heading(p,"fire")
    await nav.locator('[data-phase-target="why"]').click()
    await at_heading(p,"why")
    assert await p.is_visible('[data-vb="reason"]')
    await nav.locator('[data-phase-target="p3"]').click()
    await at_heading(p,"p3")
    await shot(p,"expanded")
    await p.reload()
    await p.wait_for_selector('[data-vb="reason2"]')
    await p.click("#b-why button")
    await p.click('.toc a[href="#b-why"]')
    await at_heading(p,"why")
    assert await p.is_visible('[data-vb="reason"]')
    await p.click("#b-why button")
    await p.click('.toc a[href="#b-north"]')
    await at_heading(p,"north")
    assert await p.is_visible('[data-vb="northText"]')
    await p.click('[data-desk="maponly"]')
    assert await p.get_attribute("#b-why button","aria-expanded") == "false"
    await p.click('[data-desk="maponly"]')
    await p.click('[data-desk="study"]')
    await nav.locator('[data-phase-target="why"]').click()
    assert await p.is_visible('.g-lesson [data-vb="reason"]') and not await p.locator(".g-kb-toggle").count()
    assert await nav.locator(".g-phase-count").inner_text() == "3 / 6"
    await p.keyboard.press("ArrowRight")
    assert await p.is_visible("#b-fire")
    await nav.locator('[data-phase-target="p3"]').click()
    await p.click(".g-phase-card .g-drill-hint button")
    await p.wait_for_selector('.g-lesson .na-play')
    assert await p.is_visible("#b-fire")
    assert not errors and not await writes(p), errors
    await p.context.close()
    print("PASS 六階段、導讀與階段內知識、標題定位、閱讀進度、卡片及跨節演練")


async def mobile(b):
    p, _, errors = await article(b, sample(), member=True)
    await p.set_viewport_size(dict(width=390,height=844))
    toggle=p.locator(".g-progress-toggle")
    await toggle.click()
    await p.click('.g-phase-list [data-phase-target="p3"]')
    await at_heading(p,"p3")
    await p.wait_for_selector('.g-phase[aria-current=step][data-phase-target="p3"]',state="attached")
    assert await toggle.inner_text() == "階段 3/6 · 台詞二 ★"
    assert not await p.is_visible(".g-phase-list")
    assert await toggle.evaluate("""el=>{
      const s=getComputedStyle(el);
      return s.backgroundImage.includes("50%") && s.backgroundSize==="100% 3px";
    }""")
    await shot(p,"mobile")
    await toggle.click()
    assert await p.locator(".g-phase-list .g-phase:visible").count() == 6
    assert await p.evaluate("document.documentElement.scrollWidth<=innerWidth")
    await p.click('.g-phase-list [data-phase-target="why"]')
    await at_heading(p,"why")
    assert await p.is_visible('[data-vb="reason2"]')
    assert await p.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert not errors and not await writes(p), errors
    await p.context.close()
    print("PASS 390px 精簡進度、階段清單與前置知識跳轉，無水平溢位")


async def editor(b):
    p, _, errors = await article(b,[heading("a","導讀",kb=True),heading("b","集合")])
    assert not await p.locator(".g-progress,.g-phase-card,.g-kb").count()
    await p.click('[data-a="edit"]')
    def field(id,name):
        return p.locator(f'[data-b="{id}"][data-bf="{name}"]')
    assert await field("b","key").is_disabled()
    await field("a","phase").check()
    assert not await field("a","kb").is_checked()
    await field("a","key").check()
    await field("a","kb").check()
    assert not await field("a","phase").is_checked() and await field("a","key").is_disabled()
    await field("b","phase").check()
    await field("b","key").check()
    await field("b","span").fill("01:00–01:35")
    await p.click('[data-desk="preview"]')
    assert "01:00–01:35" in await p.inner_text(".g-phase-card")
    await p.click('[data-desk="back"]')
    assert not await writes(p)
    await p.click('[data-a="done"]')
    await p.wait_for_selector(".g-progress")
    assert (await writes(p))[-1] == [heading("a","導讀",kb=True),heading("b","集合",phase=True,key=True,span="01:00–01:35")]
    assert not errors,errors
    await p.context.close()
    print("PASS 無階段不啟用、編輯互斥與重點限制、預覽不寫入、沿用儲存流程")


async def main():
    async with async_playwright() as pw:
        b=await browser(pw)
        try:
            await reader(b)
            await mobile(b)
            await editor(b)
        finally:
            await b.close()


if __name__=="__main__":
    asyncio.run(main())
