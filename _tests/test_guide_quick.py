"""通讀與速查：顯示範圍、圖片展開、記住選擇、前往細節時回到通讀。只使用模擬攻略。"""
import asyncio
from lib import OUT, async_playwright, browser
from test_guide_drill import SRC, article, writes
from test_guide_phases import heading, paragraph


def sample():
    return [
        paragraph("front", "全篇總覽。"),
        dict(t="video", id="clip", src="yt", vid="daHMd0LEXjM", cap="參考影片"),
        heading("kb", "拘束器", kb=True), paragraph("kbText", "前置知識內文。"),
        heading("p1", "第一段", phase=True), paragraph("tip", "> 先躲再分攤。"),
        dict(t="img", id="key", img="keyimg", cap="關鍵站位"),
        heading("s1", "0:06　細節", sub=True), paragraph("why", "細節說明。"*80),
        dict(t="img", id="more", img="moreimg", cap="補充圖"),
        dict(t="drill", id="demo", src=SRC),
        heading("p2", "第二段", phase=True), paragraph("tip2", "> 回場中。"),
        heading("s2", "1:00　細節", sub=True), paragraph("why2", "細節說明。"*80),
    ]


async def main():
    async with async_playwright() as pw:
        b = await browser(pw)
        try:
            p, _, errors = await article(b, sample(), member=True)
            await p.set_viewport_size(dict(width=1280, height=900))
            see = lambda id: p.is_visible(f'[data-vb="{id}"]')
            assert await see("why") and await see("clip")
            # 關鍵圖直接展開，補充圖維持收合
            assert not await p.locator('[data-vb="key"] .imgtg').count()
            assert await p.locator('[data-vb="more"] .imgtg').count() == 1
            await p.click('[data-desk="quick"]')
            for id in ("front", "p1", "tip", "key", "p2", "tip2"):
                assert await see(id), id
            for id in ("clip", "kb", "kbText", "s1", "why", "more", "demo", "s2", "why2"):
                assert not await see(id), id
            assert not await p.locator('.toc a[href="#b-s1"]').is_visible()
            await p.screenshot(path=f"{OUT}/guide-quick.jpg")
            await p.reload()
            await p.wait_for_selector(".g-quick")
            # 目錄前往階段時留在速查，前往演練時回到通讀
            await p.locator('.toc a[href="#b-p2"]').click()
            assert await p.locator(".g-quick").count() == 1
            await p.locator(".toc .g-toc-drill").first.click()
            await p.wait_for_function("!document.querySelector('.g-quick')")
            assert await see("demo")
            assert not await writes(p) and not errors, errors
            await p.context.close()
            # 沒有階段的文章不顯示切換
            p, _, errors = await article(b, [heading("h", "一般標題"), paragraph("t", "內文")], member=True)
            assert not await p.locator(".g-mode").count() and not errors
            print("PASS 通讀與速查")
        finally:
            await b.close()


if __name__ == "__main__":
    asyncio.run(main())
