from lib import *
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,"index.html?mock=member");await p.wait_for_timeout(500)
    t=await p.inner_text("#agendaBody");nx=" ".join((await p.inner_text("#nextBody")).split());print("  ---\n"+t[:900]+"\n  ---")
    ok("M6S 開荒" in nx and "M6S 開荒" not in t,"「下一場冒險」已完整顯示的活動，不在接下來的冒險重複")
    ok("週三零式團" in t and "M6S 複習" in t and "20:30–23:00" in t,"固定團既定活動顯示團名（來自調查連結的固定團）與時間")
    ok("揪團" in t and "絕伊甸 練習" in t,"顯示已定案揪團")
    ok("絕伊甸挑戰團" in t and "P5 練習" in t and "21:00–23:00" in t,"不是我的固定團也看得到（全飛地）")
    marks=await p.evaluate("Object.fromEntries([...document.querySelectorAll('#agendaBody .ag')].map(a=>[a.querySelector('.ag-n').firstChild.textContent,(a.querySelector('.ag-me')||{}).textContent||'']))");print(" ",marks)
    ok(marks.get("M6S 複習＋M7S 看機制")=="✓ 你的團" and marks.get("P5 練習")=="","自己的團有記號，別團沒有")
    ok(marks.get("絕伊甸 練習")=="你勉強可以","揪團依我的回覆標記")
    ok(await p.evaluate("[...document.querySelectorAll('#agendaBody .ag.mine')].length")==2,"和我有關的活動加外框")
    ok("候選" not in t and "週末挖寶團" not in t and "幻 青龍初見團" not in t,"還在調查的揪團不放在大廳（在揪團頁與待辦）")
    ok("請假" not in t and "諾爾" not in t and not await p.evaluate("!!document.querySelector('#awayMini,#events,.quick')"),"大廳不再有請假逐日資訊、揪團列表、功能快捷卡片")
    hrefs=await p.evaluate("[...document.querySelectorAll('#agendaBody .ag')].map(a=>a.getAttribute('href'))");ok(hrefs and all(h.startswith(("schedule.html?s=","events.html?e=")) for h in hrefs),"每一項都連到原本的完整頁面")
    ok("12:00" not in t and "最多人有空" not in t,"不把調查空檔當成開團時間")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await p.screenshot(path=OUT+"/B-1280.png",full_page=True);await ctx.close()
    # 一般團員
    ctx,p,errs,calls=await open_page(b,"index.html?mock=plain");await p.wait_for_timeout(500)
    t=await p.inner_text("#agendaBody")+await p.inner_text("#nextBody");ok("M6S" in t,"一般團員也看得到所屬固定團的活動")
    await ctx.close()
    # 沒資料
    ctx,p,errs,calls=await open_page(b,"index.html?mock=empty",375,812);await p.wait_for_timeout(400)
    t=await p.inner_text("#agendaBody");ok("接下來兩週沒有其他已確定的冒險" in t,"沒有資料時顯示一行空狀態")
    h=await p.evaluate("document.querySelector('.todo-none')?document.querySelector('.todo-none').getBoundingClientRect().height:0");ok(0<h<110,f"沒有待辦時縮成一行（{h:.0f}px）")
    ok(await p.evaluate("document.documentElement.scrollWidth-innerWidth")<=0,"手機無溢位");await ctx.close()
    ctx,p,errs,calls=await open_page(b,"index.html?mock=member",375,812);await p.wait_for_timeout(400)
    el=await p.query_selector("#agenda");await el.scroll_into_view_if_needed();await p.screenshot(path=OUT+"/B-375.png");
    ok(await p.evaluate("document.documentElement.scrollWidth-innerWidth")<=0,"手機（有資料）無溢位");await ctx.close()
    await b.close();print(RES)
asyncio.run(m())
