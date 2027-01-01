from lib import *
# 大廳「拾起一段回憶」：雙欄、每日固定、換一張、只載入目前的大圖、不和下方回憶重複
T="document.querySelector('#memFrame .mf-cap b').textContent"
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    # 指定季節主題，不受活動期間影響
    ctx,p,errs,calls=await open_page(b,"index.html?mock=member&season=christmas",1180,900);await p.wait_for_timeout(800)
    ok(await p.is_visible("#memFrame") and await p.evaluate("document.querySelectorAll('#memFrame img').length")==1,"右欄有一張回憶照片")
    r=await p.evaluate("(()=>{const a=document.querySelector('.lc-main').getBoundingClientRect(),f=document.querySelector('.lc-side').getBoundingClientRect(),m=document.getElementById('memFrame').getBoundingClientRect();return[a.left<m.left,Math.abs(a.top-f.top),a.width/(a.width+f.width)]})()")
    ok(r[0] and r[1]<2 and 0.56<r[2]<0.64,f"桌面左右雙欄（約 60:40）、頂部對齊，回憶在右欄（左欄 {r[2]:.0%}）")
    t0=await p.evaluate(T);cur=await p.evaluate("new URL(document.querySelector('#memFrame .mf-polaroid').href).searchParams.get('m')")
    ok(cur in ("m1","m2"),"只從有照片的回憶選："+t0)
    fit=await p.evaluate("(()=>{const i=document.querySelector('#memFrame img');return [getComputedStyle(i).objectFit,Math.abs(i.clientWidth/i.clientHeight-i.naturalWidth/i.naturalHeight)]})()")
    ok(fit[0]=="contain" and fit[1]<0.05,f"照片照原比例完整顯示，不裁切（{fit}）")
    mini=await p.evaluate("[...document.querySelectorAll('#memories .mm')].map(a=>new URL(a.href).searchParams.get('m'))");ok(cur not in mini,"下方回憶不重複展示同一張")
    imgs=[x for x in await p.evaluate("__reads") if str(x).startswith("memoryImgs/")];ok(len(imgs)<=1,f"只載入目前展示的大圖（{imgs}）")
    if cur=="m1":ok(await p.evaluate("document.querySelector('#memFrame img').src.length")>2000,"封面大圖載入後換上")
    await p.reload();await p.wait_for_timeout(800);ok(await p.evaluate(T)==t0,"同一天重新整理維持同一張")
    seen=[await p.evaluate(T)]
    for _ in range(4):
      await p.click('[data-act="memNext"]');await p.wait_for_timeout(150);seen.append(await p.evaluate(T))
    ok(all(seen[i]!=seen[i+1] for i in range(len(seen)-1)),"換一張不會連續同一張："+"→".join(seen))
    ok(await p.evaluate("document.activeElement.dataset.act")=="memNext","換完焦點留在按鈕")
    await p.click('.sb-nav [data-navk="tools"]');await p.wait_for_timeout(200);await p.click('.sb-nav [data-navk="lobby"]');await p.wait_for_timeout(300)
    ok(await p.evaluate(T)==t0,"回到大廳顯示今天的預設回憶")
    ok(await p.evaluate("document.querySelector('#memFrame .mf-polaroid').getAttribute('href').startsWith('memories.html?m=')") and await p.is_visible('#memFrame a.mf-all'),"點照片看回憶、有全部回憶入口")
    sz=await p.evaluate("getComputedStyle(document.querySelector('.mf-polaroid'),'::before').content");ok(sz!="none","星芒節相框角落有松枝")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await p.screenshot(path=OUT+"/MF-1180.png",full_page=True);await ctx.close()
    ctx,p,errs,calls=await open_page(b,"index.html?mock=member&season=off",1180,900);await p.wait_for_timeout(700)
    ok(await p.evaluate("getComputedStyle(document.querySelector('.mf-polaroid'),'::before').content")=="none","季節主題關閉時是一般相框");await ctx.close()
    # 沒有回憶
    ctx,p,errs,calls=await open_page(b,"index.html?mock=empty",1180,900);await p.wait_for_timeout(700)
    ok(not await p.evaluate("!!document.getElementById('memFrame')") and await p.evaluate("document.querySelector('.lobby-cols').classList.contains('solo')"),"沒有可用回憶時隱藏右欄，左欄全寬");await ctx.close()
    # 手機：相框在固定團下面
    ctx,p,errs,calls=await open_page(b,"index.html?mock=member",375,812);await p.wait_for_timeout(700)
    r=await p.evaluate("document.getElementById('memFrame').getBoundingClientRect().top>document.getElementById('teams').getBoundingClientRect().bottom")
    ok(r and await p.evaluate("document.documentElement.scrollWidth-innerWidth")<=0,"手機版相框在固定團下面、無溢位");await ctx.close()
    await b.close();print(RES)
asyncio.run(m())
