from lib import *
import os
# 攻略法：絕亞生命計數法（來來式）小工具、不分職能的隊員圖示、絕亞 P3 地板
URL="guide.html?mock=owner&team=s1&duty=d1"
F=os.path.join(os.path.dirname(__file__),"data","tea-guide-sample.json")
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,URL,1440,900);await p.wait_for_timeout(900)
    await p.click('[data-a="imp"]');await p.wait_for_timeout(200)
    await p.set_input_files("#impf",F);await p.wait_for_timeout(500)
    ok("生命計數法小工具 1" in await p.inner_text("#modal"),"匯入預覽：認得生命計數法小工具")
    await p.click('[data-a="impnew"]');await p.wait_for_timeout(2500)
    res=p.locator(".blc .res")
    t=await res.inner_text()
    ok("北圈" in t and "東圈" in t,"預設 D1、D2：北圈、東圈 "+t)
    ok(await p.locator('.blc .res img[src], .blc .res svg').count()>0 or "MT" in t,"結果用位置圖示")
    svg=p.locator(".blc .xpm svg").first
    ok(await svg.count()==1,"畫出站位圖")
    ok(await p.locator(".blc .xpv-steps [data-xi]").count()==4,"4 個步驟")
    # 改成 D1、D3：雙 T 北、雙補南
    await p.click('.blc [data-a="lcpk"][data-k="D2"]');await p.wait_for_timeout(200)
    ok("還要再點 1 位" in await res.inner_text(),"取消一位：提示還要再點")
    await p.click('.blc [data-a="lcpk"][data-k="D3"]');await p.wait_for_timeout(900)
    t=await res.inner_text();ok("北圈" in t and "南圈" in t and "D2" in t and "D4" in t,"D1、D3：北圈＋南圈，D2、D4 沒被點 "+t)
    # 第三位：換掉最早點的
    await p.click('.blc [data-a="lcpk"][data-k="D4"]');await p.wait_for_timeout(900)
    ok(await p.locator('.blc [data-a="lcpk"][aria-pressed="true"]').count()==2,"點第三位時只保留 2 位")
    await p.click('.blc [data-a="lcrnd"]');await p.wait_for_timeout(900)
    # 坦克優先 北＞西＞東：點 D2（東）、D4（西）→ 雙 T 西、雙補東
    for k in ("D1","D2","D3","D4"):
      if await p.locator(f'.blc [data-a="lcpk"][data-k="{k}"][aria-pressed="true"]').count(): await p.click(f'.blc [data-a="lcpk"][data-k="{k}"]')
    await p.click('.blc [data-a="lcpk"][data-k="D2"]');await p.click('.blc [data-a="lcpk"][data-k="D4"]');await p.wait_for_timeout(900)
    hs=(await res.inner_html()).split("<br>");W=[x for x in hs if "西圈" in x];E=[x for x in hs if "東圈" in x]
    ok(W and E and "aria-label=\"MT\"" in W[0] and "aria-label=\"H1\"" in E[0],"東＋西：雙 T 西、雙補東")
    # 圈跟著 DD 走：第 2 步的圈畫在「跟著隊員」的圖層
    await p.click('.blc .xpv-steps [data-xi="1"]');await p.wait_for_timeout(300)
    ok(len((await p.locator(".blc .xpv-stage svg").first.get_attribute("data-follows")).split())==2 and await p.locator(".blc .arena-plane canvas").count()==1,"第 2 步：兩個黃圈跟著被點名的 DD 移動")
    # 小一級的標題
    ok(await p.locator("h4.bh.sub").count()==4 and await p.locator(".toc a.sub2").count()==4,"P3 底下的機制是小一級標題（目錄縮排）")
    ok(await p.locator('.blc [data-a="lcpk"][aria-pressed="true"]').count()==2 and "圈" in await res.inner_text(),"隨機出題")
    # 綠球站位圖：不分職能的隊員圖示、P3 地板
    ok(await p.locator('.bxp image[href="arena/tea-p3.svg"]').count()>=1,"使用絕亞 P3 地板")
    ok(await p.locator('.bxp .tok path[stroke="#e0bd68"], .bxp path[stroke="#e0bd68"]').count()>=5,"綠球位置用不分職能的隊員圖示")
    ok(await p.locator('[data-a="vplay"][data-src*="bilibili"]').count()==2,"兩段參考影片")
    await p.screenshot(path=OUT+"/LC-view.png",full_page=True)
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close();await b.close();print(RES)
asyncio.run(m())
