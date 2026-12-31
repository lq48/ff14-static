"""連擊：攻略內嵌、手機逐步預覽、分享與同組紫標開練。"""
import asyncio
from urllib.parse import parse_qs, urlsplit

from lib import LAUNCH, async_playwright
from test_guide_drill import article, writes


async def main():
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(**{**LAUNCH, "args": [*LAUNCH["args"], "--enable-unsafe-swiftshader"]})
        try:
            for mobile in (True, False):
                blocks = [dict(id="phase", t="h", text="連擊｜V 字站位" if mobile else "連擊的三重奏")]
                if mobile:
                    blocks.append(dict(id="orb", t="p", text="第一球"))
                else:
                    blocks.append(dict(id="orb", t="drill", src="ucob-p3-tenstrike"))
                page, requests, errors = await article(browser, blocks, member=mobile)
                assert await page.locator(".ts-note").count() == 1
                assert "tenstrike.html" not in requests
                await page.locator(".ts-note summary").click()
                panel = page.frame_locator(".ts-note iframe")
                await panel.locator('[data-at="13.8"]').click()
                assert "② MT → D1" in await panel.locator("#handoff").inner_text()
                await panel.locator('[data-trio="H1,D2,ST"]').click()
                await panel.locator("#tsRoles button").filter(has_text="H2").click()
                assert "③ ST → H2" in await panel.locator("#handoff").inner_text()
                await panel.locator('[data-at="18.3"]').click()
                assert "18.3" in await panel.locator("#tsTime").inner_text()
                if mobile:
                    await page.set_viewport_size({"width": 320, "height": 760})
                    await panel.locator("#tsRoles button").last.scroll_into_view_if_needed()
                assert await panel.locator("html").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
                assert await panel.locator("#tsRoutes").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
                assert not await writes(page) and not errors, errors
                print("PASS 連擊攻略延遲載入、切換點名與職位，不更動團隊文章", mobile)
                if not mobile:
                    async with page.context.expect_page() as opening:
                        await panel.locator("#tsApply").click()
                    sim = await opening.value
                    await sim.bring_to_front()
                    sim.on("pageerror", lambda e: errors.append(str(e)))
                    await sim.locator("#tsOpen").wait_for(timeout=20000)
                    query = parse_qs(urlsplit(sim.url).query)
                    assert query["role"] == ["H2"] and query["purple"] == ["H1,D2,ST"]
                    assert await sim.evaluate("t===8.3 && names[me]==='H2' && second[2]===me")
                    await sim.click("#tsOpen")
                    await sim.click("#tsDemo")
                    await sim.wait_for_function("auto && run && overhead && t>8.3")
                    assert not errors, errors
                    print("PASS 3D 練習接續選定的角色與點名，八人路線可開啟示範")
                await page.context.close()
        finally:
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
