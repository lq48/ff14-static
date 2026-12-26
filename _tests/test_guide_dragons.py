"""五龍前置知識以原生攻略區塊呈現，測試僅使用模擬資料。"""
import asyncio
from lib import OUT, async_playwright, browser
from test_guide_drill import article, writes
from test_guide_phases import heading, paragraph

SUMMARY = """| 小龍 | 技能 | 辨識與效果 | 怎麼做 |
| --- | --- | --- | --- |
| 火角 | 火球 | 火線連 1 人，命中範圍內的人都會中火 | 依序 8、1、7、8 人吃火。有冰可抵銷，有火再吃會倒地 |
| 冰爪 | 寒冰球 | 每次只打 1 人，依序點遍全隊 | 不用躲冰。有火可抵銷，有冰再吃會倒地 |
| 雷翼 | 雷點名 | 2 人帶雷，約 5 秒後在身邊爆炸 | 按順位左右散開，避免炸傷隊友並造成麻痺 |
| 光牙 | 救世之翼 | 隨機 1 人腳下出現大白圈 | 疊好誘導，圈出就走。炸完留下的小白圈給死宣者踩 |
| 暗尾 | 死亡宣告 | 2 或 3 人獲得倒數，歸零即死 | 看初始秒數，6 秒踩第一圈、10 秒踩第二圈、16 秒踩第三圈 |"""
TIMES = """| 台詞 | 處理順序 |
| --- | --- |
| 台詞一 | 雙雷散開 → 3 號放圈 → 4 號吃一火 → 回踩 3、4 解死宣 → 二火單吃＋雙雷 |
| 台詞二 | 4 號分攤 → 鋼鐵 3、4、A／月環 4、A、2 解死宣＋雙雷 → 三火 7 人吃 |
| 台詞三 | 凶鳥衝分散 → 鋼鐵直奔 3／月環後回 4 → 八人吃四火 → 雙雷散開 → 鋼鐵 3、4、A／月環 4、A、2 解死宣 |"""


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
    assert await p.locator(".bul b").all_text_contents() == ["作者文字"]*5
    assert await p.locator(".bul .gi-r").count() == 5
    await p.wait_for_function("""()=>[...document.querySelectorAll(".dg-summary img")].filter(i=>i.naturalWidth).length===4""")
    assert [await plot.locator(".dg-rail i").count() for plot in await p.locator(".dg-time").all()] == [15, 13, 14]
    assert await p.locator(".dg-fire b").all_text_contents() == ["8 人","1 人","7 人","8 人"]
    assert await p.locator(".dg-pair").count() == 4
    assert not await p.locator(".dg-bolt").count()
    assert await p.locator(".dg-doom thead th").all_text_contents() == ["死宣","台詞一","二、三鋼鐵","二、三月環"]
    assert await p.locator(".dg-doom tbody td").all_text_contents() == [
        "3 號","3 號","4 號",  # 6 秒
        "4 號","4 號","A 點",  # 10 秒
        "—","A 點","2 號",    # 16 秒
    ]
    assert "16 秒" in await p.locator(".dg-doom").inner_text()
    assert await p.locator(".dg-round").count()==3 and not await p.locator(".dg-box[open]").count()
    for idx, line in enumerate(TIMES.splitlines()[2:]):
        items = p.locator(".dg-round").nth(idx).locator("li")
        assert await items.evaluate_all("els=>els.map(el=>el.lastChild.textContent)") == line.split("|")[2].strip().split(" → ")
    assert await p.locator(".dg-round").first.locator("li").last.locator("img").count() == 2
    assert await p.locator(".dg-round").nth(1).locator("li").nth(1).locator("img").count() == 2
    assert await p.locator(".dg-summary [data-status]").evaluate_all("els=>els.map(el=>el.dataset.status)") == ["215595","215596","215597","215503"]
    await p.locator(".dg-route").screenshot(path=f"{OUT}/dragons-time.png")
    await p.locator(".dg-doom").screenshot(path=f"{OUT}/dragons-doom.png")
    await p.locator(".dg-summary").screenshot(path=f"{OUT}/dragons-overview.png")
    await p.locator(".dg-mix").screenshot(path=f"{OUT}/dragons-mix.png")
    box = p.locator(".dg-box").first
    await box.locator("summary").click()
    focus = box.get_by_role("button",name="雷翼")
    await box.get_by_role("button",name="火角").click()
    assert "一火 00:37–00:42" in await box.locator(".dg-readout").inner_text()
    await focus.click()
    assert await box.locator("button[aria-pressed=true]").count() == 1
    assert await focus.get_attribute("aria-pressed") == "true"
    assert "00:30–00:36、00:55–01:01" in await box.locator(".dg-readout").inner_text()
    for mark in await p.locator(".dg-rail i").all():
        for stamp in (await mark.get_attribute("title")).split()[-1].split("–"):
            assert "." not in stamp or stamp.endswith(".5"), stamp
    for idx, times in enumerate([
        ["00:40–00:43", "小圈 00:44", "00:44–00:47", "小圈 00:48"],
        ["01:08–01:11", "小圈 01:12", "小圈 01:16.5", "小圈 01:20.5"],
        ["01:44.5–01:47.5", "小圈 01:48.5", "小圈 01:53", "小圈 01:57"],
    ]):
        light = p.locator(".dg-box").nth(idx).get_by_role("button",name="光牙",include_hidden=True)
        label = await light.get_attribute("aria-label")
        assert all(t in label for t in times), label
    await box.screenshot(path=f"{OUT}/dragons-detail.png")
    await focus.press("Enter")
    assert not await box.locator(".dg-readout").inner_text()
    await box.locator("summary").click()
    assert not await p.is_visible(".dg-time") and await p.is_visible(".dg-summary")
    for detail in await p.locator(".dg-box summary").all():
        await detail.click()
    for width in [390, 320, 820]:
        await p.set_viewport_size(dict(width=width,height=850))
        assert await p.evaluate("""()=>[...document.querySelectorAll('.dg-table,.dg-pair,.dg-visual,.dg-table td,.dg-round,.dg-time,.dg-doom,.dg-round li')]
            .every(n=>n.scrollWidth<=n.clientWidth+1)"""), width
        if width==390:
            await p.emulate_media(color_scheme="dark")
            await p.locator(".dg-round").first.screenshot(path=f"{OUT}/dragons-phone.png")
            await p.locator(".dg-summary").screenshot(path=f"{OUT}/dragons-summary.png")
    await p.set_viewport_size(dict(width=1440,height=900))
    await p.click('[data-desk="study"]')
    await p.locator(".g-jump").select_option(label=await p.locator('.g-jump option',has_text="五龍出招時間軸").inner_text())
    assert await p.is_visible(".dg-route") and not await p.is_visible(".dg-mix")
    if not await box.locator(".dg-time").is_visible():
        await box.locator("summary").press("Enter")
    assert await p.is_visible(".dg-time") and not await p.is_visible(".dg-mix")
    assert not errors and not await writes(p), errors
    await p.context.close()
    print("PASS 五龍圖解、狀態圖示、時間軸、手機與逐步閱讀均保留原文且不寫入")

    bs = sample()
    next(block for block in bs if block['id']=="times")['text'] = TIMES.replace("台詞一", "測試 <img>")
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
