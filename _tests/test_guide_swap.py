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
    # 點按鈕時畫面不會跳；連點很快也以最後一次為準
    await p.set_viewport_size({"width":1100,"height":500});await p.wait_for_timeout(300)
    await p.evaluate("scrollTo(0,document.documentElement.scrollHeight)");await p.wait_for_timeout(300)   # 捲到最底：舊版重畫時高度縮掉，畫面會被往上拉
    y0=await p.evaluate("scrollY");tops=[]
    await p.evaluate("""()=>{window.__minY=1e9;addEventListener('scroll',()=>{window.__minY=Math.min(window.__minY,scrollY)})}""")
    for k in ("H1","D2","MT","H2","ST"):
      await f.locator(f'.pk [data-k="{k}"]').evaluate("e=>e.click()");await p.wait_for_timeout(60)
    await p.wait_for_timeout(1500)
    ok(abs(await p.evaluate("scrollY")-y0)<2 and await p.evaluate("window.__minY")>=y0-2,"點按鈕畫面不會往上跳")
    pk=await f.locator('.pk [aria-pressed="true"]').all_inner_texts()
    ln=await f.evaluate("""f=>[...f.querySelectorAll('.teth .tl')].map(l=>{const t=f.querySelector('.tok[data-k="'+l.dataset.k+'"]');return t&&t.getAttribute('transform')==='translate('+(+l.getAttribute('x2')).toFixed(1)+' '+(+l.getAttribute('y2')).toFixed(1)+')'})""")
    ok(sorted(pk)==["H2","ST"] and await f.locator(".xpm .xpv").count()==1 and len(ln)==2 and all(ln),"連點後以最後兩位為準、連線接在對的人身上 "+str(pk)+str(ln))
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await b.close();print(RES)
asyncio.run(m())
