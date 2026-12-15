"""以模擬 Firestore 測試演練區塊的編輯、閱讀權限與延後載入。"""
import asyncio
import json
from urllib.parse import urlsplit

from lib import FIX, async_playwright, browser, route

SRC = "ucob-p2-nael1"
LEGACY = [
    dict(id="aa", t="h", text="第一段 台詞一"),
    dict(id="a1", t="p", text="先讀台詞"),
    dict(id="bb", t="h", text="第二段 第二次火球"),
    dict(id="b1", t="p", text="再看火球"),
]
CAP = '到 A 點 <img src=x onerror="window.injected=1"> & 放雷'
ASSETS = {"arena-nael.js", "arena-drill.js", SRC + ".json"}


async def article(browser, blocks, member=False):
    ctx = await browser.new_context(viewport={"width": 390 if member else 1440, "height": 900})
    await ctx.add_init_script(FIX + """
        const db = window.__MOCK.db;
        db["statics/s1"].comp="233";
        db["statics/s1"].modules.guide="all";
        db["mitDuties/ucob"]={name:"絕巴哈姆特",stages:[{name:"P2 奈爾",id:"p2",rows:[]}]};
        db["statics/s1/guides/g1"]={did:"ucob",by:"u2",title:"P2",order:0,stage:"p2",blocks:
    """ + json.dumps(blocks) + "};")
    await ctx.route("**/*", route)
    page = await ctx.new_page()
    page.set_default_timeout(9000)
    requests, errors = [], []
    page.on("request", lambda r: requests.append(urlsplit(r.url).path.split("/")[-1]))
    page.on("pageerror", lambda e: errors.append(str(e)))
    role = "plain" if member else "owner"
    await page.goto(f"http://localhost:8765/guide.html?mock={role}&team=s1&duty=ucob&g=g1")
    await page.locator(".art .vb").first.wait_for()
    return page, requests, errors


async def writes(page):
    return await page.evaluate("window.__writes.filter(w=>w.path==='statics/s1/guides/g1').map(w=>w.data.blocks)")


async def play(page, requests):
    assert not ASSETS.intersection(requests)
    await page.locator(".g-drill button").click()
    await page.wait_for_selector('dialog.na-app[open] .na-play[aria-label="暫停"]')
    assert ASSETS.issubset(requests)
    assert await page.input_value(".na-scenario") == "both"
    await page.wait_for_function("document.querySelector('.na-seek').valueAsNumber > 52")
    await page.locator(".na-play").click()
    assert 52 < float(await page.input_value(".na-seek")) < 55
    await page.click(".na-exit")
    await page.wait_for_selector("dialog.na-app", state="detached")


async def author(browser):
    p, requests, errors = await article(browser, LEGACY)
    assert await p.locator(".g-nael").count() == 2
    assert not ASSETS.intersection(requests) and not await writes(p)
    print("PASS 舊攻略保留兩個標題入口，閱讀不載入播放器、解析器或 JSON，也不回寫")
    await p.click('[data-a="edit"]')
    await p.click('[data-a="insat"][data-i="2"]')
    await p.click('.addbar.inl [data-t="drill"]')
    fields = p.locator(".drill-fields")
    await fields.locator('[data-bf="src"]').select_option(SRC)
    await fields.locator('[data-bf="scenario"]').select_option("both")
    await fields.locator('[data-bf="cap"]').fill(CAP)
    start = fields.locator('[data-bf="start"]')
    await start.fill("00:72")
    await p.click('[data-a="done"]')
    assert "開始時間" in await p.inner_text("#toast") and not await writes(p)
    await start.fill("00:52")
    row = p.locator(".eb").filter(has=fields)
    await row.locator('[data-a="bdown"]').click()
    assert await start.input_value() == "00:52"
    await p.click('[data-a="done"]')
    card = p.locator(".g-drill")
    await card.wait_for()
    blocks = (await writes(p))[-1]
    drill = blocks[3]
    assert drill == dict(id=drill["id"], t="drill", src=SRC, scenario="both", start=52, cap=CAP)
    assert blocks[:3] + blocks[4:] == LEGACY
    assert await p.locator(".g-nael").count() == 0
    assert "奈爾" in await card.inner_text() and CAP in await card.text_content()
    assert await card.locator("img").count() == 0
    assert await card.locator("button").inner_text() == "開始演練"
    print("PASS 插入、排序、時間驗證與儲存，卡片以純文字顯示說明，整篇停用舊入口")
    await play(p, requests)
    print("PASS 點擊才載入，從 00:52 自動播放二火兼雷")
    await p.click('[data-a="edit"]')
    assert await start.input_value() == "00:52"
    await start.fill("33.6")
    await fields.locator('[data-bf="scenario"]').select_option("separate")
    await p.click('[data-a="save"]')
    await p.wait_for_function("document.querySelector('.savebar .hint').textContent==='沒有變更'")
    edited = (await writes(p))[-1][3]
    assert edited["start"] == 33.6 and edited["scenario"] == "separate"
    await row.locator('[data-a="bdel"]').click()
    await row.locator('[data-a="bdel"]').click()
    await p.click('[data-a="done"]')
    await p.locator(".g-nael").first.wait_for()
    assert (await writes(p))[-1] == LEGACY and not errors, errors
    print("PASS 再次編輯、秒數小數、刪除最後一張卡片後恢復舊入口")
    await p.context.close()
    return blocks


