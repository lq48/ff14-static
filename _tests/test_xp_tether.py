from lib import *
import os
# 站位圖：終點在隊員身上的線＝連線，畫成單一細線，換步驟時跟著隊員移動；粗箭頭畫成半透明色塊
F=os.path.join(os.path.dirname(__file__),"data","xp-tether-sample.json")
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,"guide.html?mock=owner&team=s1&duty=d1",1440,900);await p.wait_for_timeout(800)
    await p.click('[data-a="imp"]');await p.set_input_files("#impf",F);await p.wait_for_timeout(400);await p.click('[data-a="impnew"]');await p.wait_for_timeout(2000)
    x=p.locator(".bxp").nth(0)
    tl=x.locator(".teth line.tl")
    ok(await tl.count()==1 and await x.locator(".lay rect").count()==0,"連線畫成一條線（不是長方形）")
    g=lambda a:tl.first.get_attribute(a)
    ok(abs(float(await g("x2")))<1 and abs(float(await g("y2")))<1,"連線終點在隊員身上")
    await x.locator('[data-xi="1"]').click();await p.wait_for_timeout(450)
    mid=float(await g("x2"))
    await p.wait_for_timeout(900)
    ok(0<mid<150 and abs(float(await g("x2"))-150)<1,"換步驟時連線跟著隊員移動（中途 x2=%.0f）"%mid)
    ok(await x.locator("path.xa.big").count()==1,"粗箭頭畫成半透明色塊")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await b.close();print(RES)
asyncio.run(m())
