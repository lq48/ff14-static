from lib import *
# 情報文章 Discord 通知：發布並通知、修改不重發、失敗可重試、手動再次通知要確認、一般成員沒有入口
async def wk(ctx,state):
    calls=[]
    async def h(r):
        b=json.loads(r.request.post_data or "{}");calls.append(b)
        op=b.get("op")
        if op=="status":j={"ok":True,"sent":state.get("sent"),"last":state.get("last")}
        elif state.get("fail"):j={"ok":False,"error":"Discord 回應 500"};state["last"]={"at":1765500000000,"ok":False,"err":"Discord 回應 500"}
        else:state["sent"]={"at":1765500000000,"mid":"1"};state["last"]={"at":1765500000000,"ok":True,"op":op};j={"ok":True,"sent":state["sent"]}
        await r.fulfill(status=200 if j["ok"] else 502,content_type="application/json",body=json.dumps(j))
    await ctx.route("https://ff14-notify.lq0408.workers.dev/**",h);return calls
news=lambda C,op=None:[c for c in C if c.get("op")!="status" and (op is None or c.get("op")==op)]
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    # ---- 新文章：預設勾選，按鈕文字跟著變 ----
    ctx,p,errs,_=await open_page(b,"news.html?mock=owner&new=1",1180,900);C=await wk(ctx,{})
    ok(await p.is_checked('[data-pubnotify="_new"]') and (await p.inner_text('[data-pubbtn="_new"]'))=="發布並通知","新文章預設勾選「同步通知 Discord」，按鈕是「發布並通知」")
    await p.uncheck('[data-pubnotify="_new"]');ok((await p.inner_text('[data-pubbtn="_new"]'))=="發布文章","取消勾選後按鈕變「發布文章」")
    await p.check('[data-pubnotify="_new"]')
    await p.fill('[data-ff="title"]',"新版本來了");await p.click('[data-fcat="ver"]');await p.fill('[data-ff="summary"]',"摘要")
    await p.click('[data-act="save"][data-st="draft"]');await p.wait_for_timeout(500)
    ok(not news(C),"儲存草稿不會通知")
    await ctx.close()
    ctx,p,errs,_=await open_page(b,"news.html?mock=owner&new=1",1180,900);C=await wk(ctx,{})
    await p.fill('[data-ff="title"]',"新版本來了");await p.click('[data-fcat="ver"]')
    await p.click('[data-act="save"][data-st="published"]');await p.wait_for_timeout(800)
    nw=[w for w in await p.evaluate("__writes") if w["path"].startswith("news/")][-1]
    A=news(C,"auto");ok(len(A)==1 and A[0]["nid"]==nw["path"].split("/")[1] and A[0].get("idToken") and set(A[0])<={"nid","idToken","op","mention"},"首次發布：送出一次 auto 通知，只帶文章 ID 和登入憑證")
    ok("通知 Discord" in await p.inner_text("#toast"),"顯示已發布並通知")
    await ctx.close()
    # ---- 修改已發布文章：不通知 ----
    ctx,p,errs,_=await open_page(b,"news.html?mock=owner&edit=n3",1180,900);C=await wk(ctx,{"sent":{"at":1765400000000}})
    await p.wait_for_timeout(500);ok(await p.locator('[data-pubnotify]').count()==0,"已發布文章的編輯畫面沒有通知選項")
    await p.click('[data-act="save"][data-st="keep"]');await p.wait_for_timeout(600);ok(not news(C),"修改已發布文章不會通知")
    await ctx.close()
    # ---- 管理列發布：通知失敗不回滾，可重試 ----
    ctx,p,errs,_=await open_page(b,"news.html?mock=owner&id=n4",1180,900);st={"fail":True};C=await wk(ctx,st)
    await p.click('[data-act="mgr"]');await p.wait_for_timeout(300)
    ok((await p.inner_text('[data-pubbtn="n4"]'))=="發布並通知","管理列：未發布文章顯示「發布並通知」")
    await p.click('[data-act="publish"]');await p.wait_for_timeout(800)
    w=[x for x in await p.evaluate("__writes") if x["path"]=="news/n4"][-1]
    ok(w["data"].get("status")=="published","通知失敗時文章仍然發布（不回滾）")
    ok("通知失敗" in await p.inner_text("#toast"),"顯示通知失敗、可重試："+await p.inner_text("#toast"))
    await p.wait_for_timeout(300)
    ok("通知失敗" in await p.inner_text(".ntf-panel") and (await p.inner_text('[data-act="renotify"]'))=="發送通知","管理面板顯示失敗狀態與「發送通知」")
    st["fail"]=False;await p.click('[data-act="renotify"]');await p.wait_for_timeout(800)
    ok(len(news(C,"manual"))==1 and "已通知 Discord" in await p.inner_text(".ntf-panel"),"失敗後重試成功（沒成功過不需確認）")
    # ---- 手動再次通知：顯示上次時間並確認 ----
    await p.click('[data-act="renotify"]');await p.wait_for_timeout(200)
    ok("上次" in await p.inner_text('[data-act="renotify"]') and len(news(C,"manual"))==1,"再次通知先顯示上次時間、要再按一次")
    await p.click('[data-act="renotify"]');await p.wait_for_timeout(800);ok(len(news(C,"manual"))==2 and news(C,"manual")[-1]["mention"]=="none","確認後才送出，預設不 tag")
    await p.check("#ntfEveryone");await p.click('[data-act="renotify"]');await p.wait_for_timeout(200)
    ok("@everyone" in await p.inner_text('[data-act="renotify"]'),"勾 @everyone 時確認文字有提醒")
    await p.click('[data-act="renotify"]');await p.wait_for_timeout(800);ok(news(C,"manual")[-1]["mention"]=="everyone","@everyone 確認後送出")
    ok("光之戰士飛地・飛地冒險誌" in await p.text_content(".ntf-pv"),"有通知預覽")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    # ---- 曾通知過的文章取消發布再發布：預設不勾、不重發 ----
    ctx,p,errs,_=await open_page(b,"news.html?mock=owner&id=n5",1180,900);C=await wk(ctx,{"sent":{"at":1765400000000}})
    await p.click('[data-act="mgr"]');await p.wait_for_timeout(500)
    ok(not await p.is_checked('[data-pubnotify="n5"]') and (await p.inner_text('[data-pubbtn="n5"]'))=="發布文章","通知過的文章重新發布：預設不勾，按鈕是「發布文章」")
    await p.click('[data-act="publish"]');await p.wait_for_timeout(600);ok(not news(C),"重新發布不重複通知");await ctx.close()
    # ---- 一般成員：沒有任何通知入口 ----
    ctx,p,errs,_=await open_page(b,"news.html?mock=member&id=n3",1180,900);C=await wk(ctx,{})
    if await p.is_visible('[data-act="mgr"]'):await p.click('[data-act="mgr"]');await p.wait_for_timeout(300)
    ok(await p.locator('[data-act="renotify"],[data-pubnotify]').count()==0 and not C,"一般成員看不到通知功能，也不會呼叫 /news")
    await p.goto("http://localhost:8765/news.html?mock=member&new=1");await p.wait_for_timeout(400)
    ok(await p.locator('[data-pubnotify]').count()==0,"一般成員投稿畫面沒有通知選項");await ctx.close()
    await b.close()
asyncio.run(m());print(RES)
