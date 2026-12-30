"""Verify the isolated P3 launch link, shared catalog and movement clock."""
import asyncio
from lib import async_playwright
from test_guide_drill import article, SRC


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(args=["--no-sandbox", "--enable-unsafe-swiftshader"])
        try:
            drill = "ucob-p3-quickmarch"
            for src in [SRC, drill]:
                page, requests, errors = await article(browser, [
                    dict(id="phase", t="h", phase=True, text="Phase"),
                    dict(id="d0", t="drill", src=src)])
                await page.locator(".na-inline .na-title").first.wait_for()
                for toc, width in [(".toc", 1440), (".tocm", 390)]:
                    await page.set_viewport_size({"width": width, "height": 900})
                    if width == 390:
                        await page.click(".tocm summary")
                    row = page.locator(toc + ' .g-toc-row:has(a[href="#b-phase"])')
                    assert await row.locator("button.g-toc-drill").is_visible()
                    shortcut = row.locator('a[href^="sim.html?drill="]')
                    assert await shortcut.count() == int(src == drill)
                    if src == drill:
                        assert await shortcut.is_visible()
                        assert await shortcut.get_attribute("href") == "sim.html?drill=" + drill
                        assert await shortcut.get_attribute("target") == "_blank"
                        assert await row.evaluate("r => r.scrollWidth <= r.clientWidth + 1")
                link = page.locator('.g-drill a[href^="sim.html?drill="]')
                assert await link.count() == int(src == drill)
                if src == drill:
                    assert await link.get_attribute("href") == "sim.html?drill=" + drill
                assert "three.min.js" not in requests and not errors, errors
                print("PASS original inline drill and isolated launch", src)
                await page.context.close()

            page = await browser.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            url = "http://localhost:8765/sim.html?drill="
            await page.goto(url+"unknown")
            await page.locator(".entry").first.wait_for()
            assert not await page.evaluate("!!window.THREE")
            print("PASS unknown id returns to lightweight catalog")
            await page.goto(url+drill+"&role=H2")
            await page.locator("#roles .on").wait_for()
            assert await page.inner_text("#roles .on") == "H2"
            assert await page.locator("#roles button").count() == 8
            assert not await page.is_checked("#help")
            await page.get_by_role("button", name="D1", exact=True).click()
            assert "role=D1" in page.url
            print("PASS deep link, role selection and default mode")
            assert await page.evaluate("""() => {
                // 群龍上線後，3D 共用倒數向上取到 0.1 秒，未結束不能提前顯示零。
                if(practiceRemaining(4.61)!=='4.7 秒'||practiceRemaining(.1)!=='0.1 秒'
                  ||practiceRemaining(.01)!=='0.1 秒'||practiceRemaining(0)!=='0.0 秒'
                  ||practiceSeconds(4.8)!=='4.8 秒'||practiceHalf(8.67)!==8.5)return false;
                sprint(); stepSprint(10);
                if(sprintCD!==50 || sprintLeft!==0) return false;
                reset(44,false); sprint();
                if(sprintCD!==50 || sprintLeft!==0) return false;
                reset(33); sprint();
                if(sprintCD!==60 || sprintLeft!==10) return false;
                for(let i=0;i<8;i++){
                    me=i;randomize();run=auto=true;
                    for(let n=0;n<2300 && run;n++)tick(.012);
                    if(death || t!==59.5)return false;
                }
                reset(33);return true
            }""")
            assert not errors, errors
            print("PASS sprint cooldown, retry and all eight demonstrations")
        finally:
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
