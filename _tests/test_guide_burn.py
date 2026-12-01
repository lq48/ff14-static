from lib import *
import os,re
# 攻略：燃燒擊踩塔小工具（塔在哪側、北中南人數、火／雷 → 誰踩哪座塔、完整站位圖）
F=os.path.join(os.path.dirname(__file__),"data","burn-sample.json")
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,"guide.html?mock=owner&team=s1&duty=d1",1100,900);await p.wait_for_timeout(800)
    await p.click('[data-a="imp"]');await p.set_input_files("#impf",F);await p.wait_for_timeout(400)
    ok("燃燒擊踩塔小工具 1" in await p.inner_text("#modal"),"匯入預覽認得踩塔小工具")
    await p.click('[data-a="impnew"]');await p.wait_for_timeout(2200)
    f=p.locator(".bburn");res=lambda:f.locator(".res").inner_text()
    t=re.sub(r"\s+"," ",await res())
    ok("北塔（3 人）： H1 D1 D2" in t and "中塔（1 人）： H2" in t and "南塔（2 人）： D4 D3" in t and "去東側" in t,"預設 312、西側：分配正確 "+t)
    ok(await f.locator(".xpv-steps button").count()==5,"雷：5 步")
    await f.locator('[data-a="bnel"][data-v="fire"]').click();await p.wait_for_timeout(1200)
    ok(await f.locator(".xpv-steps button").count()==6,"火：6 步（多了往中間衝和擊退）")
    await f.locator('[data-a="bnc"][data-i="1"][data-d="1"]').click();await p.wait_for_timeout(600)
    ok("合計要 6 人" in await res() and await f.locator(".xpv").count()==0,"人數不對：提示、圖收起")
    await f.locator('[data-a="bnc"][data-i="0"][data-d="-1"]').click();await p.wait_for_timeout(1200)
    t=re.sub(r"\s+"," ",await res())
    ok("北塔（2 人）： H1 D1" in t and "中塔（2 人）： H2 D2" in t and "南塔（2 人）： D4 D3" in t,"222：每座各補一人 "+t)
    await f.locator('[data-a="bnside"][data-v="e"]').click();await p.wait_for_timeout(1000)
    ok("去西側" in await res(),"塔在東側：雙 T 去西側")
    await f.locator('[data-a="bnrnd"]').click();await p.wait_for_timeout(1300)
    ok("北塔" in await res() and await f.locator(".xpv-steps button").count() in (5,6),"隨機出題")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await b.close();print(RES)
asyncio.run(m())
