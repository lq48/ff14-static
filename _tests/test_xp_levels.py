from lib import *
import os
# 站位圖版本標籤寫成「火・AC」→ 兩層按鈕：先選火／雷，再選安全區；切換第一層時保留第二層
F=os.path.join(os.path.dirname(__file__),"data","xp-levels-sample.json")
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,"guide.html?mock=owner&team=s1&duty=d1",1440,900);await p.wait_for_timeout(800)
    await p.click('[data-a="imp"]');await p.set_input_files("#impf",F);await p.wait_for_timeout(400);await p.click('[data-a="impnew"]');await p.wait_for_timeout(2000)
    x0,x1=p.locator(".bxp").nth(0),p.locator(".bxp").nth(1)
    lv=x0.locator(".xpv-lv .xpv-seg")
    ok(await lv.count()==2 and await lv.nth(0).locator("button").all_inner_texts()==["火","雷"] and await lv.nth(1).locator("button").all_inner_texts()==["AC","13"],"兩層按鈕：火／雷、AC／13")
    await lv.nth(1).locator("button",has_text="13").click();await p.wait_for_timeout(500)
    await lv.nth(0).locator("button",has_text="雷").click();await p.wait_for_timeout(500)
    ok(await lv.nth(0).locator('[aria-pressed="true"]').inner_text()=="雷" and await lv.nth(1).locator('[aria-pressed="true"]').inner_text()=="13","切到雷時保留 13")
    ok(await x1.locator(".xpv-lv").count()==0 and await x1.locator(".xpv-seg button").all_inner_texts()==["火","雷"],"一般標籤照舊一排")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await b.close();print(RES)
asyncio.run(m())
