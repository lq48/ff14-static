"""以模擬 Firestore 測試演練區塊的編輯、閱讀權限與延後載入。"""
import asyncio
import json
from pathlib import Path
from urllib.parse import urlsplit

from lib import FIX, OUT, REPO, async_playwright, browser, route

SRC = "ucob-p2-nael1"
LEGACY = [
    dict(id="aa", t="h", text="第一段 台詞一"),
    dict(id="a1", t="p", text="先讀台詞"),
    dict(id="bb", t="h", text="第二段 第二次火球"),
    dict(id="b1", t="p", text="再看火球"),
]
CAP = '到 A 點 <img src=x onerror="window.injected=1"> & 放雷'
ASSETS = {"arena-nael.js", "arena-drill.js", SRC + ".json"}


async def article(browser, blocks, member=False, *, below_fold=False):
    ctx = await browser.new_context(viewport={"width": 390 if member else 1440, "height": 900})
    await ctx.add_init_script(FIX + """
        const db = window.__MOCK.db;
        db["statics/s1"].comp="233";
        db["statics/s1"].modules.guide="all";
        db["mitDuties/ucob"]={name:"絕巴哈姆特",stages:[{name:"P2 奈爾",id:"p2",rows:[]}]};
        db["statics/s1/guides/g1"]={did:"ucob",by:"u2",title:"P2",order:0,stage:"p2",blocks:
    """ + json.dumps(blocks) + "};")
    await ctx.route("**/*", route)
    if below_fold:
        # 把演練排在視窗與預載範圍之外，保留進場前的網路斷言和失敗攔截。
        await ctx.add_init_script("""document.addEventListener('DOMContentLoaded',()=>{
          const style=document.createElement('style');
          style.textContent='.art .vb:has(>.g-drill){padding-top:240vh}';
          document.head.append(style);
        })""")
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
    await page.locator(".g-drill").scroll_into_view_if_needed()
    assert await page.locator(".na-play").inner_text() == "開始演練"
    await page.click(".na-full")
    await page.click("dialog .na-play")
    await page.wait_for_selector('dialog.na-app[open] .na-play[aria-label="暫停"]')
    assert ASSETS.issubset(requests)
    assert await page.input_value(".na-scenario") == "both"
    await page.wait_for_function("document.querySelector('.na-seek').valueAsNumber > 52")
    await page.locator(".na-play").click()
    assert 52 < float(await page.input_value(".na-seek")) < 55
    await page.click(".na-exit")
    await page.wait_for_selector("dialog.na-app", state="detached")


async def author(browser):
    p, requests, errors = await article(browser, LEGACY, below_fold=True)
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
    print("PASS 插入、排序、時間驗證與儲存，卡片以純文字顯示說明，整篇停用舊入口")
    await play(p, requests)
    print("PASS 捲到附近才載入，開全螢幕後從 00:52 播放二火兼雷")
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
    p, requests, errors = await article(browser, blocks, member=True, below_fold=True)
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
    ], below_fold=True)
    await p.click('[data-a="edit"]')
    for i, (key, value) in enumerate([("src", SRC), ("src", SRC), ("scenario", "random"), ("start", "00:30")]):
        await p.click('[data-a="save"]')
        assert f"第 {i+5} 個區塊" in await p.inner_text("#toast") and not await writes(p)
        el = p.locator(f'[data-bid="d{i}"] [data-bf="{key}"]')
        if key == "start":
            await el.fill(value)
        else:
            await el.select_option(value)
    await p.evaluate("scrollTo(0,0)")  # 完成編輯時會保留閱讀位置
    await p.click('[data-a="done"]')
    await p.locator(".g-drill").first.wait_for()
    assert (await writes(p))[-1][-4] == dict(id="d0", t="drill", src=SRC)
    assert not errors and not ASSETS.intersection(requests)
    print("PASS 無效來源、過長 ID、未知情境、非數字 start 皆擋下，選填欄位可省略")
    await p.context.close()


async def retry(browser, asset):
    p, requests, errors = await article(browser, [dict(id="d", t="drill", src=SRC)] + LEGACY, below_fold=True)
    await p.route("**/" + asset + "*", lambda route: route.fulfill(status=503), times=1)
    await p.locator(".g-drill").scroll_into_view_if_needed()
    await p.wait_for_selector(".g-drill [role=status]:not(:empty)")
    assert "載入失敗" in await p.inner_text(".g-drill")
    assert await p.is_enabled(".g-drill button") and "再看火球" in await p.inner_text(".art")
    await p.click(".g-drill button")
    await p.wait_for_selector(".na-inline .na-seek")
    assert await p.input_value(".na-scenario") == "random"
    assert requests.count(asset) == 2 and not errors, (requests, errors)
    print("PASS", asset, "載入失敗可在卡片重試")
    await p.context.close()


