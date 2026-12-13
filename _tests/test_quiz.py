from lib import *
import re
# 隨堂測驗：出題（編輯器）、開放作答、作答一次、交卷、公布後看成績與排行榜、再練一次
W = """async(a)=>{const fs=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');const db=fs.getFirestore();await fs.setDoc(fs.doc(db,...a.path),a.data);}"""
OPEN = """async()=>{const fs=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');const db=fs.getFirestore();
const s=JSON.parse(JSON.stringify(window.__MOCK.db['statics/s1']));s.modules={...(s.modules||{}),guide:'all'};await fs.setDoc(fs.doc(db,'statics','s1'),s);}"""
Q = {"title": "P1 小考", "intro": "看完攻略再來<img src=x onerror=window.__x=1>", "qs": [{"id": "a", "q": "火球誰不分攤？", "o": ["MT", "H2", "D1", "H3"]}, {"id": "b", "q": "旋風之後要？", "o": ["馬上移動", "站著不動"]}],
     "open": True, "revealed": False, "by": "u2", "order": 1, "createdAt": 1, "updatedAt": 1}
K = {"a": {"a": 1, "b": 0}, "e": {"a": "H2 負責誘導液體地獄", "b": "旋風讀條完立刻移動"}}
async def m():
  async with async_playwright() as pw:
    b = await browser(pw)
    # 出題：總團長用編輯器建立考卷
    ctx, p, errs, calls = await open_page(b, "quiz.html?mock=owner&team=s1", 1280, 900); await p.wait_for_timeout(700)
    await p.click('[data-a="new"]'); await p.wait_for_timeout(200)
    await p.fill('#eT', "測試考卷")
    await p.fill('[data-e="q"][data-i="0"]', "第一題？")
    for j, t in enumerate(["甲", "乙", "丙", "丁"]): await p.fill(f'[data-e="o"][data-i="0"][data-j="{j}"]', t)
    await p.click('[data-a="save"]'); await p.wait_for_timeout(300)
    ok("還沒設正解" in await p.inner_text("#toast"), "沒設正解不能存")
    await p.check('[data-e="a"][data-i="0"][data-j="2"]')
    await p.fill('[data-e="e"][data-i="0"]', "因為丙")
    await p.click('[data-a="save"]'); await p.wait_for_timeout(700)
    ws = await p.evaluate("window.__writes")
    qw = [w for w in ws if re.match(r"statics/s1/quizzes/[^/]+$", w["path"])]; kw = [w for w in ws if w["path"].endswith("/key/k")]
    ok(qw and qw[-1]["data"]["title"] == "測試考卷" and "a" not in qw[-1]["data"]["qs"][0] and qw[-1]["data"]["open"] is False, "考卷存檔：題目不含正解，預設未開放")
    ok(kw and list(kw[-1]["data"]["a"].values()) == [2] and list(kw[-1]["data"]["e"].values()) == ["因為丙"], "正解、詳解另存在 key")
    await p.click('[data-a="open"]'); await p.wait_for_timeout(400)
    ok(await p.evaluate("Object.entries(window.__MOCK.db).some(([k,v])=>/statics\\/s1\\/quizzes\\/[^/]+$/.test(k)&&v.open===true)"), "開放作答")
    ok(errs == [], "出題沒有 JS 錯誤 " + str(errs[:1])); await ctx.close()
    # 作答：一般成員（u5，不是團長）
    for w in (1280, 390):
      ctx, p, errs, calls = await open_page(b, "quiz.html?mock=plain&team=s1&q=qz", w, 900); await p.wait_for_timeout(500)
      await p.evaluate(OPEN); await p.evaluate(W, {"path": ["statics", "s1", "quizzes", "qz"], "data": Q})
      await p.evaluate(W, {"path": ["statics", "s1", "quizzes", "qz", "key", "k"], "data": K}); await p.wait_for_timeout(900)
      ok(await p.locator('[data-a="start"]').count() == 1, f"[{w}] 成員看得到「開始作答」")
      ok(await p.locator(".intro img").count() == 0 and not await p.evaluate("window.__x"), f"[{w}] 考卷文字當純文字顯示")
      await p.click('[data-a="start"]'); await p.wait_for_timeout(500)
      ok(await p.evaluate("window.__MOCK.db['statics/s1/quizzes/qz/subs/u5'].state==='started'"), f"[{w}] 開始作答就建立作答紀錄（只算第一次）")
      await p.check('input[data-pick="a"][value="1"]')
      await p.click('[data-a="submit"]'); await p.wait_for_timeout(200)
      ok("還有 1 題沒作答" in await p.inner_text('[data-a="submit"]'), f"[{w}] 沒寫完要再按一次才交卷")
      await p.check('input[data-pick="b"][value="1"]'); await p.wait_for_timeout(100)
      await p.click('[data-a="submit"]'); await p.wait_for_timeout(700)
      sub = await p.evaluate("window.__MOCK.db['statics/s1/quizzes/qz/subs/u5']")
      ok(sub["state"] == "done" and sub["answers"] == {"a": 1, "b": 1}, f"[{w}] 交卷：存下答案")
      t = await p.inner_text("#app"); 
      ok("已交卷" in t and "等團長公布解答" in t and await p.locator("table.lb").count() == 0 and "/ 2" not in t, f"[{w}] 公布前看不到成績和排行榜")
      # 公布解答（另一位成員也交卷了）
      await p.evaluate(W, {"path": ["statics", "s1", "quizzes", "qz", "subs", "u3"], "data": {"startedAt": 1000, "state": "done", "answers": {"a": 1, "b": 0}, "submittedAt": 61000}})
      # 出題者的畫面公布時會寫 board（只有名次和用時）；這裡直接放
      await p.evaluate(W, {"path": ["statics", "s1", "quizzes", "qz", "board", "b"], "data": {"rows": [{"u": "u3", "rk": 1, "ms": 60000}, {"u": "u5", "rk": 2, "ms": 1000}], "at": 1}})
      await p.evaluate(W, {"path": ["statics", "s1", "quizzes", "qz"], "data": {**Q, "revealed": True}}); await p.wait_for_timeout(1200)
      t = await p.inner_text("#app")
      ok("1 / 2" in t and "詳解" in t and "H2 負責誘導液體地獄" in t, f"[{w}] 公布後：自己的分數 1/2 和詳解")
      rows = await p.locator("table.lb tbody tr").all_inner_texts()
      ok(len(rows) == 2 and rows[0].startswith("1") and "/ 2" not in rows[0] and "1 / 2" in rows[1], f"[{w}] 排行榜：看得到名次，看不到別人的分數 " + str(rows))
      ok(await p.locator("table.lb tr.me").count() == 1, f"[{w}] 排行榜標出自己")
      ok(await p.locator("table.at").count() == 0, f"[{w}] 成員看不到作答分析")
      reads = await p.evaluate("window.__reads")
      ok("statics/s1/quizzes/qz/subs" not in reads, f"[{w}] 成員不讀其他人的作答")
      await p.click('[data-a="practice"]'); await p.wait_for_timeout(300)
      await p.check('input[data-pick="a"][value="1"]'); await p.check('input[data-pick="b"][value="0"]')
      await p.click('[data-a="practiceDone"]'); await p.wait_for_timeout(300)
      ok("2 / 2" in await p.inner_text(".score"), f"[{w}] 再練一次：自己對答案")
      sub2 = await p.evaluate("window.__MOCK.db['statics/s1/quizzes/qz/subs/u5']")
      ok(sub2["answers"] == {"a": 1, "b": 1}, f"[{w}] 練習不改第一次的成績")
      ok(await p.evaluate("document.documentElement.scrollWidth-innerWidth") <= 0, f"[{w}] 無水平溢位")
      ok(errs == [], f"[{w}] 沒有 JS 錯誤 " + str(errs[:1]))
      await p.screenshot(path=OUT + f"/QZ-{w}.png", full_page=True); await ctx.close()
    # 出題者：作答分析表、公布時寫排行榜（沒有分數）
    ctx, p, errs, calls = await open_page(b, "quiz.html?mock=owner&team=s1&q=qz", 1280, 900); await p.wait_for_timeout(500)
    await p.evaluate(W, {"path": ["statics", "s1", "quizzes", "qz"], "data": Q})
    await p.evaluate(W, {"path": ["statics", "s1", "quizzes", "qz", "key", "k"], "data": K})
    await p.evaluate(W, {"path": ["statics", "s1", "quizzes", "qz", "subs", "u3"], "data": {"startedAt": 1000, "state": "done", "answers": {"a": 1, "b": 0}, "submittedAt": 61000}})
    await p.evaluate(W, {"path": ["statics", "s1", "quizzes", "qz", "subs", "u5"], "data": {"startedAt": 1000, "state": "done", "answers": {"a": 0, "b": 0}, "submittedAt": 31000}})
    await p.evaluate(W, {"path": ["statics", "s1", "quizzes", "qz", "subs", "u6"], "data": {"startedAt": 1000, "state": "started"}}); await p.wait_for_timeout(1200)
    body = await p.locator("table.at tbody").inner_text()
    ok(await p.locator("table.at").count() == 1 and "作答中" in body, "出題者看得到作答分析表（含作答中的人）")
    ok(await p.locator("table.at td.c-ng").count() == 1 and await p.locator("table.at td.c-ok").count() == 3, "每題對錯標色：1 個錯、3 個對")
    foot = await p.locator("table.at tfoot").inner_text()
    ok("50%" in foot and "100%" in foot and "1 / 2" in foot, "最下面有每題答對率 " + foot.replace("\n", " "))
    ok("還沒作答" in await p.inner_text(".panel:has(table.at) .hint"), "列出還沒作答的成員")
    rv = p.locator('[data-a="reveal"]'); await rv.click(); await p.wait_for_timeout(150); await rv.click(); await p.wait_for_timeout(800)
    bd = await p.evaluate("window.__MOCK.db['statics/s1/quizzes/qz/board/b']")
    ok(bd and [r["u"] for r in bd["rows"]] == ["u3", "u5"] and all(set(r) == {"u", "rk", "ms"} for r in bd["rows"]), "公布時寫入排行榜：只有名次和用時，沒有分數、答案")
    ok(errs == [], "出題者沒有 JS 錯誤 " + str(errs[:1]))
    await p.screenshot(path=OUT + "/QZ-analysis.png", full_page=True); await ctx.close()
    await b.close(); print(RES)
asyncio.run(m())
