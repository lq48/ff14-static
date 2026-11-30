from lib import *
import os,re
# 攻略：罪壤斷連線小工具（依序點 4 個被連線的人＋每條火／雷 → 每人去哪、完整站位圖）
F=os.path.join(os.path.dirname(__file__),"data","fof-sample.json")
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,"guide.html?mock=owner&team=s1&duty=d1",1100,900);await p.wait_for_timeout(800)
    await p.click('[data-a="imp"]');await p.set_input_files("#impf",F);await p.wait_for_timeout(400)
    ok("罪壤斷連線小工具 1" in await p.inner_text("#modal"),"匯入預覽認得罪壤斷小工具")
    await p.click('[data-a="impnew"]');await p.wait_for_timeout(2000)
    f=p.locator(".bfof");res=lambda:f.locator(".res").inner_text()
    ok(await f.locator(".pk button").count()==8 and await f.locator(".fel [data-i]").count()==4 and "還要再點 4 位" in await res(),"8 個人、4 條線屬性、提示")
    for k in ("MT","H2","ST","D2"):await f.locator(f'.pk [data-k="{k}"]').click();await p.wait_for_timeout(150)
    await p.wait_for_timeout(1200)
    t=re.sub(r"\s+"," ",await res())
    ok("西側（D）： ①MT （雷）貼王、③ ST （雷）在外側；補位 H1 北、 D1 南" in t.replace("① MT","①MT") or ("①" in t and "H1 北" in t and "D1 南" in t and "D3 北" in t and "D4 南" in t),"西東分配＋補位北南："+t)
    ok(await f.locator('.pk [data-k="ST"] .no').inner_text()=="③","按鈕上標順序")
    n9=await f.locator(".xpv-steps button").count();await f.locator('[data-xi="1"]').click();await p.wait_for_timeout(1200)
    ok(n9==9 and await f.locator(".teth .tl").count()==4,"完整站位圖 9 步、第 2 步有 4 條連線")
    await f.locator('.fel [data-i="0"]').click();await p.wait_for_timeout(1000)
    ok("①" in await res() and "（火）" in await res() and await f.locator('.fel [data-i="0"]').get_attribute("class")=="fire","切換第 1 條為火")
    await f.locator('.pk [data-k="H2"]').click();await p.wait_for_timeout(600)
    ok("還要再點 1 位" in await res() and await f.locator(".xpv").count()==0,"取消一人：回到提示、圖收起")
    await f.locator('[data-a="fofrnd"]').click();await p.wait_for_timeout(1300)
    ok(await f.locator('.pk [aria-pressed="true"]').count()==4 and await f.locator(".xpv-steps button").count()==9,"隨機出題")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await b.close();print(RES)
asyncio.run(m())
