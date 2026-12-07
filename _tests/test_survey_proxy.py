from lib import *
# 出席調查：登入才能填、本人自動帶入、只有代填名單（awayCfg/main，請假／揪團／出席調查共用）或團長能代填
W="""async(a)=>{const fs=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');const db=fs.getFirestore();await fs.setDoc(fs.doc(db,...a.path),a.data,a.merge?{merge:true}:{});}"""
U="http://localhost:8765/"
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    # （模擬環境未登入時讀不到調查，所以用「登入但不在名單」的帳號檢查不能選別人的名字）
    ctx,p,errs,calls=await open_page(b,"schedule.html?mock=plain&s=sv2",1280,900);await p.wait_for_timeout(1500)
    t=await p.locator("#fillView").inner_text()
    ok("不在這份調查的名單" in t and await p.locator("#fillView .namebtn").count()==0,"不在名單：不能選別人的名字")
    await ctx.close()
    ctx,p,errs,calls=await open_page(b,"schedule.html?mock=plain&s=sv1",1280,900);await p.wait_for_timeout(1500)
    ok("Jman" in await p.locator("#who").inner_text() and await p.locator('#who [data-act="changeName"]').count()==0,"一般隊員：自動是本人，沒有代填入口")
    await p.evaluate(W,{"path":["awayCfg","main"],"data":{"proxies":{"dc_867669258992222208":{"u5":True}}},"merge":True});await p.wait_for_timeout(800)
    ok(await p.locator('#who [data-act="changeName"]').count()==1,"開放代填後出現「代填其他人」")
    await p.click('#who [data-act="changeName"]');await p.wait_for_timeout(400)
    names=await p.locator("#fillView .namebtn").all_inner_texts()
    ok(len(names)==2 and any("諾爾" in x for x in names) and any("Jman" in x for x in names),"只列出本人和可代填的人 "+str(names))
    await p.locator("#fillView .namebtn",has_text="諾爾").click();await p.wait_for_timeout(500)
    ok("諾爾" in await p.locator("#who").inner_text(),"切換成代填對象")
    n0=len(await p.evaluate("window.__writes"))
    await p.locator("#fillGrid td.cell:not(.ev)").first.click();await p.wait_for_timeout(200)
    await p.locator('[data-act="save"]').first.click();await p.wait_for_timeout(800)
    ws=[w["path"] for w in (await p.evaluate("window.__writes"))[n0:]]
    ok("surveys/sv1/responses/c" in ws,"存到代填對象的回覆 "+str(ws))
    await p.reload();await p.wait_for_timeout(1500)
    ok("Jman" in await p.locator("#who").inner_text(),"重新整理後回到本人")
    await ctx.close()
    ctx,p,errs2,calls=await open_page(b,"schedule.html?mock=member&s=sv1",1280,900);await p.wait_for_timeout(1500)
    await p.click('#who [data-act="changeName"]');await p.wait_for_timeout(400)
    ok(await p.locator("#fillView .namebtn").count()==5,"該團的調查團長可以代填全部")
    ok(errs==[] and errs2==[],"沒有 JS 錯誤 "+str((errs+errs2)[:1]));await b.close();print(RES)
asyncio.run(m())
