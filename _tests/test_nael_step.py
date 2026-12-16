"""奈爾演練的逐步／連續播放模式與鍵盤快捷鍵。只使用模擬資料庫。"""
import asyncio, json
from lib import FIX, async_playwright, browser, route

SRC = "ucob-p2-nael1"
R = {"pass": 0, "fail": 0}
def ok(c, m):
    R["pass" if c else "fail"] += 1
    print(("PASS " if c else "FAIL ") + m)

async def article(b, blocks, width=1440):
    ctx = await b.new_context(viewport={"width": width, "height": 900})
    await ctx.add_init_script(FIX + """
        const db = window.__MOCK.db;
        db["statics/s1"].comp="233"; db["statics/s1"].modules.guide="all";
        db["mitDuties/ucob"]={name:"絕巴哈姆特",stages:[{name:"P2 奈爾",id:"p2",rows:[]}]};
        db["statics/s1/guides/g1"]={did:"ucob",by:"u2",title:"P2",order:0,stage:"p2",blocks:""" + json.dumps(blocks) + "};")
    await ctx.route("**/*", route)
    p = await ctx.new_page(); p.set_default_timeout(9000)
    errors = []; p.on("pageerror", lambda e: errors.append(str(e)))
    await p.goto("http://localhost:8765/guide.html?mock=owner&team=s1&duty=ucob&g=g1")
    await p.locator(".art .vb").first.wait_for()
    return p, errors

T = lambda p: p.evaluate("+document.querySelector('.na-seek').value")
playing = lambda p: p.evaluate("document.querySelector('.na-play').getAttribute('aria-label')==='暫停'")
async def wait_paused(p):
    await p.wait_for_function("document.querySelector('.na-play').getAttribute('aria-label')!=='暫停'", timeout=15000)

async def main():
    async with async_playwright() as pw:
        b = await browser(pw)
        p, errors = await article(b, [dict(id="d", t="drill", src=SRC, start=30), dict(id="p", t="p", text="文字")])
        await p.click(".g-drill .na-full")
        await p.wait_for_selector("dialog.na-app[open] .na-mode")
        await wait_paused(p)    # 全螢幕承接內嵌時間，先暫停
        await p.click(".na-reset")
        ok(await p.input_value(".na-mode") == "continuous", "預設為連續播放")
        ok(await p.is_visible(".na-keys") and "Space" in await p.inner_text(".na-keys"), "桌機顯示快捷鍵說明")
        await p.select_option(".na-mode", "step"); await p.select_option(".na-speed", "2")
        ok(await p.evaluate("localStorage.getItem('nael-play-mode')") == "step", "記住播放模式（只存在本機）")
        await p.focus(".na-play"); await p.keyboard.press("Space")
        ok(await playing(p), "焦點在播放鍵時，Space 只切換一次（開始播放）")
        await wait_paused(p)
        ok(await T(p) == 33 and "寒冰球" in await p.inner_text(".na-phase"), "逐步：播到下一個機制提醒（00:33）自動暫停：" + str(await T(p)))
        await p.keyboard.press("Space"); await wait_paused(p)
        ok(await T(p) == 35, "再按 Space 繼續，停在下一個提醒 00:35")
        await p.keyboard.press("ArrowRight"); ok(await T(p) == 36 and not await playing(p), "→ 跳到下一個機制")
        await p.keyboard.press("ArrowLeft"); ok(await T(p) == 35, "← 回到上一個機制")
        await p.keyboard.press("Shift+ArrowRight"); ok(abs(await T(p) - 35.5) < 1e-6, "Shift+→ 微調 0.5 秒")
        await p.keyboard.press("ArrowLeft"); ok(await T(p) == 35, "已過目前這段開頭時，← 先回到這段開頭")
        await p.keyboard.press("ArrowLeft"); ok(await T(p) == 33, "再按 ← 才到上一段")
        await p.click(".na-next"); ok(await T(p) == 35, "‹ › 按鈕與方向鍵一致")
        await p.focus(".na-seek"); await p.keyboard.press("ArrowRight")
        ok(abs(await T(p) - 35.01) < 1e-6, "焦點在時間拖曳條時保留原生方向鍵")
        await p.select_option(".na-mode", "continuous"); await p.click(".na-reset")
        await p.click(".na-play"); await p.wait_for_timeout(2500)
        ok(await playing(p) and await T(p) > 34, "連續：跨過提醒不暫停")
        await p.click(".na-play")
        await p.select_option(".na-mode", "step")
        await p.click(".na-exit"); await p.wait_for_selector("dialog.na-app", state="detached")
        await p.click(".g-drill .na-full"); await p.wait_for_selector("dialog.na-app[open] .na-mode")
        ok(await p.input_value(".na-mode") == "step", "重新開啟沿用上次的模式")
        await p.click(".na-play"); await wait_paused(p)
        ok(await T(p) == 33, "全螢幕逐步播放會在第一個提醒停下")
        await p.click(".na-exit"); await p.wait_for_selector("dialog.na-app", state="detached")
        # 攻略作者指定模式
        await p.click('[data-a="edit"]')
        mode = p.locator('[data-bid="d"] [data-bf="mode"]')
        ok(await mode.input_value() == "", "區塊預設「依讀者設定」")
        await mode.select_option("continuous"); await p.click('[data-a="done"]'); await p.locator(".g-drill").wait_for()
        w = await p.evaluate("window.__writes.filter(x=>x.path==='statics/s1/guides/g1').map(x=>x.data.blocks)")
        ok(w[-1][0] == dict(id="d", t="drill", src=SRC, start=30, mode="continuous"), "儲存播放模式：" + str(w[-1][0]))
        await p.click(".g-drill .na-full"); await p.wait_for_selector("dialog.na-app[open] .na-mode")
        ok(await p.input_value(".na-mode") == "continuous", "區塊指定的模式優先於讀者上次的選擇")
        await p.click(".na-exit"); await p.wait_for_selector("dialog.na-app", state="detached")
        await p.click('[data-a="edit"]'); await mode.select_option(""); await p.click('[data-a="done"]'); await p.locator(".g-drill").wait_for()
        w = await p.evaluate("window.__writes.filter(x=>x.path==='statics/s1/guides/g1').map(x=>x.data.blocks)")
        ok("mode" not in w[-1][0], "改回「依讀者設定」會移除欄位")
        ok(not errors, "沒有 JS 錯誤 " + str(errors[:1]))
        await p.context.close()
        p, errors = await article(b, [dict(id="d", t="drill", src=SRC, mode="step")], 390)
        await p.click(".g-drill .na-full"); await p.wait_for_selector("dialog.na-app[open] .na-mode")
        ok(not await p.is_visible(".na-keys"), "手機不顯示快捷鍵說明")
        ok(await p.locator("dialog.na-app").evaluate("el=>el.scrollWidth<=el.clientWidth+1"), "手機加了模式選單仍不溢位")
        await p.context.close(); await b.close()
    print(R)

asyncio.run(main())
