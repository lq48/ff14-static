"""分支編輯、撤銷、儲存、盲測與重開。"""
from lib import *
import re

async def main():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,_=await open_page(b,"mit.html?mock=owner&team=s1&duty=d1",1440,920,init="localStorage.setItem('mitView','grid');")
    p.set_default_timeout(5500)
    try:
      row=p.locator("#gw tbody tr",has=p.locator(".cm .n",has_text=re.compile("^全體 AOE D$"))).first
      await row.locator(".cm .n").click()
      await p.click('#dr [data-a="drtab"][data-k="s"]')
      if await p.locator('#dr [data-a="sedit"]').count():await p.click('#dr [data-a="sedit"]')
      await p.fill("#xpL","扇形")
      await p.click("#dr [data-a=xpadd]")
      ed=p.locator("#modal .xpv-edit")
      act=lambda k:ed.locator('[data-case="'+k+'"]')
      async def name(a,c):
        await ed.locator('[data-case-field=label]').fill(a)
        await ed.locator('[data-case-field=cue]').fill(c)
      await ed.locator(".arena-branch-editor summary").click()
      badge=await p.locator("#modal h2").first.evaluate("el=>getComputedStyle(el,'::after').content")
      ok(badge in ("none","normal",'""'),"減傷軸的調整站位標題不顯示開發版本徽章")
      await name("靠近","月")
      await ed.locator("[data-quick=stack]").click()
      await act("clone").click()
      await name("遠離","鐵")
      await ed.locator("[data-left]").select_option("MT")
      await ed.locator("[data-right]").select_option("ST")
      await act("swap").click()
      await ed.locator("[data-quick=cone]").click()
      await act("delete").click()
      await act("delete").click()
      ok(await ed.locator("[data-case-select] option").count()==1,"刪除分支")
      await ed.locator("[data-xe=undo]").click()
      ok(await ed.locator("[data-case-select] option").count()==2,"復原分支")
      await ed.locator("[data-case-select]").select_option("0")
      await ed.locator("[data-xe=save]").click()
      await p.wait_for_timeout(1900)
      data=await p.evaluate("""async()=>{
        const m=await import('./arena-data.js?v=2');
        const plan=window.__writes.filter(w=>w.path==="statics/s1/mit/d1").at(-1).data;
        return await m.decodeArena(plan.rows.r4.xp[0].url);
      }""")
      a=data["steps"][0]["layers"]
      c=data["branches"][0]["steps"][0]["layers"]
      ok(len(c)==len(a)+1 and {a[-1]["a"],c[-2]["a"]}=={"MT","ST"},"分支獨立保存與互換")
      n=await p.evaluate("window.__writes.length")
      await p.click('#dr [data-pick="1"]')
      await p.set_viewport_size(dict(width=390,height=844))
      for i in range(2):
        await p.click("#dr [data-case=random]")
        ok(not await p.locator("#dr .xpv-stage").first.is_visible(),"出題隱藏圖")
        q=await p.inner_text("#dr .arena-branch-question p")
        ans="靠近" if (q=="月")==(i==0) else "遠離"
        await p.click('#dr [data-answer="'+ans+'"]')
        ok("1 / "+str(i+1) in await p.inner_text("#dr .arena-branch-result"),"答對及錯誤計分")
      ok(await p.evaluate("window.__writes.length")==n,"答題不回寫")
      await p.set_viewport_size(dict(width=1440,height=920))
      await p.click("#dr [data-case=close]")
      await p.click('#dr [data-pick="1"]')
      await p.click('#dr [data-xedit]')
      ok(await ed.locator("[data-case-select]").input_value()=="1","重開保留分支")
      await p.set_viewport_size(dict(width=390,height=844))
      ok(await ed.evaluate("el=>el.scrollWidth<=el.clientWidth+1"),"手機沒有溢位")
    finally:
      ok(not errs,"沒有 JS 錯誤 "+str(errs[:2]))
      await b.close()
      print(RES)
asyncio.run(main())
