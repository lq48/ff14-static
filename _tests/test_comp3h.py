from lib import *
# 3H 陣容：固定團 comp:"233" → MT ST H1 H2 H3 D1 D2 D3（沒有 D4）；其他團照舊 2T2H4D
FIX3=FIX.replace('roles:{MT:"u2",ST:"u3",H1:"u1",H2:"u4",D1:"u5",D2:"u8",D3:"u6",D4:"u7"}};',
 'roles:{MT:"u2",ST:"u3",H1:"u1",H2:"u4",H3:"u7",D1:"u5",D2:"u8",D3:"u6"},comp:"233"};')
assert FIX3!=FIX
import lib
async def labs(p):return await p.evaluate("[...document.querySelectorAll('.tm-roster .slot .lab')].map(e=>e.textContent)")
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    # 一般固定團：不出現 H3
    ctx,p,errs,calls=await open_page(b,"index.html?mock=owner&team=s1",1280,900);await p.wait_for_timeout(800)
    ok(await labs(p)==["MT","ST","H1","H2","D1","D2","D3","D4"],"一般固定團：MT～D4，沒有 H3 "+str(await labs(p)))
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    # 3H 固定團
    for w in (1280,390):
      lib.FIX=FIX3
      ctx,p,errs,calls=await open_page(b,"index.html?mock=owner&team=s1",w,900);await p.wait_for_timeout(800)
      L=await labs(p)
      ok(L==["MT","ST","H1","H2","H3","D1","D2","D3"],f"[{w}] 3H 固定團：MT ST H1 H2 H3 D1 D2 D3 "+str(L))
      ok(await p.evaluate("document.querySelector('.tm-roster .slot.r-heal:nth-child(5) .lab')?.textContent")=="H3",f"[{w}] H3 用補師配色")
      ok("8 位正選" in await p.inner_text(".tm-count"),f"[{w}] H3 算在正選裡")
      ok(await p.evaluate("document.documentElement.scrollWidth-innerWidth")<=0,f"[{w}] 無水平溢位")
      ok(errs==[],f"[{w}] 沒有 JS 錯誤 "+str(errs[:1]))
      el=await p.query_selector(".tm-roster");await el.scroll_into_view_if_needed();await el.screenshot(path=OUT+f"/C3H-{w}.png")
      await ctx.close()
    await b.close();print(RES)
asyncio.run(m())
