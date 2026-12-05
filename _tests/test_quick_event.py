from lib import *
# 出席調查結果頁：團長把「最多人有空」的時段直接登記成出團時間（既定活動）
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,"schedule.html?mock=member&s=sv1",1280,900);await p.wait_for_timeout(600)
    await p.click('.tab[data-tab="results"]');await p.wait_for_timeout(300)
    n=await p.locator("#resultsView [data-qev]").count();ok(n>0,f"團長在最佳時段旁看到「登記成出团時間」（{n}）".replace("团","團"))
    key=await p.get_attribute("#resultsView [data-qev] >> nth=0","data-qev");d,a,bb=key.split("|")
    await p.click("#resultsView [data-qev] >> nth=0");await p.wait_for_timeout(200)
    ok(await p.evaluate("document.activeElement.dataset.qf")=="label","展開後游標在活動名稱")
    ok(await p.input_value('[data-qf="a"]')==a and await p.input_value('[data-qf="b"]')==bb,"開始與結束時間已經帶好")
    await p.click('[data-qact="save"]');await p.wait_for_timeout(200)
    ok(not [w for w in await p.evaluate("__writes") if w["path"]=="surveys/sv1"],"沒填名稱不會儲存")
    await p.fill('[data-qf="label"]',"M6S 第二輪");await p.keyboard.press("Enter");await p.wait_for_timeout(400)
    ws=[w for w in await p.evaluate("__writes") if w["path"]=="surveys/sv1"]
    ev=ws and ws[-1]["data"].get("events") or []
    ok(len(ev)==3 and ev[-1]=={"d":d,"a":int(a),"b":int(bb),"label":"M6S 第二輪"} and ev[0]["label"]=="M6S 開荒","寫入既定活動，原本的活動保留："+str(ev[-1:]))
    ok(not await p.is_visible(".qev"),"儲存後收起")
    await p.screenshot(path=OUT+"/QE-1280.png",full_page=True)
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    # 重疊
    ctx,p,errs,calls=await open_page(b,"schedule.html?mock=member&s=sv1",1280,900);await p.wait_for_timeout(600)
    await p.click('.tab[data-tab="results"]');await p.wait_for_timeout(300)
    await p.click("#resultsView [data-qev] >> nth=0");await p.wait_for_timeout(150)
    await p.keyboard.press("Escape");await p.wait_for_timeout(150)
    ok(not await p.is_visible(".qev") and await p.evaluate("!!document.activeElement.dataset.qev"),"Esc 取消並回到按鈕")
    await ctx.close()
    # 一般團員看不到
    ctx,p,errs,calls=await open_page(b,"schedule.html?mock=plain&s=sv1",1280,900);await p.wait_for_timeout(600)
    await p.click('.tab[data-tab="results"]');await p.wait_for_timeout(300)
    ok(await p.locator("#resultsView [data-qev]").count()==0 and "不代表已經確定開團" in await p.inner_text("#resultsView"),"一般團員沒有登記按鈕")
    await ctx.close()
    # 手機
    ctx,p,errs,calls=await open_page(b,"schedule.html?mock=member&s=sv1",375,812);await p.wait_for_timeout(600)
    await p.click('.tab[data-tab="results"]');await p.wait_for_timeout(300)
    if await p.locator("#resultsView [data-qev]").count():
      await p.click("#resultsView [data-qev] >> nth=0");await p.wait_for_timeout(200)
      el=await p.query_selector(".qev");await el.scroll_into_view_if_needed();await p.screenshot(path=OUT+"/QE-375.png")
    ok(await p.evaluate("document.documentElement.scrollWidth-innerWidth")<=0,"手機無水平溢位")
    await ctx.close()
    await b.close();print(RES)
asyncio.run(m())