TEMPLATE = json.loads((Path(REPO) / f"data/drills/{SRC}.json").read_text(encoding="utf-8"))


async def export_file(p, row):
    async with p.expect_download() as pending:
        await row.locator('[data-action="export"]').click()
    download = await pending.value
    assert download.suggested_filename == SRC + ".json"
    raw = (await download.path()).read_text(encoding="utf-8")
    assert "\n  " in raw
    return json.loads(raw)


async def check_player(p, custom, preview=False, key=None):
    if not preview:
        card = p.locator(f'[data-vb="{key}"] .g-drill' if key else ".g-drill")
        await card.evaluate("el=>el.scrollIntoView({block:'center'})")
        await card.locator(".na-full").click()
        await p.click("dialog .na-play")
    await p.wait_for_selector("dialog.na-app[open] .na-seek")
    if preview:
        assert await p.get_attribute(".na-play", "aria-label") == "播放"
    else:
        await p.wait_for_selector('dialog .na-play[aria-label="暫停"]')
    await p.locator("dialog .na-seek").evaluate("""el=>{
        el.value=35; el.dispatchEvent(new Event('input'));
    }""")
    assert await p.inner_text("dialog .na-phase") == ("雙雷判定 · 左側微調" if custom else "雙雷判定")
    assert await p.get_attribute("dialog [data-unit=H3]", "data-world") == ("-90,-115" if custom else "-75,-115")
    if preview:
        await p.screenshot(path=OUT + "/drill-preview.png")
    await p.click(".na-exit")
    await p.wait_for_selector("dialog.na-app", state="detached")


async def roundtrip(browser):
    first = dict(id="custom", t="drill", src=SRC, start=35, cap="雙雷站位練習")
    second = dict(id="standard", t="drill", src=SRC, cap="原始範本")
    p, requests, errors = await article(browser, LEGACY[:2] + [first, second])
    await p.context.grant_permissions(["clipboard-read", "clipboard-write"])
    await p.click('[data-a="edit"]')
    row = p.locator('[data-bid="custom"]')
    assert await export_file(p, row) == TEMPLATE
    await row.locator('[data-action="copy"]').click()
    await p.wait_for_function("document.querySelector('#toast')?.textContent.includes('已複製')")
    assert json.loads(await p.evaluate("navigator.clipboard.readText()")) == TEMPLATE
    print("PASS 範本下載與剪貼簿 JSON 均可還原為原始資料")
    await row.locator('[data-action="import"]').click()
    dialog = p.locator(".drill-import[open]")
    text = dialog.locator("textarea")
    apply = dialog.locator("[data-apply]")
    await text.wait_for()
    await p.screenshot(path=OUT + "/drill-import.png")
    await text.fill('{"roles":')
    await dialog.locator("li").first.wait_for()
    assert await apply.is_disabled() and "JSON 語法" in await dialog.inner_text()
    wrong = json.loads(json.dumps(TEMPLATE))
    for effect in wrong["effects"][:12]:
        effect["time"] = "33+2"
    await text.fill(json.dumps(wrong, ensure_ascii=False, indent=2))
    await dialog.locator("li").nth(11).wait_for()
    messages = await dialog.inner_text()
    assert all(f"effects[{i}].time" in messages for i in range(12))
    assert await apply.is_disabled() and await dialog.locator("[data-preview]").is_disabled()
    await p.screenshot(path=OUT + "/drill-errors.png")
    await p.keyboard.press("Control+s")
    assert not await writes(p)
    print("PASS 貼上語法錯誤與 12 筆錯誤欄位皆被擋下，不能套用或透過快捷鍵寫入")

    changed = json.loads(json.dumps(TEMPLATE))
    changed["text"][2]["lines"][0] = "雙雷判定 · 左側微調"
    for move in changed["moves"][2:4]:
        move["positions"]["雷L"] = "boss+[-90,58]"
    raw = json.dumps(changed, ensure_ascii=False, indent=2)
    await text.fill(raw)
    await dialog.locator("dl").wait_for()
    assert await apply.is_enabled()
    await text.fill("not JSON")
    assert await apply.is_disabled()
    await dialog.locator("input[type=file]").set_input_files(
        {"name": "nael.json", "mimeType": "application/json", "buffer": raw.encode()})
    await dialog.locator("dl").wait_for()
    stats = await dialog.locator("dd").all_text_contents()
    assert len(stats) == 5 and "00:30" in stats[0] and "01:00.65" in stats[0]
    assert list(map(int, stats[1:4])) == [
        sum(len(d["ids"]) for d in changed["draws"]), len(changed["moves"]), len(changed["text"])]
    await p.screenshot(path=OUT + "/drill-summary.png")
    await dialog.locator("[data-preview]").click()
    await check_player(p, True, preview=True)
    assert not await writes(p) and not await row.locator('[data-action="reset"]').count()
    await apply.click()
    assert "自訂資料" in await row.inner_text()
    assert await export_file(p, row) == changed and not await writes(p)
    await p.click('[data-a="done"]')
    await p.locator(".g-drill").first.wait_for()
    blocks = (await writes(p))[-1]
    stored = blocks[2]["data"]
    assert isinstance(stored, str) and len(stored) <= 60000 and json.loads(stored) == changed
    assert blocks[3] == second
    print("PASS 檔案匯入摘要、預覽文字和座標、確認後才更新草稿，儲存為 JSON 字串")
    for key, custom in [("custom", True), ("standard", False), ("custom", True)]:
        await check_player(p, custom, key=key)
    assert not errors, errors
    print("PASS 同頁自訂與範本交替播放，文字與座標互不覆蓋")
    await p.click('[data-a="edit"]')
    reset = row.locator('[data-action="reset"]')
    p.once("dialog", lambda d: d.dismiss())
    await reset.click()
    assert await reset.is_visible()
    p.once("dialog", lambda d: d.accept())
    await reset.click()
    assert not await reset.count()
    await p.click('[data-a="done"]')
    await check_player(p, False, key="custom")
    assert (await writes(p))[-1][2] == first and not errors, errors
    print("PASS 取消還原保留資料，確認還原移除 data 並播放原範本")
    await p.context.close()

    p, requests, errors = await article(browser, [blocks[2]], member=True)
    assert not await p.locator('[data-a="drill-json"]').count()
    await check_player(p, True)
    assert not {SRC + ".json", "guide-drill-editor.js"}.intersection(requests)
    assert not errors and not await writes(p)
    print("PASS 一般成員只能播放自訂資料，不載入範本或匯入匯出工具")
    await p.context.close()


