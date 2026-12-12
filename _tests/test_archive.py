from lib import *
import lib
# 畢業封存（statics.archivedAt）：大廳另列、團頁唯讀可看、不接受申請、各頁選單不列
F0 = lib.FIX
A = 'db["statics/s2"]={name:"絕伊甸挑戰團",createdAt:2,'
assert A in F0
FA = F0.replace(A, 'db["statics/s2"]={archivedAt:1765500000000,name:"絕伊甸挑戰團",createdAt:2,')
async def m():
  async with async_playwright() as pw:
    b = await browser(pw)
    lib.FIX = FA
    # 大廳：已畢業的團收在最下面
    ctx, p, errs, calls = await open_page(b, "index.html?mock=member", 1280, 900); await p.wait_for_timeout(900)
    ok(await p.locator('#teams details.arch-sec summary', has_text="已畢業的固定團（1）").count() == 1, "大廳：已畢業的固定團（1）收起來")
    ok(await p.locator('#teams > .teams .teamcard[data-team="s2"], #teams .teams-other .teamcard[data-team="s2"]').count() == 0, "大廳：已畢業的團不在一般清單")
    await p.click('#teams details.arch-sec summary'); await p.wait_for_timeout(200)
    ok("畢業" in await p.inner_text('.teamcard.arch[data-team="s2"]'), "卡片標示畢業日期")
    # 團頁：u1 不是 s2 成員 → 不出現申請表，顯示畢業列與陣容
    await p.click('.teamcard.arch[data-team="s2"]'); await p.wait_for_timeout(700)
    ok(await p.locator(".archbar").count() == 1 and await p.locator("#jNote").count() == 0, "已畢業的團頁：顯示畢業列，不能申請")
    ok(await p.locator(".tm-roster").count() == 1, "已畢業的團頁：陣容照常可看")
    ok(errs == [], "沒有 JS 錯誤 " + str(errs[:1])); await ctx.close()
    # 招募頁：不再招募
    ctx, p, errs, calls = await open_page(b, "news.html?mock=member&id=n2", 1180, 900); await p.wait_for_timeout(1000)
    ok("已經畢業，不再招募" in await p.inner_text(".recruit"), "招募文章：顯示已畢業、不再招募")
    ok(errs == [], "沒有 JS 錯誤 " + str(errs[:1])); await ctx.close()
    # 總團長封存／取消封存
    lib.FIX = F0
    ctx, p, errs, calls = await open_page(b, "index.html?mock=owner&team=s1", 1280, 900); await p.wait_for_timeout(900)
    await p.click('[data-act="manage"]'); await p.wait_for_timeout(600)
    await p.click('[data-mg="leaders"]'); await p.wait_for_timeout(400)
    btn = p.locator('[data-act="archive"]')
    ok(await btn.count() == 1, "管理頁有「封存」按鈕")
    await btn.click(); await p.wait_for_timeout(200)
    ok(not await p.evaluate("!!window.__MOCK.db['statics/s1'].archivedAt"), "按一次還不會封存")
    await btn.click(); await p.wait_for_timeout(600)
    ok(await p.evaluate("window.__MOCK.db['statics/s1'].archivedAt>0"), "再按一次：寫入 archivedAt")
    await p.click('[data-act="unarchive"]'); await p.wait_for_timeout(600)
    ok(await p.evaluate("!('archivedAt' in window.__MOCK.db['statics/s1'])"), "取消封存：移除 archivedAt")
    ok(errs == [], "沒有 JS 錯誤 " + str(errs[:1])); await ctx.close()
    await b.close(); print(RES)
asyncio.run(m())
