from lib import *
# 星芒節裝飾：只在季節主題啟用時出現、不改高度、不擋操作、手機隱藏插圖、減少動態時不飄雪
FS="https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"
VIS="(s=>[...document.querySelectorAll(s)].filter(e=>getComputedStyle(e).display!=='none').length)"
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    hs={}
    for mode in ("off","christmas"):
      ctx,p,errs,calls=await open_page(b,f"index.html?mock=member&season={mode}",1180,900);await p.wait_for_timeout(600)
      hs[mode]=await p.evaluate("document.querySelector('.hero-lobby').getBoundingClientRect().height")
      n=await p.evaluate(VIS+"('.xmas-only')")
      if mode=="off":
        ok(n==0 and await p.evaluate("!document.documentElement.dataset.season"),"季節主題關閉時沒有任何節慶裝飾")
      else:
        ok(await p.evaluate(VIS+"('.xm-hero')")==1,"問候區右側有冬日小屋插圖")
        ok(await p.evaluate("getComputedStyle(document.querySelector('.xm-hero')).pointerEvents")=="none" and await p.evaluate("getComputedStyle(document.querySelector('.sitebar'),'::after').pointerEvents")=="none","裝飾不擋點擊")
        r=await p.evaluate("(()=>{const h=document.querySelector('.xm-hero').getBoundingClientRect(),t=document.getElementById('greetLine').getBoundingClientRect();return h.left>=t.right})()");ok(r,"插圖不壓到問候文字")
        ok("url(" in await p.evaluate("getComputedStyle(document.querySelector('.sitebar'),'::after').backgroundImage"),"導覽列是燈串")
        await p.evaluate("async u=>{const f=await import(u);await f.updateDoc(f.doc(null,'events','e2'),{title:'2026 星芒祭交換禮物會',kind:'聚會'});await f.updateDoc(f.doc(null,'events','e3'),{title:'交換禮物（其實是挖寶）',kind:'藏寶圖'});}",FS);await p.wait_for_timeout(300)
        g=await p.evaluate("[...document.querySelectorAll('.ag-plan .ag-gift')].map(a=>a.textContent)");print(" ",g)
        ok(len(g)==1 and "星芒節特別活動" in g[0] and "2026 星芒祭交換禮物會" in g[0] and "候選日期" in g[0] and "查看活動" in g[0],"交換禮物活動（聚會＋名稱）有禮物盒與節慶標示，原本內容保留")
      ok(errs==[],f"[{mode}] 沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    ok(abs(hs["off"]-hs["christmas"])<1,f"問候區高度不變（{hs['off']:.0f} / {hs['christmas']:.0f}）")
    # 手機：插圖隱藏
    ctx,p,errs,calls=await open_page(b,"index.html?mock=member&season=christmas",375,812);await p.wait_for_timeout(500)
    ok(await p.evaluate(VIS+"('.xm-hero')")==0 and await p.evaluate("document.documentElement.scrollWidth-innerWidth")<=0,"手機隱藏插圖、無溢位");await ctx.close()
    # 無待辦：熱可可
    ctx,p,errs,calls=await open_page(b,"index.html?mock=empty&season=christmas",1180,900);await p.wait_for_timeout(500)
    ok(await p.evaluate(VIS+"('.todo-none .xm-cocoa')")==1 and "熱可可" in await p.inner_text(".todo-none") and "☕" not in await p.inner_text(".todo-none"),"無待辦時換成熱可可");await ctx.close()
    # 減少動態：不飄雪
    ctx=await b.new_context(viewport={"width":1180,"height":900},reduced_motion="reduce");await ctx.close()
    ctx,p,errs,calls=await open_page(b,"index.html?mock=member&season=christmas",1180,900);await p.emulate_media(reduced_motion="reduce");await p.wait_for_timeout(300)
    ok(await p.evaluate(VIS+"('.xm-fall')")==0,"減少動態時不飄雪");await ctx.close()
    await b.close();print(RES)
asyncio.run(m())