async def invalid_json(browser):
    bad = ["{", "{}", "", None, TEMPLATE, " " * 60000 + "{}"]
    blocks = [dict(id=f"bad{i}", t="drill", src=SRC, data=value) for i, value in enumerate(bad)]
    p, requests, errors = await article(browser, LEGACY + blocks)
    await p.wait_for_function("""n=>[...document.querySelectorAll('.g-drill [role=status]')]
        .filter(x=>x.textContent==='演練資料有誤，請聯絡攻略作者').length===n""", arg=len(bad))
    assert not await p.locator(".g-drill button,.g-nael").count()
    assert "再看火球" in await p.inner_text(".art")
    assert SRC + ".json" not in requests and "arena-nael.js" not in requests
    await p.click('[data-a="edit"]')
    await p.click('[data-a="save"]')
    await p.locator("#toast", has_text="演練資料有誤").wait_for()
    assert not await writes(p) and not errors, errors
    print("PASS 損壞、非字串、空白、過長資料不退回範本，不儲存且文章仍可讀")
    await p.context.close()

    # 文章本身少於 900K 個字元，但中文字的 UTF-8 位元組超過上限。
    blocks = [dict(id=f"p{i}", t="p", text="雷" * 4000) for i in range(78)]
    p, requests, errors = await article(browser, blocks)
    await p.click('[data-a="edit"]')
    await p.click('[data-a="save"]')
    await p.locator("#toast", has_text="900 KB").wait_for()
    assert not await writes(p) and not errors, errors
    print("PASS 全篇按 UTF-8 位元組估算，超過 900 KB 不送出")
    await p.context.close()



async def main():
    async with async_playwright() as pw:
        b = await browser(pw)
        try:
            await roundtrip(b)
            await invalid_json(b)
            blocks = await author(b)
            await reader(b, blocks)
            await invalid(b)
            await retry(b, "arena-nael.js")
            await retry(b, SRC + ".json")
        finally:
            await b.close()


if __name__ == "__main__":
    asyncio.run(main())
