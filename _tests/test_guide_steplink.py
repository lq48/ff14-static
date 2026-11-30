from lib import *
import os
# 攻略：[文字](step:N) 按鈕跳到站位圖第 N 步；站位圖「固定在右邊」桌機時和下面區塊並排（sticky），手機時圖在上
F=os.path.join(os.path.dirname(__file__),"data","steplink-sample.json")
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,"guide.html?mock=owner&team=s1&duty=d1",1440,900);await p.wait_for_timeout(800)
    await p.click('[data-a="imp"]');await p.set_input_files("#impf",F);await p.wait_for_timeout(400);await p.click('[data-a="impnew"]');await p.wait_for_timeout(2200)
    sg=p.locator(".sg")
    ok(await sg.count()==1 and await sg.locator(".sg-t ul").count()==1 and await sg.locator(".sg-t p").count()==1 and await sg.locator(".sg-t h3").count()==0,"並排範圍：到下一個小標題為止")
    ok(await p.locator(".art.wide").count()==1 and await sg.evaluate("e=>getComputedStyle(e).display")=="grid" and await sg.locator(".sg-f").evaluate("e=>getComputedStyle(e).position")=="sticky","桌機：並排＋圖固定")
    st=p.locator('.stepl[data-n="3"]')
    ok(await st.count()==1 and "跳到第 3 步" in (await st.get_attribute("aria-label")),"step 連結變成按鈕")
    await st.click();await p.wait_for_timeout(500)
    cur=lambda:p.locator('.sg-f .xpv-steps [aria-current="step"]').get_attribute("data-xi")
    ok(await cur()=="2","按了跳到第 3 步")
    ok(await p.locator(".sg-t .stepl.on").count()==1 and await p.locator('.sg-t .stepl.on').get_attribute("data-n")=="3","左邊對應的步驟按鈕亮起來")
    await p.locator(".sg-f .xpv-steps [data-xi='0']").click();await p.wait_for_timeout(300)
    ok(await p.locator(".sg-t .stepl.on").count()==0,"站位圖切到沒有連結的步驟：按鈕都不亮")
    ok(await p.locator("aside.sg-f .sgl").count()==1,"右邊站位圖有「對照站位圖」標示")
    await p.locator('.stepl[data-n="5"]').click();await p.wait_for_timeout(500)
    ok(await cur()=="4","並排範圍外的連結：找上面最近的站位圖")
    await p.set_viewport_size({"width":390,"height":844});await p.wait_for_timeout(500)
    sg=p.locator(".sg")
    fy=await sg.locator(".sg-f").evaluate("e=>e.getBoundingClientRect().top");ty=await sg.locator(".sg-t").evaluate("e=>e.getBoundingClientRect().top")
    ok(fy<ty,"手機：圖在文字上面")
    await p.evaluate("scrollTo(0,document.body.scrollHeight)");await p.wait_for_timeout(300)
    await p.locator('.stepl[data-n="3"]').click();await p.wait_for_timeout(900)
    top=await sg.locator(".sg-f .bxp").evaluate("e=>e.getBoundingClientRect().top")
    ok(-5<top<200,"手機：按連結會捲到站位圖（top=%d）"%top)
    await p.set_viewport_size({"width":1440,"height":900});await p.wait_for_timeout(400)
    # 編輯：取消固定在右邊
    await p.click('[data-a="edit"]');await p.wait_for_timeout(400)
    cb=p.locator('input[type=checkbox][data-bf="side"]')
    ok(await cb.count()==1 and await cb.is_checked(),"編輯：站位圖有「固定在右邊」勾選")
    await cb.uncheck();n0=len(await p.evaluate("window.__writes"));await p.click('[data-a="save"]');await p.wait_for_timeout(900)
    ws=[w for w in (await p.evaluate("window.__writes"))[n0:] if w["path"].startswith("statics/s1/guides/")]
    xb=[x for x in ws[-1]["data"]["blocks"] if x["t"]=="xp"][0] if ws else {}
    ok(ws and "side" not in xb and await p.locator(".sg").count()==0,"取消後存檔：不再並排")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await b.close();print(RES)
asyncio.run(m())
