from lib import *
# 出席調查的入口：從固定團帶 team 進來只列該團調查、具名調查直接進、網址保留情境、無效 ID 回到可選列表
BASE="http://localhost:8765/"
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,"index.html?mock=member&team=s1",1280,900);await p.wait_for_timeout(1500)
    hs=await p.evaluate("[...document.querySelectorAll('a[href*=\"schedule.html\"]')].map(a=>a.getAttribute('href'))")
    ok("schedule.html?team=s1" in hs,"冒險準備：帶入固定團 "+str(hs))
    ok("schedule.html?s=sv1&team=s1" in hs and "schedule.html?s=sv1&team=s1&tab=results" in hs,"團名下方：直接進調查＋看結果")
    sv=p.locator(".tm-sv").first;t=await sv.inner_text()
    ok("12 月第一週" in t and "人已回覆" in t,"進行中調查提醒顯示名稱與進度："+t.replace("\n"," "))
    mod=await p.locator('.tm-mod[href^="schedule.html"]').inner_text()
    ok("1 份調查進行中" in mod and "12 月第一週" not in mod,"冒險準備卡只顯示數量："+mod.replace("\n"," "))
    # 帶團進來：只列這個團
    await p.goto(BASE+"schedule.html?mock=member&team=s1");await p.wait_for_timeout(1500)
    h=await p.locator("#hero").inner_text()
    ok("出席調查" in h and "你要填哪個團" not in h and "週三零式團" in h and "絕伊甸 12 月" not in h,"團專屬列表："+h.replace("\n"," ")[:120])
    ok(await p.locator('#hero [data-go="fill"]').count()>=1 and await p.locator('#hero [data-go="results"]').count()>=1,"卡片有填寫與查看結果")
    await p.locator('#hero [data-sid="sv1"][data-go="results"]').click();await p.wait_for_timeout(800)
    ok("s=sv1" in p.url and "team=s1" in p.url and await p.locator('.tab[data-tab="results"]').get_attribute("aria-selected")=="true","查看結果：進調查的結果分頁，網址保留 "+p.url)
    ok(await p.locator('#hero a.back[href="index.html?team=s1"]').count()==1,"有回固定團的入口")
    await p.reload();await p.wait_for_timeout(1500)
    ok("12 月第一週" in await p.locator("#hero h1").inner_text() and await p.locator('#hero a.back').count()==1,"重新整理後維持團與調查")
    await p.click('#hero [data-act="switch"]');await p.wait_for_timeout(500)
    ok("出席調查" in await p.locator("#hero h1").inner_text() and "s=" not in p.url and "team=s1" in p.url,"切換：回到該團的調查列表")
    await p.click('#hero [data-act="allteams"]');await p.wait_for_timeout(500)
    ok("你要填哪個團" in await p.locator("#hero").inner_text() and "team=" not in p.url,"切換固定團：所有團的選擇畫面")
    # 無效 ID
    await p.goto(BASE+"schedule.html?mock=member&s=nope&team=s1");await p.wait_for_timeout(1500)
    ok("出席調查" in await p.locator("#hero h1").inner_text() and "s=" not in p.url,"無效調查 ID：回到該團列表")
    await p.goto(BASE+"schedule.html?mock=member&team=bad");await p.wait_for_timeout(1500)
    ok("你要填哪個團" in await p.locator("#hero").inner_text() and "team=" not in p.url,"無效團 ID：回到所有團的選擇畫面")
    # 大廳待辦的舊連結照舊
    await p.goto(BASE+"schedule.html?mock=member&s=sv1");await p.wait_for_timeout(1500)
    ok("12 月第一週" in await p.locator("#hero h1").inner_text() and await p.locator('#hero a.back').count()==0,"?s= 照舊直接進調查")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await b.close();print(RES)
asyncio.run(m())
