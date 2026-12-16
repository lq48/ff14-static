"""以一般成員閱讀模擬攻略，測試演練的進場、焦點及狀態交接。"""
import asyncio
from lib import OUT, async_playwright, browser
from test_guide_drill import ASSETS, SRC, article, writes

CAP = "雙雷站位與二火點名"
SECOND = "ucob-p2-transition"
BLOCKS = [
    dict(id="intro", t="h", text="場地與分工"),
    dict(id="first", t="h", text="台詞一至第二次火球"),
    dict(id="tip", t="p", text="先看小隊列表，確認兩位雷點名。依優先順序分站王的左上、右上，其餘隊員在王身後集合。"),
    dict(id="one", t="drill", src=SRC, start=33.6, cap=CAP),
    dict(id="second", t="h", text="回顧轉場", sub=True),
    dict(id="two", t="drill", src=SECOND, start=4, mode="continuous"),
    dict(id="end", t="h", text="團隊筆記"),
]
ONE = '[data-vb="one"] .na-inline'
TWO = '[data-vb="two"] .na-inline'


async def shot(page, name):
    await page.mouse.move(0, 0)
    await page.evaluate("document.fonts.ready")
    await page.screenshot(path=f"{OUT}/inline-{name}.jpg", quality=94)


async def state(player):
    return await player.evaluate("""el => ({
        time:el.querySelector('.na-seek').value,
        scenario:el.querySelector('.na-scenario')?.value,
        option:el.querySelector('[data-option]')?.value,
        route:el.querySelector('[data-route][aria-pressed=true]')?.dataset.route,
        members:[...el.querySelectorAll('[data-unit]')].map(n=>[n.dataset.unit,n.dataset.world]),
        party:el.querySelector('.na-rows').innerHTML,
        text:el.querySelector('.na-call').textContent
    })""")


async def fullscreen(page, player):
    button = player.locator(".na-full")
    await button.scroll_into_view_if_needed()
    before, y = await state(player), await page.evaluate("scrollY")
    await button.click()
    modal = page.locator("dialog.na-app[open]")
    await modal.locator(".na-play").wait_for()
    assert await state(modal) == before
    await page.keyboard.press("Escape")
    await modal.wait_for(state="detached")
    assert await page.evaluate("scrollY") == y
    assert await state(player) == before


async def lazy(b):
    paragraphs = [dict(id=f"line{i}", t="p", text="隊員分工與事前說明") for i in range(54)]
    page, req, errors = await article(b, BLOCKS[:2]+paragraphs+BLOCKS[2:])
    first = page.locator(ONE)
    await page.wait_for_timeout(300)
    top = await first.evaluate("e=>e.getBoundingClientRect().top-innerHeight")
    assert top > 600 and not ASSETS.intersection(req), (top, req)
    await page.evaluate("d=>scrollBy(0,d-490)", top)
    await first.locator(".na-play").wait_for()
    assert await first.evaluate("e=>e.getBoundingClientRect().top>innerHeight")
    assert ASSETS.issubset(req) and SECOND+".json" not in req
    await page.locator('[data-vb="first"] .g-drill-hint button').click()
    await page.wait_for_function("s=>document.activeElement===document.querySelector(s)", arg=ONE)
    assert await first.evaluate("e=>e.getBoundingClientRect().top<innerHeight")
    assert not errors and not await writes(page), errors
    await page.context.close()
    print("PASS 離場地超過 600px 不下載，距視窗 490px 預載第一個演練，預告跳到指定場地")


