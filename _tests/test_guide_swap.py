from lib import *
import os
# 攻略：換組小工具（選兩個被連線的人 → 誰要換、兩組名單、示意站位圖）
F=os.path.join(os.path.dirname(__file__),"data","swap-sample.json")
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,"guide.html?mock=owner&team=s1&duty=d1",1440,900);await p.wait_for_timeout(800)
    await p.click('[data-a="imp"]');await p.set_input_files("#impf",F);await p.wait_for_timeout(400)
    ok("換組小工具 1" in await p.inner_text("#modal"),"匯入預覽認得換組小工具")
    await p.click('[data-a="impnew"]');await p.wait_for_timeout(2000)
    f=p.locator(".bsw")
    ok(await f.locator(".pk button").count()==8 and "還要再選 2 位" in await f.inner_text(),"8 個按鈕、提示選兩位")
    async def pick(k):await f.locator(f'.pk [data-k="{k}"]').click();await p.wait_for_timeout(900)
    res=lambda:f.locator(".res").inner_text()
    await pick("MT");await pick("H2")
    t=await res()
    ok("MT 和 D1 交換" in t.replace("\n"," ") or ("MT" in t and "D1" in t and "交換" in t),"MT＋H2 → MT 和 D1 換："+t.replace("\n"," "))
    import re;tt=re.sub(r"\s+"," ",t);ok("TH 組： D1 ST H1 H2" in tt and "DPS 組： D3 D2 D4 MT" in tt,"換完的名單")
    ok(await f.locator(".xpv-steps button").count()==2 and await f.locator(".teth .tl").count()==2,"示意圖 2 步、兩條連線")
    await pick("ST")   # 變成 H2＋ST
    t=await res();ok("ST" in t and "D1" in t and "交換" in t and await f.locator('.pk [aria-pressed="true"]').count()==2,"再點第三人：換掉最早選的（H2＋ST → ST 和 D1 換）")
    await pick("ST");await pick("H2");await pick("H1");await pick("D2")
    t=await res();ok("不用換" in t and await f.locator(".xpv-steps button").count()==0,"H1＋D2 不同組：不用換、示意圖 1 步")
    ok(await f.locator('.pk [data-k="D2"]').evaluate("e=>document.activeElement===e"),"重畫後焦點留在按鈕上")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await b.close();print(RES)
asyncio.run(m())
