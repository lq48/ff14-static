"""飛地情報單篇主持入口，僅用測試資料和假的 Firebase。"""
from lib import *
import lib

POST = "qiwlTM2RXvZeTHO1fYvP"
NOL = "867669258992222208"

async def test():
    fixture = lib.FIX
    async with async_playwright() as pw:
        b = await browser(pw)
        for role, status, visible in [
            ("owner", "draft", True), ("owner", "published", True),
            ("host", "published", True), ("host", "draft", False),
            ("member", "published", False), ("signedout", "published", False),
        ]:
            # 每一頁都先建立同一篇測試文章，避免把模擬資料送往正式站。
            lib.FIX = fixture + f"""
            (()=>{{
              const m=window.__MOCK;
              m.db["news/{POST}"]={{...m.db["news/n3"],status:"{status}",by:"u2"}};
              m.db["newsBody/{POST}"]={{body:"活動介紹",by:"u2"}};
              m.db["newsStage/{POST}"]={{live:true,html:"<b>untrusted</b>"}};
              if("{role}"==="host") {{
                m.user={{uid:"dc_{NOL}",claims:{{dc:"{NOL}"}}}};
                m.db["enclaveMembers/dc_{NOL}"]={{}};
              }}
              if("{role}"==="member")m.user.claims.dcn="諾爾";
            }})();
            """
            who = role if role != "host" else "member"
            ctx,p,errs,calls = await open_page(b,f"news.html?mock={who}&id={POST}")
            label = f"{role} {status}"
            ok(await p.locator(".stage-entry a").count()==int(visible),label+" 主持入口")
            ok(not await p.evaluate("__reads.some(x=>x.startsWith('newsStage/'))"),label+" 閱讀文章不下載主持台")
            if role=="owner":
                await p.click('[data-act="mgr"]')
            ok(await p.locator("#gift-load").count()==int(role=="owner"),label+" 設定限站主")
            ok(await p.locator('[data-act="stageSettings"]').count()==int(role=="owner"),label+" 影片設定按鈕限站主")
            if role=="owner":
                await p.click('[data-act="stageSettings"]')
                await p.wait_for_selector('#stageSettings [data-install]',timeout=5000)
                ok(not await p.locator('#mediaURL').is_visible(),label+" 無有效版本不允許設定影片")
                ok(await p.evaluate("__writes.every(w=>!w.path.startsWith('newsStage/'))"),label+" 查詢設定不改寫資料")
                ok(not await p.locator('#stageSettings [data-trial] a').is_visible(),label+" 無有效版本不開放測試")
                await p.click('#stageSettings [data-close]')
            await p.goto(f"http://localhost:8765/news.html?mock={who}&stage={POST}")
            await p.wait_for_function("window.__reads && document.querySelector('#app').textContent.includes('主持台')")
            await p.wait_for_function("!document.querySelector('#app').textContent.includes('正在開啟')")
            ok(await p.evaluate("__reads.some(x=>x.startsWith('newsStage/'))")==visible,label+" 直連仍驗證身分及發布狀態")
            ok(not await p.locator("iframe").count(),label+" 拒絕未驗證檔案")
            if role in ("owner","host","member"):
                await p.goto(f"http://localhost:8765/news.html?mock={who}&stage={POST}&test=photo")
                await p.wait_for_function("window.__reads && document.querySelector('#app').textContent.includes('主持台') && !document.querySelector('#app').textContent.includes('正在開啟')")
                ok(await p.evaluate("__reads.some(x=>x.startsWith('newsStage/'))")==(role=="owner"),label+" 合照測試僅站主可讀")
                ok(not await p.locator("iframe").count(),label+" 測試仍拒絕未驗證檔案")
            await p.goto(f"http://localhost:8765/news.html?mock={who}&id=n3")
            await p.wait_for_selector('#app .art, #app .empty', state="attached",timeout=5000)
            ok(not await p.locator(".stage-entry").count(),label+" 其他文章沒有入口")
            ok(not errs,label+" 無 JavaScript 錯誤 "+str(errs[:1]))
            await ctx.close()
        await b.close()
        print(RES)
asyncio.run(test())