async def reader(browser, blocks):
    p, requests, errors = await article(browser, blocks, member=True)
    assert await p.locator('.g-drill').count() == 1
    assert await p.locator('[data-a="edit"],[data-a="editat"],[data-a="newg"],.g-nael').count() == 0
    assert await p.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    await play(p, requests)
    assert not await writes(p) and not errors, errors
    print("PASS 一般成員手機可播放，無編輯入口或寫入")
    await p.context.close()


async def invalid(browser):
    unknown = dict(id="u", t="drill", src="not-listed")
    p, requests, errors = await article(browser, LEGACY + [unknown])
    assert "找不到" in await p.inner_text(".g-drill")
    assert not await p.locator(".g-nael,.g-drill button").count()
    assert "再看火球" in await p.inner_text(".art") and not ASSETS.intersection(requests)
    assert not errors and not await writes(p)
    print("PASS 未登錄的演練顯示提示，不觸發舊入口、不載入、不影響文章")
    await p.context.close()
    bad = [dict(src="../evil"), dict(src="a" * 65), dict(scenario="other"), dict(start="52")]
    p, requests, errors = await article(browser, LEGACY + [
        dict({"id": f"d{i}", "t": "drill", "src": SRC}, **fields) for i, fields in enumerate(bad)
    ])
    await p.click('[data-a="edit"]')
    for i, (key, value) in enumerate([("src", SRC), ("src", SRC), ("scenario", "random"), ("start", "00:30")]):
        await p.click('[data-a="save"]')
        assert f"第 {i+5} 個區塊" in await p.inner_text("#toast") and not await writes(p)
        el = p.locator(f'[data-bid="d{i}"] [data-bf="{key}"]')
        if key == "start":
            await el.fill(value)
        else:
            await el.select_option(value)
    await p.click('[data-a="done"]')
    await p.locator(".g-drill").first.wait_for()
    assert (await writes(p))[-1][-4] == dict(id="d0", t="drill", src=SRC)
    assert not errors and not ASSETS.intersection(requests)
    print("PASS 無效來源、過長 ID、未知情境、非數字 start 皆擋下，選填欄位可省略")
    await p.context.close()


async def retry(browser, asset):
    p, requests, errors = await article(browser, [dict(id="d", t="drill", src=SRC)] + LEGACY)
    await p.route("**/" + asset + "*", lambda route: route.fulfill(status=503), times=1)
    await p.click(".g-drill button")
    await p.wait_for_selector(".g-drill [role=status]:not(:empty)")
    assert "載入失敗" in await p.inner_text(".g-drill")
    assert await p.is_enabled(".g-drill button") and "再看火球" in await p.inner_text(".art")
    await p.click(".g-drill button")
    await p.wait_for_selector("dialog.na-app[open] .na-seek")
    assert await p.input_value(".na-scenario") == "random"
    assert requests.count(asset) == 2 and not errors, (requests, errors)
    print("PASS", asset, "載入失敗可在卡片重試")
    await p.context.close()


async def main():
    async with async_playwright() as pw:
        b = await browser(pw)
        try:
            blocks = await author(b)
            await reader(b, blocks)
            await invalid(b)
            await retry(b, "arena-nael.js")
            await retry(b, SRC + ".json")
        finally:
            await b.close()


if __name__ == "__main__":
    asyncio.run(main())
