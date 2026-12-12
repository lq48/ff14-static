from lib import *
import os,json
# 攻略法：匯入文章（含圖片）、同名時取代／另存、錯誤檔案
URL="guide.html?mock=owner&team=s1&duty=d1"
F=os.path.join(os.path.dirname(__file__),"data","guide-import-sample.json")
T=open(F,encoding="utf-8").read()
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,URL,1440,900);await p.wait_for_timeout(900)
    await p.click('[data-a="imp"]');await p.wait_for_timeout(200)
    await p.set_input_files("#impf",F);await p.wait_for_timeout(500)
    ok("匯入「通用規則」" in await p.inner_text("#modal") and "圖片檔 1 張" in await p.inner_text("#modal"),"選檔案：顯示標題、區塊數、圖片數")
    n0=len(await p.evaluate("window.__writes"))
    await p.click('[data-a="impnew"]');await p.wait_for_timeout(1500)
    ws=(await p.evaluate("window.__writes"))[n0:]
    imgs=[w for w in ws if w["path"].startswith("statics/s1/guideImgs/")];gs=[w for w in ws if w["path"].startswith("statics/s1/guides/")]
    ok(len(imgs)==1 and all(w["data"]["data"].startswith("data:image/webp") and w["data"]["by"]=="u2" for w in imgs),"圖片先上傳到 guideImgs")
    d=gs[-1]["data"] if gs else {}
    ok(d.get("title")=="通用規則" and d.get("by")=="u2" and sum(1 for x in d["blocks"] if x["t"]=="img")==1 and all(x.get("img") for x in d["blocks"] if x["t"]=="img"),"文章存好，圖片區塊換成圖片 id")
    ok(await p.locator("article h2").inner_text()=="通用規則" and await p.locator("h3.bh").count()==2,"匯入後直接打開那篇")
    await p.wait_for_timeout(500);ok(await p.locator("figure.bimg img").count()==0 and await p.locator("figure.bimg.cl .imgtg").count()==1,"閱讀時圖片預設收起，不載入")
    await p.click('figure.bimg.cl .imgtg');await p.wait_for_timeout(500);ok(await p.locator("figure.bimg img").count()==1,"點「顯示圖片」才載入那張")
    await p.click('[data-a="imgclose"]');await p.wait_for_timeout(200);ok(await p.locator("figure.bimg img").count()==0,"可以再收起")
    await p.click('[data-a="imgall"]');await p.wait_for_timeout(500);ok(await p.locator("figure.bimg img").count()==1 and await p.evaluate("localStorage.getItem('guideImgAll')")=="1","一鍵展開全部圖片，記住這個選擇")
    ok(await p.locator('.bul img.gi[src="icons/status/damage-down.png"]').count()==1 and await p.locator('.bul img.gi[src="icons/status/doom-mark.png"]').count()==1 and await p.locator('.cr',has_text='SQUARE ENIX').count()==1,"文字裡的 debuff 圖示（遊戲原圖）＋頁尾版權聲明")
    ok(await p.locator('.bp svg.gi-r').count()==8,"MT～D4 的位置小圖示")
    await p.screenshot(path=OUT+"/GI-view.png",full_page=True)
    # 同名：取代
    await p.click('[data-a="imp"]');await p.fill("#impt",T.replace("持續 3 分鐘","持續三分鐘"));await p.click('[data-a="impgo"]');await p.wait_for_timeout(300)
    ok("已經有一篇「通用規則」" in await p.inner_text("#modal") and await p.locator('[data-a="imprep"]').count()==1,"同名文章：問要取代還是另存")
    gid=gs[-1]["path"].split("/")[-1]
    await p.click('[data-a="imprep"]');await p.wait_for_timeout(1500)
    ws=[w for w in await p.evaluate("window.__writes") if w["path"].startswith("statics/s1/guides/")]
    ok(ws[-1]["path"].endswith(gid) and "持續三分鐘" in json.dumps(ws[-1]["data"],ensure_ascii=False) and ws[-1]["data"]["by"]=="u2","取代：寫回同一篇、作者不變")
    ok(await p.locator(".toc a:not(.sub)",has_text="通用規則").count()==1,"取代後目錄還是一篇")
    ok(await p.locator("figure.bimg.al-l").count()==1,"匯入檔可以指定圖片靠左")
    # 圖片位置：改成靠右
    await p.click('[data-a="edit"]');await p.wait_for_timeout(300)
    await p.click('[data-a="bal"][data-v="r"]');await p.click('[data-a="save"]');await p.wait_for_timeout(800)
    d2=[w for w in await p.evaluate("window.__writes") if w["path"].startswith("statics/s1/guides/")][-1]["data"]
    ok([x.get("al") for x in d2["blocks"] if x["t"]=="img"]==["r"],"編輯時可以選靠左／置中／靠右，存進文章")
    await p.wait_for_timeout(400)
    fb=await p.locator("figure.bimg").bounding_box();ib=await p.locator("figure.bimg img").bounding_box()
    ok(abs((fb["x"]+fb["width"])-(ib["x"]+ib["width"]))<2,"靠右：圖片貼齊右邊")
    # 插入圖示（編輯）、不認得的名稱照原樣顯示
    await p.click('[data-a="edit"]');await p.wait_for_timeout(300)
    pb=await p.locator('[data-a="ficon"]').first.get_attribute("data-b")
    await p.locator(f'textarea[data-b="{pb}"]').click();await p.keyboard.press("End")
    await p.click(f'[data-a="ficon"][data-b="{pb}"]');await p.wait_for_timeout(200)
    ok(await p.locator("#modal .icpick button").count()==10,"插入圖示：10 個可選")
    await p.click('#modal [data-a="ipick"][data-k="H2"]');await p.wait_for_timeout(100)
    ok((await p.input_value(f'textarea[data-b="{pb}"]')).endswith("{{H2}}"),"插入成 {{H2}}")
    await p.keyboard.type("{{不存在}}<img src=x onerror=window.__x=1>")
    await p.click('[data-a="save"]');await p.wait_for_timeout(800)
    ok("{{不存在}}" in await p.inner_text("main") and await p.evaluate("window.__x") is None,"不認得的圖示名稱照原樣顯示、不會執行 HTML")
    # 壞檔案
    await p.click('[data-a="imp"]');await p.fill("#impt",'{"type":"mit-seed"}');await p.click('[data-a="impgo"]');await p.wait_for_timeout(300)
    ok("這不是攻略文章的匯入檔" in await p.inner_text("#toast"),"不是攻略檔：提示")
    await p.fill("#impt",json.dumps({"type":"guide-article","title":"x","blocks":[{"t":"img","file":"nope"}]}));await p.click('[data-a="impgo"]');await p.wait_for_timeout(300)
    ok("找不到圖片「nope」" in await p.inner_text("#toast"),"缺圖片：提示")
    await p.fill("#impt",json.dumps({"type":"guide-article","title":"x","blocks":[{"t":"img","file":"a"}],"images":{"a":"javascript:alert(1)"}}));await p.click('[data-a="impgo"]');await p.wait_for_timeout(300)
    ok("找不到圖片「a」或格式不對" in await p.inner_text("#toast") and await p.locator('[data-a="impnew"]').count()==0,"圖片不是 data:image：拒絕")
    # 減傷軸站位圖用「時間＋機制」指定 → 換成列 id
    await p.fill("#impt",json.dumps({"type":"guide-article","title":"連動","blocks":[{"t":"xpref","at":"9:99","mech":"不存在"}]},ensure_ascii=False));await p.click('[data-a="impgo"]');await p.wait_for_timeout(300)
    ok("減傷軸找不到「9:99 不存在」" in await p.inner_text("#toast"),"減傷軸找不到那一列：提示")
    await p.fill("#impt",json.dumps({"type":"guide-article","title":"連動","blocks":[{"t":"xpref","at":"1:10","mech":"全體 AOE D","v":1,"cap":"x"}]},ensure_ascii=False));await p.click('[data-a="impgo"]');await p.wait_for_timeout(300)
    n0=len(await p.evaluate("window.__writes"));await p.click('[data-a="impnew"]');await p.wait_for_timeout(1200)
    gs=[w for w in (await p.evaluate("window.__writes"))[n0:] if w["path"].startswith("statics/s1/guides/")]
    xb=gs[-1]["data"]["blocks"][0] if gs else {}
    ok(xb.get("t")=="xpref" and xb.get("row")=="r4" and xb.get("v")==1 and "at" not in xb and "mech" not in xb,"減傷軸站位圖：換成那一列的 id（r4）")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    # 一般成員看不到匯入
    ctx,p,errs,calls=await open_page(b,"guide.html?mock=plain&team=s1&duty=d1",1440,900);await p.wait_for_timeout(700)
    W="""async(a)=>{const fs=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');const db=fs.getFirestore();await fs.setDoc(fs.doc(db,...a.path),a.data,{merge:true});}"""
    await p.evaluate(W,{"path":["statics","s1"],"data":{"modules":{"guide":"all"}}});await p.wait_for_timeout(600)
    ok(await p.locator('[data-a="imp"]').count()==0,"可檢視的成員沒有匯入按鈕")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close();await b.close();print(RES)
asyncio.run(m())
