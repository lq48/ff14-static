# 改版驗收用，手動執行，不列入 CI。執行方式為 python _tests/manual_nael_visual.py
"""固定點名的完整演練視窗。預設在同一個 Chromium 內依序執行凍結版與正式版。"""
import argparse
import asyncio
import hashlib
from functools import reduce
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image, ImageChops
from lib import FIX, OUT, REPO, async_playwright, browser, route

# main 2906bf39c6a426c44a9235d4b02052d93d6af285 的 arena-nael.js
MAIN_SHA256 = "2fbc8bc339aa7d5ebfdd9cb8fd9981b9cd1dba51e4ea6d27c983fc000a9f85e8"
TIMES = (30, 33.6, 35, 36.5, 39, 41, 43.5, 44.5, 47.5, 52, 55, 57, 60)
URL = "http://localhost:8765/guide.html?mock=owner&team=s1&duty=ucob&g=g1#b-aa"
GUIDE = FIX + """
const db=window.__MOCK.db;
db["statics/s1"].comp="233";
db["mitDuties/ucob"]={name:"絕巴哈姆特",stages:[{name:"P2 奈爾",id:"p2",rows:[]}]};
db["statics/s1/guides/g1"]={did:"ucob",by:"u2",title:"P2",order:0,stage:"p2",blocks:[
  {id:"aa",t:"h",text:"第一段 台詞一"},{id:"a1",t:"p",text:"先讀台詞"},
  {id:"bb",t:"h",text:"第二段 第二次火球"},{id:"b1",t:"p",text:"火球"}]};
"""


async def guide(b):
    ctx = await b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
    await ctx.add_init_script(GUIDE)
    await ctx.route("**/*", route)
    page = await ctx.new_page()
    page.set_default_timeout(10000)
    return page


# main 2906bf3，分攤 × random，t=60，Chromium 158，1440×900、DPR 1。
# 5 次獨立重播的 SVG 原文完全相同，10 組截圖兩兩比對有 6 組在 2 號場標
# (755,321)、(755,350) 的 R/G 各差 1，兩種 PNG 都能從 main 重現。
# 同版重拍的反鋸齒雜訊常有 1–2 階色差。兩批 main 有 45/78 張超過 10 個
# 差異像素，77/78 張最大色差 ≤ 2，另 1 張分攤 × random、t=33.6 曾達 13。
# 因此 SVG outerHTML 逐字比對，再檢查整個視窗（含 Canvas）的每個 RGBA 色版。
# 差異像素數只供診斷，不要求零差異。任何色版差值 > 2 仍失敗，例外樣本也一樣。
def compare(path, actual, svg):
    expected_svg = path.with_suffix(".svg").read_bytes()
    expected = path.read_bytes()
    if expected_svg != svg:
        for name, data in [("main", expected_svg), ("current", svg)]:
            (Path(OUT) / f"{name}-{path.stem}.svg").write_bytes(data)
        raise AssertionError(f"{path.stem} SVG 原文不一致，已存至 {OUT}")
    before = Image.open(BytesIO(expected)).convert("RGBA")
    after = Image.open(BytesIO(actual)).convert("RGBA")
    reason = f"尺寸不同 {before.size} / {after.size}"
    if before.size == after.size:
        diff = ImageChops.difference(before, after)
        peak = max(high for low, high in diff.getextrema())
        if not peak:
            return
        # 同一像素多個色版改變只計一次，包含 alpha。
        mask = reduce(ImageChops.lighter, diff.split())
        count = mask.width * mask.height - mask.histogram()[0]
        reason = f"{count} 個像素不同，最大色版差值 {peak}"
        if peak <= 2:
            print(path.stem, reason, flush=True)
            return
    for name, png in [("main", expected), ("current", actual)]:
        (Path(OUT) / f"{name}-{path.name}").write_bytes(png)
    raise AssertionError(f"{path.name} {reason}，兩張截圖已存至 {OUT}")


async def capture(b, folder, *, record=False, legacy=False):
    page = await guide(b)
    if legacy:
        source = (Path(__file__).parent / "fixtures/nael-main.js").read_bytes()
        assert hashlib.sha256(source).hexdigest() == MAIN_SHA256
        await page.route("**/arena-nael.js*", lambda r: r.fulfill(body=source, content_type="text/javascript"))
    try:
        await page.goto(URL)
        async with page.expect_response("**/arena-nael.js*") as response:
            await page.locator(".g-nael").first.click()
        module = await (await response.value).body()
        if record or legacy:
            assert hashlib.sha256(module).hexdigest() == MAIN_SHA256
        else:
            assert module == (Path(REPO) / "arena-nael.js").read_bytes()
        dialog = page.locator("dialog.na-app[open]")
        await dialog.locator(".na-row").first.wait_for()
        await page.mouse.move(0, 0)
        for branch in ("stack", "iron"):
            await dialog.locator(f'[data-route="{branch}"]').evaluate("el => el.click()")
            for mode in ("random", "both", "separate"):
                await dialog.locator(".na-scenario").select_option(mode)
                for t in TIMES:
                    svg = await dialog.locator(".na-seek").evaluate("""async (el,t) => {
                      el.value=t;
                      el.dispatchEvent(new Event("input"));
                      if (+el.value!==t) throw Error("時間不符");
                      await document.fonts.ready;
                      await Promise.all([...el.closest('dialog').querySelectorAll('img')].map(i=>i.decode()));
                      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
                      return el.closest('dialog').querySelector('.na-board svg').outerHTML;
                    }""", t)
                    path = folder / f"{branch}-{mode}-{t}.png"
                    png = await dialog.screenshot()
                    if record or legacy:
                        with path.with_suffix(".svg").open("xb") as f:
                            f.write(svg.encode("utf-8"))
                        with path.open("xb") as f:
                            f.write(png)
                    else:
                        compare(path, png, svg.encode("utf-8"))
                print(f"{branch} {mode} × {len(TIMES)}", flush=True)
    finally:
        await page.context.close()


async def main():
    parser = argparse.ArgumentParser()
    args = parser.add_mutually_exclusive_group()
    args.add_argument("--record", type=Path, help="在指定的 main 版本產生基準")
    args.add_argument("--baseline", type=Path, help="使用既有的基準 SVG 與 PNG")
    opts = parser.parse_args()
    async with async_playwright() as pw:
        b = await browser(pw)
        if opts.record:
            opts.record.mkdir()
            await capture(b, opts.record, record=True)
        else:
            with TemporaryDirectory() as temp:
                if not opts.baseline:
                    await capture(b, Path(temp), legacy=True)
                await capture(b, opts.baseline or Path(temp))
            print("PASS 奈爾 2 條路線 × 3 種模式 × 13 個時間點，78 份 SVG 逐字相同，所有像素各色版差值皆 ≤ 2")
        await b.close()


if __name__ == "__main__":
    asyncio.run(main())
