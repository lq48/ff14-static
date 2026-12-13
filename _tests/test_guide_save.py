from lib import *
# 攻略編輯：儲存列固定在上方；「儲存」後留在編輯、停在原處；Ctrl+S 儲存；「完成」回到閱讀畫面、停在同一段
URL = "guide.html?mock=owner&team=s1&duty=d1&g=gs"
W = """async(a)=>{const fs=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');const db=fs.getFirestore();await fs.setDoc(fs.doc(db,...a.path),a.data);}"""
BL = []
for i in range(30): BL += [{"id": f"h{i}", "t": "h", "text": f"段落{i}"}, {"id": f"p{i}", "t": "p", "text": f"文字{i}\n第二行\n第三行"}]
G = {"did": "d1", "stage": "", "title": "儲存測試", "order": 1, "by": "u2", "createdAt": 1, "updatedAt": 1, "blocks": BL}
async def writes(p): return [w for w in await p.evaluate("window.__writes") if w["path"] == "statics/s1/guides/gs"]
TOP = lambda sel: f"document.querySelector('{sel}').getBoundingClientRect().top"
async def m():
  async with async_playwright() as pw:
    b = await browser(pw)
    for w in (1440, 390):
      ctx, p, errs, calls = await open_page(b, URL, w, 900); await p.wait_for_timeout(600)
      await p.evaluate(W, {"path": ["statics", "s1", "guides", "gs"], "data": G}); await p.wait_for_timeout(800)
      await p.locator('.vb', has=p.locator('p.bp', has_text="文字20")).hover()
      await p.click('[data-a="editat"][data-b="p20"]'); await p.wait_for_timeout(400)
      await p.locator('textarea[data-b="p20"]').fill("改過的文字20"); await p.wait_for_timeout(100)
      t0 = await p.evaluate(TOP('[data-bid="p20"]'))
      sb = await p.evaluate(TOP('.savebar'))
      ok(0 <= sb < 120, f"[{w}] 捲到下面時儲存列還在畫面上方（top {sb:.0f}）")
      n0 = len(await writes(p))
      await p.click('.savebar [data-a="save"]'); await p.wait_for_timeout(900)
      ws = await writes(p)
      ok(len(ws) == n0 + 1 and ws[-1]["data"]["blocks"][41]["text"] == "改過的文字20", f"[{w}] 按「儲存」有寫入")
      ok(await p.locator(".savebar").count() == 1 and "沒有變更" in await p.inner_text(".savebar"), f"[{w}] 儲存後留在編輯畫面")
      t1 = await p.evaluate(TOP('[data-bid="p20"]'))
      ok(abs(t1 - t0) < 30, f"[{w}] 儲存後停在原本的位置（{t0:.0f} → {t1:.0f}）")
      # Ctrl+S
      await p.locator('textarea[data-b="p20"]').fill("再改一次"); await p.keyboard.press("Control+s"); await p.wait_for_timeout(900)
      ws = await writes(p)
      ok(ws[-1]["data"]["blocks"][41]["text"] == "再改一次" and await p.locator(".savebar").count() == 1, f"[{w}] Ctrl+S 儲存、留在編輯")
      # 完成 → 閱讀畫面，停在同一段
      t2 = await p.evaluate(TOP('[data-bid="p20"]'))
      await p.click('.savebar [data-a="done"]'); await p.wait_for_timeout(900)
      ok(await p.locator(".savebar").count() == 0, f"[{w}] 按「完成」回到閱讀畫面")
      t3 = await p.evaluate(TOP('.vb[data-vb="p20"]'))
      ok(abs(t3 - t2) < 60, f"[{w}] 回到閱讀畫面時停在同一段（{t2:.0f} → {t3:.0f}）")
      ok(errs == [], f"[{w}] 沒有 JS 錯誤 " + str(errs[:1]))
      await p.screenshot(path=OUT + f"/GSV-{w}.png"); await ctx.close()
    await b.close(); print(RES)
asyncio.run(m())
