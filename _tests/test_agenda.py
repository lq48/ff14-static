from lib import *
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,"index.html?mock=member");await p.wait_for_timeout(500)
    t=await p.inner_text("#agendaBody");nx=" ".join((await p.inner_text("#agendaBody .ag-next")).split());print("  ---\n"+t[:900]+"\n  ---")
    ok("下一場" in nx and "絕伊甸 練習" in nx and "明天" in nx and t.count("絕伊甸 練習")==1,"下一場（依時間最早、和我有關）在同一個列表裡用醒目卡片顯示，不重複")
    ok("你勉強可以" in nx and "2 人參加" in nx and "M6S 開荒" in t and t.index("絕伊甸 練習")<t.index("M6S 開荒"),"揪團比固定團早就排前面（不再固定團優先），卡片保留報名狀態")
    ok(await p.evaluate("document.querySelector('#agendaBody .ag-next')===document.querySelector('#agendaBody .ag-day:has(.ag.mine), #agendaBody .ag-next')"),"下一場是列表中第一個和我有關的活動")
    order=await p.evaluate("['agenda','todoH','teams'].map(id=>document.getElementById(id).getBoundingClientRect().top)");ok(order==sorted(order) and await p.evaluate("document.getElementById('agenda').previousElementSibling.classList.contains('hero')"),"順序：問候 → 接下來的冒險 → 待辦 → 固定團")
    gl=await p.inner_text("#greetLine");ok("明天" in gl and "絕伊甸 練習" not in gl and "請假" not in gl and "21:00" not in gl,"問候語是簡短摘要，不重複日期時間與名稱："+gl)
    ok("週三零式團" in t and "M6S 複習" in t and "20:30–23:00" in t,"固定團既定活動顯示團名（來自調查連結的固定團）與時間")
    ok("高難本" in t and "絕伊甸 練習" in t,"顯示已定案揪團（性質標籤與名稱並排）")
    ok("絕伊甸挑戰團" in t and "P5 練習" in t and "21:00–23:00" in t,"不是我的固定團也看得到（全飛地）")
    marks=await p.evaluate("Object.fromEntries([...document.querySelectorAll('#agendaBody .ag')].map(a=>[a.querySelector('.ag-n').firstChild.textContent,(a.querySelector('.ag-me')||{}).textContent||'']))");print(" ",marks)
    ok(marks.get("M6S 複習＋M7S 看機制")=="✓ 你的團" and marks.get("P5 練習")=="","自己的團有記號，別團沒有")
    ok(marks.get("M6S 開荒")=="✓ 你的團","下一場之後的我的團也有記號")
    ok(await p.evaluate("[...document.querySelectorAll('#agendaBody .ag.mine')].length")==2,"和我有關的活動加外框")
    lst=await p.inner_text("#agendaBody .agenda");pl=await p.inner_text("#agendaBody .ag-plan")
    ok("週末挖寶團" not in lst and "幻 青龍初見團" not in lst,"還在調查的揪團不放進已定案的列表")
    ok("籌備中的冒險" in pl and "週末挖寶團" in pl and "幻 青龍初見團" in pl and "絕伊甸 練習" not in pl,"籌備中的冒險列出還在調查的揪團（已定案的不重複）")
    import re
    ok("候選日期：" in pl and "時間調查中" in pl and "等待定案" in pl and not re.search(r"\d{1,2}:\d{2}(?! 截止)",pl),"只寫候選日期與調查狀態（截止時間除外不寫時間），不把候選時間寫成正式時間")
    ok("你已填寫" in pl or "你還沒填寫" in pl,"顯示我的回覆狀態")
    hrefs=await p.evaluate("[...document.querySelectorAll('.ag-plan a')].map(a=>a.getAttribute('href'))");ok(hrefs and all(h.startswith("events.html?e=") for h in hrefs),"每項都能查看活動")
    # 名稱結尾和活動日期相同的後綴只在大廳省略（不改資料）；日期不同或星期不符就保留
    import datetime;FS0="https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"
    e1=await p.evaluate("async u=>{const f=await import(u);const s=(await f.getDoc(f.doc(null,'events','e1'))).data();return s.slots.find(x=>x.id===s.fixed).d;}",FS0)
    dt=datetime.date.fromisoformat(e1);wk="一二三四五六日"[dt.weekday()];wrong="一二三四五六日"[(dt.weekday()+1)%7]
    for t,exp,why in [(f"絕伊甸 練習 {dt.month}/{dt.day}（{wk}）","絕伊甸 練習","相同日期後綴省略"),(f"絕伊甸 練習 {dt.month}/{dt.day}（{wrong}）",f"絕伊甸 練習 {dt.month}/{dt.day}（{wrong}）","星期不符就保留"),(f"{dt.month}/{dt.day}",f"{dt.month}/{dt.day}","只有日期時保留原名")]:
      await p.evaluate("async a=>{const f=await import(a[0]);await f.updateDoc(f.doc(null,'events','e1'),{title:a[1]});}",[FS0,t]);await p.wait_for_timeout(250)
      shown=await p.evaluate("[...document.querySelectorAll('#agendaBody .ag-title')].map(x=>x.textContent)")
      ok(exp in shown,f"名稱：{why}（{t} → {shown[0] if shown else ''}）")
    await p.evaluate("async a=>{const f=await import(a);await f.updateDoc(f.doc(null,'events','e1'),{title:'絕伊甸 練習'});}",FS0);await p.wait_for_timeout(200)
    nxh=await p.evaluate("document.querySelector('.ag-nextcard').getBoundingClientRect().height");ok(nxh<150,f"下一場卡片不佔太高（{nxh:.0f}px）")
    ok("揪團" not in await p.inner_text("#agendaBody .agenda"),"揪團來源標籤省略，只留性質標籤")
    # 填完問卷：待辦消失，但仍在籌備中；定案後移到上面的列表
    FS="https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"
    await p.evaluate("async u=>{const f=await import(u);await f.setDoc(f.doc(null,'events','e2','rsvp','u1'),{go:'y',slots:{"+'"'+"x"+'"'+":'y'}});}",FS)
    await p.wait_for_timeout(300)
    todo=await p.inner_text("#todoH >> xpath=..");pl=await p.inner_text("#agendaBody .ag-plan")
    ok("週末挖寶團" not in todo and "週末挖寶團" in pl and "你已填寫" in pl,"填完問卷後待辦移除，籌備中的冒險仍在並顯示「你已填寫」")
    await p.evaluate("async u=>{const f=await import(u);const s=(await f.getDoc(f.doc(null,'events','e2'))).data();await f.updateDoc(f.doc(null,'events','e2'),{status:'fixed',fixed:s.slots[0].id});}",FS)
    await p.wait_for_timeout(300)
    pl=await p.evaluate("(document.querySelector('#agendaBody .ag-plan')||{}).textContent||''");lst=await p.inner_text("#agendaBody .agenda")
    ok("週末挖寶團" not in pl and "週末挖寶團" in lst,"定案後從籌備中移到已定案的列表，不重複")
    ok("請假" not in t and "諾爾" not in t and not await p.evaluate("!!document.querySelector('#awayMini,#events,.quick')"),"大廳不再有請假逐日資訊、揪團列表、功能快捷卡片")
    hrefs=await p.evaluate("[...document.querySelectorAll('#agendaBody .ag')].map(a=>a.getAttribute('href'))");ok(hrefs and all(h.startswith(("schedule.html?s=","events.html?e=")) for h in hrefs),"每一項都連到原本的完整頁面")
    ok("12:00" not in t and "最多人有空" not in t,"不把調查空檔當成開團時間")
    CHK="""(()=>{const bad=[];document.querySelectorAll('#agenda .ag-date b,#agenda .nx-date b').forEach(b=>{const o=b.textContent;b.textContent='12/28';const p=b.parentElement,pr=p.getBoundingClientRect(),cs=getComputedStyle(p),rg=document.createRange();rg.selectNodeContents(b);const br=rg.getBoundingClientRect();if(br.right>pr.right-parseFloat(cs.paddingRight)-parseFloat(cs.borderRightWidth)+0.5)bad.push(o);b.textContent=o;});return bad})()"""
    ok(await p.evaluate(CHK)==[],"[1280] 最寬的日期（12/28）也不會碰到右邊分隔線")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await p.screenshot(path=OUT+"/B-1280.png",full_page=True);await ctx.close()
    # 一般團員
    ctx,p,errs,calls=await open_page(b,"index.html?mock=plain");await p.wait_for_timeout(500)
    t=await p.inner_text("#agendaBody");ok("M6S" in t,"一般團員也看得到所屬固定團的活動")
    await ctx.close()
    # 沒資料
    ctx,p,errs,calls=await open_page(b,"index.html?mock=empty",375,812);await p.wait_for_timeout(400)
    t=await p.inner_text("#agendaBody");ok("還沒有排定的冒險" in t,"沒有資料時顯示空狀態")
    ok(not await p.evaluate("!!document.querySelector('.ag-plan')"),"沒有籌備中的揪團時整個子區域隱藏")
    h=await p.evaluate("document.querySelector('.todo-none')?document.querySelector('.todo-none').getBoundingClientRect().height:0");ok(0<h<110,f"沒有待辦時縮成一行（{h:.0f}px）")
    ok(await p.evaluate("document.documentElement.scrollWidth-innerWidth")<=0,"手機無溢位");await ctx.close()
    ctx,p,errs,calls=await open_page(b,"index.html?mock=member",375,812);await p.wait_for_timeout(400)
    el=await p.query_selector("#agenda");await el.scroll_into_view_if_needed();await p.screenshot(path=OUT+"/B-375.png");
    ok(await p.evaluate(CHK)==[],"[375] 最寬的日期也不會碰到分隔線")
    ok(await p.evaluate("document.documentElement.scrollWidth-innerWidth")<=0,"手機（有資料）無溢位");await ctx.close()
    await b.close();print(RES)
asyncio.run(m())
