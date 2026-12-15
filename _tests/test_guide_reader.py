"""攻略閱讀版面：單一文章欄、逐步閱讀不改版面、只看圖、目錄同步標示、手機目錄抽屜。"""
from lib import *
import os
W = """async g => { const f=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
  await f.setDoc(f.doc(f.getFirestore(),'statics','s1','guides','gd'),g); }"""
async def main():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,_=await open_page(b,"guide.html?mock=owner&team=s1&duty=d1&g=gd",1480,900)
    p.set_default_timeout(6500)
    xp=json.load(open(os.path.join(os.path.dirname(__file__),"data","steplink-sample.json")))["blocks"][2]
    xp.update(id="xp1")
    long="這一段是說明文字。"*40
    bs=[dict(t="p",id="lead",text="導讀"),
        dict(t="h",id="h1",text="第一節 場地"),dict(t="p",id="p1",text=long),
        dict(t="h",id="h2",text="第二節 走位"),xp,dict(t="p",id="p2",text=long),
        dict(t="h",id="h3",text="第三節 集合"),dict(t="p",id="p3",text=long),
        dict(t="h",id="h4",text="第四節 收尾"),dict(t="p",id="p4",text=long)]
    await p.evaluate(W,dict(did="d1",by="u2",title="流程與機制",stage="",order=0,createdAt=1,updatedAt=1,blocks=bs))
    await p.wait_for_selector(".g-head");await p.wait_for_timeout(400)
    n=await p.evaluate("window.__writes.length")
    ok(await p.locator(".g-rail").count()==0,"閱讀時沒有右側重複目錄")
    ok(await p.locator('[data-desk="practice"]').count()==0,"站位演練模式已移除")
    ok(await p.locator('.g-tools [data-desk="study"]').is_visible() and await p.locator('.g-tools [data-desk="maponly"]').is_visible(),"文章上方工具列：逐步閱讀、只看圖")
    ok(await p.locator('.g-tools .g-role').count()==1,"視角設定移到工具列")
    await p.screenshot(path=OUT+"/guide-reader-top.png")
    box=await p.locator(".art").bounding_box()
    # 捲到第三節後開始逐步閱讀
    await p.locator('[data-vb="h3"]').evaluate("el=>el.scrollIntoView({block:'start'})");await p.wait_for_timeout(400)
    ok(await p.locator('.toc a.sub.cur').inner_text()=="第三節 集合","捲動時左欄目錄標出目前這一節")
    await p.click('.g-tools [data-desk="study"]');await p.wait_for_selector(".g-lesson")
    await p.wait_for_timeout(300);await p.screenshot(path=OUT+"/guide-reader-study.png")
    ok("04 / 05" in await p.inner_text(".g-count"),"從目前讀到的段落開始逐步閱讀："+await p.inner_text(".g-count"))
    box2=await p.locator(".art").bounding_box()
    ok(abs(box["x"]-box2["x"])<1 and abs(box["width"]-box2["width"])<1,"逐步閱讀與全文的文章欄位置、寬度相同")
    ok(await p.locator('.toc a.sub.cur').inner_text()=="第三節 集合","逐步閱讀時目錄也同步")
    await p.keyboard.press("ArrowRight");await p.wait_for_timeout(200)
    ok("第四節" in await p.inner_text(".g-prose"),"→ 下一節")
    await p.keyboard.press("ArrowLeft");await p.keyboard.press("ArrowLeft");await p.wait_for_timeout(200)
    ok("第二節" in await p.inner_text(".g-prose") and await p.locator(".g-lesson .xpv-stage").count()==1,"← 上一節，有站位圖的段落並排顯示")
    await p.keyboard.press("Escape");await p.wait_for_timeout(300)
    ok(await p.locator(".g-lesson").count()==0,"Esc 回到全文")
    top=await p.locator('[data-vb="h2"]').evaluate("el=>el.getBoundingClientRect().top")
    ok(-5<top<250,"回到全文後停在剛才那一節："+str(top))
    await p.click('[data-desk="maponly"]');await p.wait_for_timeout(200)
    ok(not await p.locator('[data-vb="p1"]').is_visible() and await p.locator('[data-vb="h1"]').is_visible() and await p.locator('[data-vb="xp1"]').is_visible(),"只看圖：收起文字，保留標題和站位圖")
    ok(await p.locator('[data-desk="maponly"]').inner_text()=="顯示全文","只看圖可以切回")
    await p.click('[data-desk="maponly"]');await p.wait_for_timeout(200)
    ok(await p.locator('[data-vb="p1"]').is_visible(),"切回後文字恢復")
    ok(await p.evaluate("window.__writes.length")==n,"閱讀操作不寫入資料")
    ok(not errs,"沒有 JS 錯誤 "+str(errs[:1]))
    await p.screenshot(path=OUT+"/guide-reader-full.png")
    # 手機目錄抽屜
    await p.set_viewport_size({"width":390,"height":844});await p.wait_for_timeout(300)
    sm=p.locator(".tocm>summary")
    ok(await sm.is_visible() and await sm.evaluate("e=>getComputedStyle(e).position")=="fixed","手機：浮動的目錄按鈕")
    await sm.click();await p.wait_for_timeout(200)
    ok(await p.locator(".tocm .toc2").is_visible(),"點開後出現目錄抽屜")
    await p.screenshot(path=OUT+"/guide-reader-drawer.png")
    await p.locator(".tocm .toc2 a.sub",has_text="第四節").click();await p.wait_for_timeout(300)
    ok(not await p.locator(".tocm .toc2").is_visible(),"點目錄連結後抽屜自動關閉")
    await sm.click();await p.wait_for_timeout(150);await p.mouse.click(370,420);await p.wait_for_timeout(150)
    ok(not await p.locator(".tocm .toc2").is_visible(),"點背景關閉抽屜")
    ok(await p.evaluate("document.documentElement.scrollWidth<=innerWidth"),"手機無水平溢位")
    await b.close();print(RES)
asyncio.run(main())
