from lib import *
import json
# 攻略順序：能編輯全部的人可在目錄拖曳／↑↓ 調整（同階段）、依標題時間排序；匯入新文章依標題時間插入
URL="guide.html?mock={}&team=s1&duty=d1"
W="""async(a)=>{const fs=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');const db=fs.getFirestore();await fs.setDoc(fs.doc(db,...a.path),a.data,a.merge?{merge:true}:{});}"""
def G(id,title,order,by="u1"):return {"path":["statics","s1","guides",id],"data":{"did":"d1","stage":"","title":title,"order":order,"blocks":[{"id":"a","t":"p","text":"x"}],"by":by,"createdAt":1,"updatedAt":1}}
toc=lambda p:p.evaluate("[...document.querySelectorAll('nav.toc a[data-g], nav.toc .tg .tt')].map(e=>e.textContent)")
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,URL.format("owner"),1440,900);await p.wait_for_timeout(900)
    for a in (G("g1","暴風破 0:56",1),G("g2","通用規則",2),G("g3","暴風破 0:15",3)):await p.evaluate(W,a)
    await p.wait_for_timeout(700)
    ok(await toc(p)==["暴風破 0:56","通用規則","暴風破 0:15"],"一開始照 order")
    await p.click('nav.toc [data-a="sortg"]');await p.wait_for_timeout(300)
    ok(await p.locator("nav.toc .tg").count()==3 and await p.locator('nav.toc [data-a="gup"]').first.is_disabled(),"調整順序：每篇有拖曳把手與 ↑↓，第一篇不能上移")
    n0=len(await p.evaluate("window.__writes"))
    await p.click('nav.toc [data-a="sorttime"]');await p.wait_for_timeout(900)
    ok(await toc(p)==["暴風破 0:15","暴風破 0:56","通用規則"],"依標題時間排序：有時間的照時間，沒時間的排最後")
    ws=[w for w in (await p.evaluate("window.__writes"))[n0:] if w["path"].startswith("statics/s1/guides/")]
    ok(ws and all(w["op"]=="setMerge" and list(w["data"].keys())==["order"] for w in ws),"只寫 order 欄位（merge）")
    await p.click('nav.toc [data-a="gdn"][data-id="g3"]');await p.wait_for_timeout(700)
    ok(await toc(p)==["暴風破 0:56","暴風破 0:15","通用規則"],"↓ 下移")
    await p.locator('nav.toc [data-gdrag="g3"]').drag_to(p.locator('nav.toc .tg[data-tg="g1"]'),target_position={"x":20,"y":2});await p.wait_for_timeout(700)
    ok(await toc(p)==["暴風破 0:15","暴風破 0:56","通用規則"],"拖曳調整順序")
    await p.click('nav.toc [data-a="sortdone"]');await p.wait_for_timeout(300)
    ok(await p.locator("nav.toc .tg").count()==0 and await p.locator('nav.toc [data-a="sortg"]').count()==1,"完成：回到一般目錄")
    # 匯入新文章：依標題時間插到中間
    await p.click('[data-a="imp"]');await p.fill("#impt",json.dumps({"type":"guide-article","title":"樂園絕技 0:35","blocks":[{"t":"p","text":"y"}]},ensure_ascii=False))
    await p.click('[data-a="impgo"]');await p.wait_for_timeout(300);await p.click('[data-a="impnew"]');await p.wait_for_timeout(1200)
    ok(await toc(p)==["暴風破 0:15","樂園絕技 0:35","暴風破 0:56","通用規則"],"匯入：依標題時間插入 "+str(await toc(p)))
    # 不分階段的文章排在最上面，當成大項目（沒有「其他」小標）
    g4=G("g9","二王打法 0:10",1);g4["data"]["stage"]="st1";await p.evaluate(W,g4);await p.wait_for_timeout(700)
    tt=await p.evaluate("[...document.querySelectorAll('nav.toc > *')].map(e=>e.tagName+':'+e.textContent.trim()+':'+e.className)")
    first=[x for x in tt if x.startswith("A:")][0]; h5=[x for x in tt if x.startswith("H5:")]
    ok(h5==["H5:一王:"] and tt.index(h5[0])>tt.index([x for x in tt if "通用規則" in x][0]) and "top" in [x for x in tt if "通用規則" in x][0],"不分階段的排最上面、是大項目，沒有「其他」小標 "+str(tt[:6]))
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    # 只能編輯自己的：沒有調整順序
    ctx,p,errs,calls=await open_page(b,URL.format("plain"),1440,900);await p.wait_for_timeout(900)
    await p.evaluate(W,{"path":["statics","s1"],"data":{"modules":{"guide":"all"}},"merge":True})
    await p.evaluate(W,{"path":["statics","s1","members","u5"],"data":{"perms":{"guide":"own"}},"merge":True})
    for a in (G("g1","A 0:56",1,"u2"),G("g2","B",2,"u2")):await p.evaluate(W,a)
    await p.wait_for_timeout(900)
    ok(await p.locator(".toc a",has_text="A 0:56").count()==1 and await p.locator('[data-a="sortg"]').count()==0,"編輯自己的：沒有「調整順序」")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await b.close();print(RES)
asyncio.run(m())