async def desktop(b):
    p, _, errors = await article(b, BLOCKS)
    await p.set_viewport_size(dict(width=1440, height=1240))
    one, two = p.locator(ONE), p.locator(TWO)
    await one.locator(".na-play").wait_for()
    assert await p.locator(".g-drill-hint").count() == 2
    assert CAP in await p.inner_text('[data-vb="first"] .g-drill-hint')
    assert "絕巴哈 P2 轉場" in await p.inner_text('[data-vb="second"] .g-drill-hint')
    assert await p.locator(".toc a:has(.g-drill-tag)").evaluate_all("a=>a.map(x=>x.hash)") == ["#b-first", "#b-second"]
    assert await one.locator(".na-mode").input_value() == "step"
    assert await one.locator(".na-play").get_attribute("aria-label") == "播放"
    assert (await state(one))["time"] == "33.6"
    assert await one.locator(".na-row").count() == 8
    await p.evaluate("scrollTo(0,document.querySelector('#b-first').getBoundingClientRect().top+scrollY-84)")
    await shot(p, "article")
    await one.locator(".na-scenario").select_option("both")
    await one.locator("[data-route=iron]").click()
    await one.locator(".na-next").click()
    fixed = await state(one)
    await p.evaluate("window.oldRandom=Math.random;Math.random=()=>.999")
    await one.locator(".na-shuffle").click()
    await p.evaluate("Math.random=window.oldRandom")
    assert (await state(one))["time"] == "52"
    await one.locator(".na-next").click()
    random = await state(one)
    assert random["time"] == fixed["time"] and random["party"] != fixed["party"]
    assert random["route"] == "iron" and random["scenario"] == "both"
    await fullscreen(p, one)
    print("PASS 段落與目錄標記、預設逐步、指定起點、重新抽點名、全螢幕雙雷點名與路線、還原閱讀位置")

    await two.scroll_into_view_if_needed()
    assert await two.locator(".na-mode").input_value() == "continuous"
    await two.locator("[data-option]").select_option("intercard")
    await fullscreen(p, two)
    await one.locator(".na-mode").select_option("continuous")
    await one.locator(".na-speed").select_option("0.25")
    await one.locator(".na-hide").check()
    await one.locator(".na-play").click()
    await p.wait_for_function("s=>document.querySelector(s+' .na-seek').valueAsNumber>55", arg=ONE)
    assert not await one.locator(".na-call b").is_visible()
    assert not await one.locator(".na-call p").is_visible()
    assert not await one.locator(".na-phase").is_visible()
    await one.evaluate("el=>el.scrollIntoView({block:'center'})")
    await shot(p, "hidden")
    await two.locator(".na-play").click()
    assert await two.locator(".na-play").get_attribute("aria-label") == "暫停"
    assert await one.locator(".na-play").get_attribute("aria-label") == "播放"
    assert await one.locator(".na-call b").is_visible() and await one.locator(".na-call p").is_visible()
    await p.keyboard.press("Space")
    assert await two.locator(".na-play").get_attribute("aria-label") == "播放"
    paused = await state(two)
    await one.focus()
    await p.keyboard.press("Shift+ArrowRight")
    assert await state(two) == paused and (await state(one))["scenario"] == "both"
    await p.reload()
    await one.locator(".na-play").wait_for()
    assert await one.locator(".na-hide").is_checked()
    print("PASS 轉場情境、指定連續、互斥播放、隱藏說明與本機偏好、快捷鍵隔離")

    await p.click('[data-desk="study"]')
    await p.locator(".g-jump").select_option("1")
    await p.locator(".g-prose .g-drill-hint button").click()
    await one.locator(".na-play").wait_for()
    await p.keyboard.press("ArrowRight")
    assert (await state(one))["time"] == "35" and await p.input_value(".g-jump") == "1"
    await p.focus(".g-jump")
    await p.keyboard.press("ArrowRight")
    await two.locator(".na-play").wait_for()
    assert await p.input_value(".g-jump") == "2" and not await one.count()
    await p.keyboard.press("ArrowLeft")
    await one.locator(".na-play").wait_for()
    assert await p.input_value(".g-jump") == "1"
    assert not errors and not await writes(p), errors
    await p.context.close()
    print("PASS 逐步閱讀顯示預告，場內切換機制，場外切換段落")


async def mobile(b):
    p, _, errors = await article(b, BLOCKS, member=True)
    await p.set_viewport_size(dict(width=390, height=844))
    for sel in (ONE, TWO):
        player = p.locator(sel)
        await player.scroll_into_view_if_needed()
        await player.locator(".na-play").wait_for()
        assert await p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert await player.evaluate("""e=>e.scrollWidth<=e.clientWidth &&
            [...e.querySelectorAll('.na-control,.na-practice,.na-options,.na-panel')].every(x=>x.scrollWidth<=x.clientWidth)""")
        await player.locator(".na-shuffle").click()
        await player.locator(".na-play").click()
        await player.locator(".na-play").click()
        await fullscreen(p, player)
    await p.locator(ONE+" .na-next").click()
    await p.locator(ONE+" .na-title").evaluate("e=>scrollBy(0,e.getBoundingClientRect().top-78)")
    await shot(p, "mobile")
    await p.click(".tocm summary")
    assert await p.locator(".tocm a:has(.g-drill-tag)").evaluate_all("a=>a.map(x=>x.hash)") == ["#b-first", "#b-second"]
    assert await p.locator(".tocm .g-drill-tag").first.is_visible()
    await shot(p, "drawer")
    assert not errors and not await writes(p), errors
    await p.context.close()
    print("PASS 手機 390px 小隊、控制列和文章無水平溢位，抽屜只標示有演練的標題")


async def main():
    async with async_playwright() as pw:
        b = await browser(pw)
        try:
            await lazy(b)
            await desktop(b)
            await mobile(b)
        finally:
            await b.close()


if __name__ == "__main__":
    asyncio.run(main())
