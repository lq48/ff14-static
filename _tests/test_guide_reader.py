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
    ok(await p.locator('.g-tools .g-partymode').count()==1 and "有狀態時顯示" in await p.locator('.g-tools .g-partymode').inner_text(),"小隊列表改成有文字說明的選單")
    ok("篇" not in await p.locator(".g-mast").inner_text(),"目錄標題不顯示篇數")
    gap=await p.evaluate("document.querySelector('#main .art').getBoundingClientRect().left-document.querySelector('nav.toc').getBoundingClientRect().right")
    ok(gap<=40,"目錄與文章的間距不過大："+str(round(gap)))
    await p.screenshot(path=OUT+"/guide-reader-top.png")
    box=await p.locator(".art").bounding_box()
    # 捲到第三節後開始逐步閱讀
    await p.locator('[data-vb="h3"]').evaluate("el=>el.scrollIntoView({block:'start'})");await p.wait_for_timeout(400)
    ok(await p.locator('.toc a.sub.cur').inner_text()=="第三節 集合","捲動時左欄目錄標出目前這一節")
    ok(await p.locator("nav.toc").is_visible() and not await p.locator(".tocm>summary").is_visible(),"桌機捲動後仍只顯示左欄目錄")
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
    # 剛進入逐步閱讀、沒換段落就結束：回到原本的捲動位置
    await p.evaluate("scrollTo(0,120)");await p.wait_for_timeout(300)
    y0=await p.evaluate("scrollY")
    await p.click('.g-tools [data-desk="study"]');await p.wait_for_selector(".g-lesson")
    await p.click('.g-tools [data-desk="full"]');await p.wait_for_timeout(300)
    y1=await p.evaluate("[scrollY,document.documentElement.scrollHeight-innerHeight]")
    ok(abs(y1[0]-y0)<2,"沒換段落就結束逐步閱讀：回到原本位置"+str((y0,y1)))
    # 逐步閱讀切換段落時，畫面一律從文章頂端開始（長短段落一致）
    await p.click('.g-tools [data-desk="study"]');await p.wait_for_selector(".g-lesson")
    tops=[]
    for _ in range(3):
        tops.append(round(await p.locator(".art").evaluate("e=>e.getBoundingClientRect().top")))
        await p.click('.g-move [data-desk="next"]');await p.wait_for_timeout(200)
    ok(len(set(tops))==1,"逐步閱讀每次切換，都從頁面頂端開始："+str(tops))
    await p.keyboard.press("Escape");await p.wait_for_timeout(300)
    # 只看圖：切換前後，畫面上的錨點（站位圖）位置不變
    await p.locator('[data-vb="xp1"]').evaluate("el=>el.scrollIntoView({block:'center'})");await p.wait_for_timeout(300)
    A="""()=>{const v=[...document.querySelectorAll('#main .art .vb')].find(x=>!x.classList.contains('g-txt')&&x.getBoundingClientRect().bottom>96);return [v.dataset.vb,v.getBoundingClientRect().top]}"""
    aid,t0=await p.evaluate(A)
    await p.evaluate("document.querySelector('[data-desk=maponly]').click()");await p.wait_for_timeout(400)
    t1=await p.locator(f'[data-vb="{aid}"]').evaluate("e=>e.getBoundingClientRect().top")
    clamped=await p.evaluate("Math.abs(scrollY-(document.documentElement.scrollHeight-innerHeight))<2")
    ok(abs(t0-t1)<2 or clamped,"只看圖切換時，畫面最上方的標題或圖不移動："+str((aid,t0,t1)))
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
    # transform 移出視窗後仍有尺寸，不能只看 is_visible()。
    async def scroll_toc(y):
        return await sm.evaluate("""async (el,y)=>{
          scrollTo(0,y);
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          await Promise.all(el.getAnimations().map(a=>a.finished));
          const r=el.getBoundingClientRect(),style=getComputedStyle(el);
          return {outside:r.right<=0||r.top>=innerHeight,
                  clickable:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===el,
                  pointer:style.pointerEvents,duration:style.transitionDuration};
        }""",y)
    top=await scroll_toc(0)
    ok(await sm.is_visible() and await sm.evaluate("e=>getComputedStyle(e).position")=="fixed","手機：浮動的目錄按鈕")
    ok(top["clickable"],"手機：頁首可點目錄")
    box=await sm.bounding_box()
    down=await scroll_toc(560)
    ok(down["outside"] and down["pointer"]=="none","手機：往下捲時目錄滑出畫面且不接收點擊")
    await p.mouse.click(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
    ok(not await p.locator(".tocm .toc2").is_visible(),"手機：點原位置不會打開隱藏的目錄")
    ok((await scroll_toc(320))["clickable"],"手機：往上捲時目錄重新出現")
    await sm.click()
    await scroll_toc(620)
    ok(await p.locator(".tocm .toc2").is_visible() and await p.evaluate("document.elementFromPoint(370,420).matches('.tocm>summary')"),"抽屜開啟時往下捲仍保留抽屜和背景")
    await p.mouse.click(370,420)
    ok(not await p.locator(".tocm .toc2").is_visible(),"點背景關閉抽屜")
    await p.emulate_media(reduced_motion="reduce")
    hidden=await scroll_toc(800)
    ok(hidden["outside"] and hidden["duration"]=="0s","減少動態：目錄直接隱藏")
    bottom=await scroll_toc(await p.evaluate("document.documentElement.scrollHeight"))
    ok(bottom["clickable"] and bottom["duration"]=="0s","減少動態：捲到頁底直接顯示目錄")
    await p.emulate_media(reduced_motion="no-preference")
    await scroll_toc(0)
    await sm.click();await p.wait_for_timeout(200)
    ok(await p.locator(".tocm .toc2").is_visible(),"點開後出現目錄抽屜")
    await p.screenshot(path=OUT+"/guide-reader-drawer.png")
    await p.locator(".tocm .toc2 a.sub",has_text="第四節").click();await p.wait_for_timeout(300)
    ok(not await p.locator(".tocm .toc2").is_visible(),"點目錄連結後抽屜自動關閉")
    ok(await p.evaluate("location.hash==='#b-h4'"),"目錄連結跳到第四節")
    ok(await p.evaluate("document.documentElement.scrollWidth<=innerWidth"),"手機無水平溢位")
    ok(not errs,"手機目錄沒有 JS 錯誤 "+str(errs[:1]))
    await b.close();print(RES)
asyncio.run(main())
