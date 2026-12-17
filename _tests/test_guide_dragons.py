"""五龍前置知識以原生攻略區塊呈現，測試僅使用模擬資料。"""
import asyncio
from lib import OUT, async_playwright, browser
from test_guide_drill import article, writes
from test_guide_phases import heading, paragraph

SUMMARY = """| 小龍 | 技能 | 看到什麼 | 怎麼做 |
| --- | --- | --- | --- |
| 火角 | 火球 | 火線連到一人 | 依序 8、1、7、8 人吃火 |
| 冰爪 | 寒冰球 | 單人中冰 | 留在隊伍，靠火球解冰 |
| 雷翼 | 雷點名 | 兩人帶雷 | 按順位左右散開 |
| 光牙 | 救世之翼 | 腳下出現大白圈 | 集合誘導，圈出就躲 |
| 暗尾 | 死亡宣告 | 兩至三人有倒數 | 由短到長，各踩一個小白圈 |"""
TIMES = """| 小龍 | 台詞一 | 台詞二 | 台詞三 |
| --- | --- | --- | --- |
| 火角 | 00:37–00:43 一火、00:52–00:57 二火 | 01:19–01:24 三火 | 01:39–01:44 四火 |
| 冰爪 | 00:33–00:39、00:49–00:55 | 01:17–01:23 | 01:36–01:42、01:49–02:02 |
| 雷翼 | 00:30–00:35、00:55–01:00 | 01:15–01:20 | 01:42–01:47 |
| 光牙 | 00:42、00:46 | 01:12、01:16、01:20 | 01:48、01:52、01:56 |
| 暗尾 | 00:41 點兩人 | 01:09 點三人 | 01:45 點三人 |
| 奈爾 | 00:20 加護、00:36 月環 | 01:05 分攤、01:07 月環或鋼鐵 | 01:38 凶鳥衝、01:41 月環或鋼鐵 |"""


def sample():
    blocks = [heading("intro", "龍神的加護｜五龍機制", kb=True),
              heading("index", "五龍技能總覽", sub=True), paragraph("grid", SUMMARY)]
    for i, title in enumerate(["火角與冰爪｜冰火抵銷", "四次火球｜8・1・7・8", "雷翼｜雷點名",
                               "光牙與暗尾｜白圈與死宣", "死宣順序｜誰先踩圈"]):
        blocks += [heading(f"h{i}", title, sub=True),
                   dict(id=f"list{i}", t="ul", items=["先看自己的狀態。", "保留**作者文字**與 {{MT}} 圖示。"])]
    return blocks + [heading("timeline", "五龍出招時間軸", sub=True), paragraph("times", TIMES),
                     heading("next", "台詞一", phase=True), heading("again", "五龍技能總覽", sub=True),
                     paragraph("other", SUMMARY)]


async def check(b):
    p, _, errors = await article(b, sample(), member=True)
    assert not await p.is_visible(".dg-time")
    await p.set_viewport_size(dict(width=1440, height=900))
    await p.click('[data-phase-target="intro"]')
    assert await p.locator(".dg-summary").count() == 1
    assert await p.locator(".dg-pair .bul b").all_text_contents() == ["作者文字"]*5
    assert await p.locator(".dg-pair .gi-r").count() == 5
    await p.wait_for_function("""()=>[...document.querySelectorAll(".dg-summary img")].filter(i=>i.naturalWidth).length===4""")
    assert await p.locator(".dg-time .dg-rail i").count() == 30
    assert await p.locator(".dg-fire b").all_text_contents() == ["8 人","1 人","7 人","8 人"]
    await p.locator(".dg-box").screenshot(path=f"{OUT}/dragons-time.png")
    await p.locator(".dg-mix").screenshot(path=f"{OUT}/dragons-mix.png")
    focus = p.get_by_role("button", name="聚焦雷翼")
    await focus.click()
    assert await p.locator(".dg-dim").count() == 4
    await focus.press("Enter")
    assert not await p.locator(".dg-dim").count()
    await p.click(".dg-box summary")
    assert not await p.is_visible(".dg-time") and await p.is_visible(".dg-summary")
    await p.click(".dg-box summary")
    for width in [390, 320, 820]:
        await p.set_viewport_size(dict(width=width,height=850))
        assert await p.evaluate("""()=>[...document.querySelectorAll('.dg-table,.dg-pair,.dg-visual, .dg-table td')]
            .every(n=>n.scrollWidth<=n.clientWidth+1)"""), width
        if width==390:
            await p.emulate_media(color_scheme="dark")
            await p.locator(".dg-box").screenshot(path=f"{OUT}/dragons-phone.png")
            await p.locator(".dg-summary").screenshot(path=f"{OUT}/dragons-summary.png")
    await p.set_viewport_size(dict(width=1440,height=900))
    await p.click('[data-desk="study"]')
    await p.locator(".g-jump").select_option(label=await p.locator('.g-jump option',has_text="五龍出招時間軸").inner_text())
    assert await p.is_visible(".dg-time") and not await p.is_visible(".dg-mix")
    assert not errors and not await writes(p), errors
    await p.context.close()
    print("PASS 五龍圖解、狀態圖示、時間軸、手機與逐步閱讀均保留原文且不寫入")

    bs = sample()
    next(block for block in bs if block['id']=="times")['text'] = TIMES.replace("火角", "測試 <img>")
    p, _, errors = await article(b, bs)
    assert not await p.locator(".dg-time").count()
    assert "測試 <img>" in await p.locator('[data-vb="times"]').text_content()
    assert not errors and not await writes(p)
    await p.context.close()
    print("PASS 自訂標題或表格維持原本顯示與跳脫")


async def main():
    async with async_playwright() as pw:
        b = await browser(pw)
        try:
            await check(b)
        finally:
            await b.close()


if __name__ == "__main__":
    asyncio.run(main())
