from lib import *
import lib
# 指導教官（members.coach）：不算正選人數、招募進度、裝備進度、請假；可以排進位置當替補
F0 = lib.FIX
A = 'act.forEach(k=>db["statics/s1/members/"+k]={status:"active",perms:{bis:"own",mit:"view"}});'
B = '["u2","u9"].forEach(k=>db["statics/s2/members/"+k]={status:"active"});'
assert A in F0 and B in F0
lib.FIX = F0.replace(A, A + 'if(db["statics/s1/members/u7"])db["statics/s1/members/u7"].coach=true;') \
            .replace(B, B + 'db["statics/s2/members/u3"]={status:"active",coach:true};')
async def m():
  async with async_playwright() as pw:
    b = await browser(pw)
    # 固定團頁：u7 是 D4 又是教官 → 7 位正選・1 位指導教官
    ctx, p, errs, calls = await open_page(b, "index.html?mock=owner&team=s1", 1280, 900); await p.wait_for_timeout(900)
    t = await p.inner_text(".tm-count")
    ok("7 位正選" in t and "1 位指導教官" in t, "人數：教官不算正選 " + t)
    d4 = await p.inner_text('.tm-roster .slot[data-slotpick="D4"]')
    ok("指導教官" in d4, "排在 D4 的教官卡片有「指導教官」標籤")
    # 成員管理：勾選框
    await p.click('[data-act="manage"]'); await p.wait_for_timeout(700)
    ok(await p.is_checked('[data-coach="u7"]') and not await p.is_checked('[data-coach="u5"]'), "成員管理：u7 已勾指導教官")
    await p.check('[data-coach="u5"]'); await p.wait_for_timeout(500)
    ok(await p.evaluate("window.__MOCK.db['statics/s1/members/u5'].coach===true"), "勾選後寫入 coach:true")
    await p.uncheck('[data-coach="u5"]'); await p.wait_for_timeout(500)
    ok(await p.evaluate("window.__MOCK.db['statics/s1/members/u5'].coach===false"), "取消後 coach:false")
    ok(errs == [], "沒有 JS 錯誤 " + str(errs[:1])); await ctx.close()
    # 裝備進度：不列教官；請假日曆預覽沒有錯誤
    ctx, p, errs, calls = await open_page(b, "index.html?mock=member&team=s1&mod=bis", 1280, 900); await p.wait_for_timeout(900)
    tabs = await p.query_selector_all('[data-bistab]')
    for tb in tabs:
        if "全團" in (await tb.inner_text()): await tb.click(); await p.wait_for_timeout(400)
    ok(await p.locator('.bcard[data-bisgo="u7"]').count() == 0 and await p.locator('.bcard').count() >= 1, "裝備進度不列指導教官")
    ok(errs == [], "沒有 JS 錯誤 " + str(errs[:1])); await ctx.close()
    # 絕伊甸招募頁：教官 u3 不算正式錄取，另列「指導教官（不佔名額）」
    ctx, p, errs, calls = await open_page(b, "news.html?mock=member&id=n2", 1180, 900); await p.wait_for_timeout(1000)
    ok("2</b> / 8" in await p.inner_html(".rc-prog"), "招募進度仍是 2/8（教官不算）")
    ex = await p.inner_text(".rc-exs")
    ok("指導教官（不佔名額）" in ex, "教官另列在「指導教官（不佔名額）」")
    ok(errs == [], "沒有 JS 錯誤 " + str(errs[:1])); await ctx.close()
    await b.close(); print(RES)
asyncio.run(m())
