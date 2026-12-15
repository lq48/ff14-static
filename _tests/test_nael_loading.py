"""演練資料按需載入，請求或驗證失敗時仍能閱讀及重試。"""
import asyncio
import json
from pathlib import Path

from lib import REPO, async_playwright, browser
from manual_nael_visual import URL, guide

DRILL = "data/drills/ucob-p2-nael1.json"
RAW = (Path(REPO) / DRILL).read_text(encoding="utf-8")


async def failure(b, invalid):
    page = await guide(b)
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda r: requests.append(r.url))

    async def fail_once(route):
        if invalid:
            # 這個欄位只供格式檢查使用，漏掉驗證時仍會畫出正常演練。
            await route.fulfill(json={**json.loads(RAW), "unknown": True})
        else:
            await route.fulfill(status=503, body=RAW)

    try:
        await page.route("**/" + DRILL + "*", fail_once, times=1)
        await page.goto(URL)
        entry = page.locator(".g-nael")
        await entry.first.wait_for()
        assert not any(DRILL in u or "arena-drill.js" in u or "arena-nael.js" in u for u in requests)
        await entry.first.click()
        alert = page.locator("dialog.na-app[open] [role=alert]")
        assert "演練資料" in await alert.inner_text()
        assert len([u for u in requests if DRILL + "?v=" in u]) == 1
        await page.click(".na-exit")
        await page.locator("dialog.na-app").wait_for(state="detached")
        await page.locator('nav.toc a[href="#b-bb"]').click()
        await page.wait_for_url("**#b-bb")
        await entry.last.click()
        assert await page.inner_text(".na-time") == "00:52"
        assert len([u for u in requests if DRILL in u]) == 2
        assert not errors, errors
        print("PASS", "格式驗證" if invalid else "HTTP 載入", "失敗後可操作目錄並重開演練")
    finally:
        await page.context.close()


async def content(b):
    page = await guide(b)
    data = json.loads(RAW)
    label = '<em title="提示">台詞 & 雷</em>'
    data["text"][0]["variants"][0]["lines"] = [label] * 3
    data["waymarks"][0]["position"] = [12, 104]
    await page.route("**/" + DRILL + "*", lambda r: r.fulfill(json=data))
    try:
        await page.goto(URL)
        await page.locator(".g-nael").first.click()
        for selector in (".na-phase", ".na-call b", ".na-call p", "[data-stop='0'] span"):
            assert await page.text_content(selector) == label
        assert await page.get_attribute("[data-mark=A]", "transform") == "translate(12 -104)"
        print("PASS JSON 文字以純文字呈現，場標轉成 SVG 座標")
        await page.evaluate("""() => {
          const random = Math.random;
          let calls = 0;
          Math.random = () => { calls++; return random() };
          try {
            document.querySelector(".na-shuffle").click();
            const before = calls;
            const menu = document.querySelector(".na-scenario");
            const snapshot = () => {
              const el = document.querySelector(".na-seek");
              el.value = 56;
              el.dispatchEvent(new Event("input"));
              return Array.from(document.querySelectorAll("[data-unit]"), x=>x.dataset.world).join("/");
            };
            const initial = snapshot();
            for (const mode of ["both", "separate", "random"]) {
              menu.value = mode;
              menu.dispatchEvent(new Event("change"));
            }
            if (!before || calls !== before || initial !== snapshot()) throw Error("候選順序改變");
          } finally { Math.random = random }
        }""")
        print("PASS 重抽後切換模式不再取亂數，切回原模式保留跑位")
    finally:
        await page.context.close()


async def main():
    async with async_playwright() as pw:
        b = await browser(pw)
        await failure(b, invalid=False)
        await failure(b, invalid=True)
        await content(b)
        await b.close()


if __name__ == "__main__":
    asyncio.run(main())
