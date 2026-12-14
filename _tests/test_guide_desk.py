"""預習和校對流程只讀資料，使用者主動儲存才寫入。"""
from lib import *
import os
W = """async g => { const f=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
  await f.setDoc(f.doc(f.getFirestore(),'statics','s1','guides','gd'),g); }"""
async def main():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,_=await open_page(b,"guide.html?mock=owner&team=s1&duty=d1&g=gd",1480,940)
    p.set_default_timeout(6500)
    xp=json.load(open(os.path.join(os.path.dirname(__file__),"data","steplink-sample.json")))["blocks"][2]
    xp.update(id="xp1",marks=[dict(step=1,role="MT",v=0,label="狀態A"),dict(step=1,role="MT",v=0,label="狀態B")])
    bs=[dict(t="p",id="lead",text="先閱讀場地說明，再依照自己的職責確認集合位置。"),
        dict(t="h",id="h1",text="場地與約定"),dict(t="p",id="p1",text="先記住場地標記。"),
        dict(t="h",id="h2",text="走位練習"),xp,dict(t="p",id="p2",text="觀察 [第三步](step:3) 的走位。"),
        dict(t="h",id="h3",text="集合與分攤"),dict(t="p",id="p3",text="確認判定後再集合。")]
    await p.evaluate(W,dict(did="d1",by="u2",title="流程與機制",stage="",order=0,createdAt=1,updatedAt=1,blocks=bs))
    await p.wait_for_selector(".g-head");await p.wait_for_timeout(500)
    writes=lambda:p.evaluate("window.__writes.length")
    n=await writes()
    click=lambda a:p.locator('[data-desk="'+a+'"]:visible').first.click()
    async def shot(n):
      await p.wait_for_timeout(260)
      await p.screenshot(path=OUT+"/guide-desk-"+n+".png")
      ok(await p.evaluate("document.documentElement.scrollWidth<=innerWidth"),n+" 版面無溢位")
    await shot("read")
    await click("start")
    ok("先閱讀" in await p.inner_text(".g-prose"),"導讀在站位圖之前")
    await click("next");await click("next")
    await p.wait_for_selector(".g-party")
    ok(await p.locator(".g-party>div").count()==8 and await p.locator(".g-party i").count()==2,"小隊 8 人、同一隊員 2 個狀態")
    await click("down")
    ok(await p.locator(".g-party b").first.inner_text()=="ST","小隊排序")
    await shot("study")
    await p.click(".stepl")
    ok(await p.locator('[data-xi="2"][aria-current="step"]').count()==1,"段落可連動站位步驟")
    await p.wait_for_timeout(150)
    ok(await p.locator(".g-party").count()==0,"步驟變更時清除過期狀態")
    await p.set_viewport_size({"width":390,"height":844});await shot("mobile")
    await click("full");await p.set_viewport_size({"width":1480,"height":940})
    await p.click('[data-a="edit"]');await shot("author")
    await click("source");await p.fill('[aria-label="原文與個人筆記"]',"TEST_PRIVATE")
    await click("send")
    async with p.expect_download() as info:await p.click("#g-apply")
    packet=json.load(open(await (await info.value).path()))
    ok("TEST_PRIVATE" not in str(packet) and "xivplan" not in str(packet),"交稿不含私人原文或站位資料")
    await p.click(".g-dialog header button")
    await p.fill('[data-b="p1"][data-bf="text"]',"自行精修")
    for f in packet["fields"]:
      if f["id"] in ["p1.text","p2.text"]:f["after"]="測試文字"
    await click("review");await p.fill('[aria-label="稿件"]',json.dumps(packet))
    ok(await p.locator(".g-diff input:disabled").count()==1,"鎖定後改的文字")
    await p.fill(".g-diff textarea:enabled","確認第三步的走位。");await p.click("#g-apply")
    ok(await p.input_value('[data-b="p2"][data-bf="text"]')=="確認第三步的走位。","精修後帶回草稿")
    await click("draft");await p.fill('[aria-label="稿件"]',"## 處理順序\n先看分組\n- [情況一] 往左\n- [情況二] 往右\n\n> 觀察標記")
    await p.click("#g-apply")
    await click("preview")
    ok(await p.locator(".g-paths button").count()==2 and await p.locator(".g-note").count()==1,"分支及提醒")
    await click("back")
    ok(await writes()==n,"預習、匯入、比對、團員預覽沒有寫入")
    await p.click('[data-a="save"]');await p.wait_for_timeout(450)
    data=await p.evaluate("window.__writes.at(-1).data")
    out=next(x for x in data["blocks"] if x["id"]=="xp1")
    ok(out["marks"]==xp["marks"] and xp["xs"][0]["url"]==out["xs"][0]["url"] and "TEST_PRIVATE" not in str(data),"主動儲存保留原圖、標記，排除私人筆記")
    ok(not errs,"沒有 JS 錯誤 "+str(errs[:1]))
    await b.close();print(RES)
asyncio.run(main())
