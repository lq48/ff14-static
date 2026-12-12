from lib import *
# 攻略編輯：從中間插入區塊、閱讀時點鉛筆直接編輯那一段、編輯時點目錄跳到那一段
URL = "guide.html?mock=owner&team=s1&duty=d1&g=gi"
W = """async(a)=>{const fs=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');const db=fs.getFirestore();await fs.setDoc(fs.doc(db,...a.path),a.data);}"""
G = {"did": "d1", "stage": "", "title": "插入測試", "order": 1, "by": "u2", "createdAt": 1, "updatedAt": 1, "blocks": [
    {"id": "h1", "t": "h", "text": "第一段"}, {"id": "p1", "t": "p", "text": "文字一"},
    {"id": "h2", "t": "h", "text": "第二段"}, {"id": "p2", "t": "p", "text": "文字二"},
    {"id": "h3", "t": "h", "text": "第三段"}, {"id": "p3", "t": "p", "text": "文字三"}]}
async def last(p): return [w for w in await p.evaluate("window.__writes") if w["path"] == "statics/s1/guides/gi"][-1]["data"]
async def m():
  async with async_playwright() as pw:
    b = await browser(pw)
    for w in (1440, 390):
      ctx, p, errs, calls = await open_page(b, URL, w, 900); await p.wait_for_timeout(600)
      await p.evaluate(W, {"path": ["statics", "s1", "guides", "gi"], "data": G}); await p.wait_for_timeout(800)
      # 閱讀：每段有鉛筆；點第二段的文字 → 進編輯並停在那一段
      ok(await p.locator('.vb .vedit').count() == 6, f"[{w}] 每個區塊都有「編輯這裡」")
      await p.locator('.vb', has=p.locator('p.bp', has_text="文字二")).hover()
      await p.click('[data-a="editat"][data-b="p2"]'); await p.wait_for_timeout(400)
      ok(await p.locator(".savebar").count() == 1, f"[{w}] 點鉛筆進入編輯")
      foc = await p.evaluate("document.activeElement && document.activeElement.dataset.b")
      ok(foc == "p2", f"[{w}] 游標停在點的那一段（{foc}）")
      top = await p.evaluate("document.getElementById('b-p2').getBoundingClientRect().top")
      ok(0 <= top < 900, f"[{w}] 畫面捲到那一段（top {top:.0f}）")
      # 從中間插入：在「第二段」前面插入條列
      await p.click('[data-a="insat"][data-i="2"]'); await p.wait_for_timeout(200)
      ok(await p.locator(".addbar.inl").count() == 1, f"[{w}] 點「＋ 插入」出現插入列")
      await p.click('.addbar.inl [data-a="add"][data-t="ul"]'); await p.wait_for_timeout(200)
      await p.keyboard.type("插在中間")
      await p.click('.addbar.inl [data-a="add"][data-t="p"]'); await p.wait_for_timeout(200)
      await p.keyboard.type("接著插")
      await p.click('[data-a="insx"]'); await p.wait_for_timeout(200)
      await p.click('.addbar:not(.inl) [data-a="add"][data-t="p"]'); await p.wait_for_timeout(200)
      await p.keyboard.type("最後")
      await p.click('[data-a="save"]'); await p.wait_for_timeout(700)
      d = await last(p)
      seq = [x.get("text") or "/".join(x.get("items", [])) for x in d["blocks"]]
      ok(seq == ["第一段", "文字一", "插在中間", "接著插", "第二段", "文字二", "第三段", "文字三", "最後"], f"[{w}] 插入位置正確：" + "、".join(seq))
      # 編輯時點目錄跳到那一段
      if w == 1440:
        await p.click('[data-a="edit"]'); await p.wait_for_timeout(400)
        await p.click('.toc a.sub[href="#b-h3"]'); await p.wait_for_timeout(400)
        top = await p.evaluate("document.getElementById('b-h3').getBoundingClientRect().top")
        ok(0 <= top < 200, f"編輯中點目錄跳到「第三段」（top {top:.0f}）")
      ok(await p.evaluate("document.documentElement.scrollWidth-innerWidth") <= 0, f"[{w}] 無水平溢位")
      ok(errs == [], f"[{w}] 沒有 JS 錯誤 " + str(errs[:1]))
      await p.screenshot(path=OUT + f"/GE3-{w}.png"); await ctx.close()
    await b.close(); print(RES)
asyncio.run(m())
