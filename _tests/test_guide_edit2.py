from lib import *
# 攻略：影片片段（開始～結束）、拖曳區塊調整順序
URL="guide.html?mock=owner&team=s1&duty=d1&g=gv"
W="""async(a)=>{const fs=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');const db=fs.getFirestore();await fs.setDoc(fs.doc(db,...a.path),a.data);}"""
G={"did":"d1","stage":"","title":"測試","order":1,"by":"u2","createdAt":1,"updatedAt":1,"blocks":[{"id":"ha","t":"h","text":"第一段"},{"id":"pb","t":"p","text":"文字 B"},{"id":"uc","t":"ul","items":["條列 C"]},{"id":"vy","t":"video","src":"yt","vid":"dQw4w9WgXcQ","s":205},{"id":"vb","t":"video","src":"bili","vid":"BV1xx411c7mD","p":1,"s":60,"e":120}]}
async def last(p):return [w for w in await p.evaluate("window.__writes") if w["path"]=="statics/s1/guides/gv"][-1]["data"]
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,URL,1440,900);await p.wait_for_timeout(600)
    await p.evaluate(W,{"path":["statics","s1","guides","gv"],"data":G});await p.wait_for_timeout(800)
    srcs=await p.locator(".vplay").evaluate_all("e=>e.map(x=>x.dataset.src)")
    ok("start=205" in srcs[0] and "end=" not in srcs[0] and "&t=60" in srcs[1] and "end" not in srcs[1],"沒設結束：YouTube 只有開始；Bilibili 不帶結束參數")
    ok("片段 1:00–2:00（看到 2:00 就好）" in await p.inner_text("main"),"Bilibili 片段：說明寫看到幾分幾秒就好")
    await p.click('[data-a="edit"]');await p.wait_for_timeout(300)
    await p.fill('[data-bf="e"][data-b="vy"]',"4:10")
    # 拖曳：把條列 C 拖到最上面
    await p.locator('[data-drag="uc"]').drag_to(p.locator('.eb[data-bid="ha"]'),target_position={"x":40,"y":8});await p.wait_for_timeout(300)
    ok(await p.locator(".eb").evaluate_all("e=>e.map(x=>x.dataset.bid)")==["uc","ha","pb","vy","vb"],"拖曳左邊的點點：條列移到最上面")
    await p.set_viewport_size({"width":1440,"height":1800});await p.wait_for_timeout(200)
    bb=await p.locator('.eb[data-bid="vb"]').bounding_box()
    await p.locator('[data-drag="ha"]').drag_to(p.locator('.eb[data-bid="vb"]'),target_position={"x":40,"y":bb["height"]-6});await p.wait_for_timeout(300)
    o2=await p.locator(".eb").evaluate_all("e=>e.map(x=>x.dataset.bid)");ok(o2==["uc","pb","vy","vb","ha"],"拖到最下面 "+str(o2)+str(bb))
    ok("還沒儲存" in await p.inner_text(".savebar"),"拖曳後標示還沒儲存")
    await p.click('[data-a="save"]');await p.wait_for_timeout(800)
    d=await last(p)
    ok([x["id"] for x in d["blocks"]]==["uc","pb","vy","vb","ha"],"順序存進文章")
    v=[x for x in d["blocks"] if x["id"]=="vy"][0];ok(v["s"]==205 and v["e"]==250,"影片：從 3:25 到 4:10")
    s0=await p.locator(".vplay").first.get_attribute("data-src");ok("start=205" in s0 and "end=250" in s0,"YouTube 播放器帶開始和結束")
    ok("片段 3:25–4:10" in await p.inner_text("main"),"說明寫片段時間")
    # 新增影片：結束比開始早
    await p.click('[data-a="edit"]');await p.click('[data-a="add"][data-t="video"]');await p.fill("#vu","https://youtu.be/dQw4w9WgXcQ?t=100");await p.fill("#ve","1:00");await p.click('[data-a="vadd"]');await p.wait_for_timeout(200)
    ok("結束時間要比開始時間晚" in await p.inner_text("#toast") and await p.locator("#modal").count()==1,"結束比開始早：提示")
    await p.fill("#ve","2:30");await p.click('[data-a="vadd"]');await p.wait_for_timeout(200)
    ok(await p.locator('[data-bf="e"]').last.input_value()=="2:30","新增時填的結束時間有帶進來")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close();await b.close();print(RES)
asyncio.run(m())
