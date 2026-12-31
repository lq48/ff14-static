from lib import *
# 減傷軸：CD 跨階段接續（副本設定填「距上一階段開始」）；沒填就和以前一樣各階段獨立
URL="mit.html?mock=owner&team=s1&duty=d1"
W="""async(a)=>{const fs=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');const db=fs.getFirestore();await fs.setDoc(fs.doc(db,...a.path),a.data,a.merge?{merge:true}:{});}"""
row=lambda i,t:{"id":i,"t":t,"mech":"機制 "+i,"hits":[]}
def stages(g2=None,g3=None):
    S=[{"id":"st1","name":"P1","rows":[row("r1","0:10"),row("r2","1:40")]},{"id":"st2","name":"P2","rows":[row("q1","0:10"),row("q2","1:00")]},{"id":"st3","name":"P3","rows":[row("z1","0:10"),row("z2","2:00")]}]
    if g2:S[1]["gap"]=g2
    if g3:S[2]["gap"]=g3
    return S
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,URL,1440,900,init="localStorage.setItem('mitView','grid');");await p.wait_for_timeout(900)
    async def duty(*g):
        await p.evaluate(W,{"path":["mitDuties","d1"],"data":{"stages":stages(*g)},"merge":True});await p.wait_for_timeout(500)
    async def slot(s,a,o={}):
        await p.evaluate(W,{"path":["statics","s1","mit","d1","slots",s],"data":{"a":a,"o":o,"tg":{}}});await p.wait_for_timeout(400)
    async def tab(i):
        await p.click(f'[data-a="stage"][data-i="{i}"]');await p.wait_for_timeout(250)
    cell=lambda s,r,k:p.locator(f'#gw td.cell[data-r="{r}"][data-s="{s}"][data-k="{k}"]')
    T=lambda s,r,k:cell(s,r,k).get_attribute("title")
    C=lambda s,r,k:cell(s,r,k).get_attribute("class")
    await p.evaluate(W,{"path":["mitSkills","lib"],"data":{"jobs":{"WHM":{"skills":[{"id":"h1","name":"節制","cd":120,"dur":20,"minLv":1},{"id":"h2","name":"神祝禱","tiers":[{"lv":1,"cd":60,"dur":8,"ch":2}]}]},
      "AST":{"skills":[{"id":"a1","name":"星極抽卡","cd":55,"dur":0,"minLv":1},{"id":"a2","name":"靈極抽卡","cd":55,"dur":0,"minLv":1}]}}},"merge":True})
    await p.evaluate(W,{"path":["statics","s1","mit","d1"],"data":{"comp":{"H1":"AST"},"rows":{"r2":{"pot":"1"},"q2":{"pot":"1"}}},"merge":True})
    await slot("MT",{"r2":["p2"]});await slot("H2",{"r2":["h2"]});await slot("H1",{"r2":["a1"]})
    await duty();await tab(1)
    ok("CD" not in await T("MT","q1","p2") and " cd" not in await C("MT","q1","p2"),"沒填間隔：和以前一樣不接續")
    ok("不接續" in await p.inner_text(".foot"),"沒填時頁尾說明 CD 不接續")
    # P1 1:40 放無敵（420 秒），P2 在 P1 開始後 2:00 → P2 0:00 時已過 20 秒；0:10 還剩 390 秒
    await duty(120,120);await tab(1)
    t=await T("MT","q1","p2");ok("P1 用過" in t and "390 秒" in t and "6:40 好" in t and " cd" in await C("MT","q1","p2"),"填 2:00：P2 顯示無敵還在轉 "+t)
    ok(await cell("MT","q1","p2").locator(".cdl").inner_text()=="6:30" and await cell("MT","q2","p2").locator(".cdl").count()==0,"第一列直接寫剩多久")
    await tab(2);t=await T("MT","z1","p2");ok("P1 用過" in t and "270 秒" in t,"隔兩個階段也接得到（P1 → P3）"+t)
    await slot("MT",{"r2":["p2"],"z1":["p2"]})
    t=await T("MT","z1","p2");ok("bad" in await C("MT","z1","p2") and "P1 用過" in t and "還差 270 秒" in t,"P3 太早再放：橘底警告")
    ok(await p.locator('[data-a="stage"][data-i="2"] .sbad').inner_text()=="1","階段分頁標出衝突數量")
    await p.screenshot(path=OUT+"/G-gap-1440.png")
    # 改 P1 → P3 跟著變
    await slot("MT",{"r2":[],"z1":["p2"]});ok("bad" not in await C("MT","z1","p2") and await p.locator('[data-a="stage"][data-i="2"] .sbad').count()==0,"P1 拿掉後，P3 的警告跟著消失")
    # 中間斷開
    await slot("MT",{"r2":["p2"],"z1":["p2"]});await duty(120,None);ok("bad" not in await C("MT","z1","p2"),"P3 沒填：從那裡斷開不接續")
    # 可存 2 次：用掉一次還有一格
    await duty(120,120);await tab(1)
    ok(" cd" not in await C("H2","q1","h2"),"可存 2 次：上一階段用 1 次，還有一格，不畫斜線")
    await slot("H2",{"r1":["h2"],"r2":["h2"],"q1":["h2"]});ok("bad" not in await C("H2","q1","h2"),"可存 2 次：P1 0:10、1:40 各一次，P2 0:10 可以放")
    await slot("H2",{"r1":[],"r2":["h2"],"q1":["h2"],"q2":["h2"]},{"q2":{"h2":45}});ok("bad" in await C("H2","q2","h2"),"可存 2 次：格數跨階段累計，第三次太早會警告")
    # 占星共用 CD、爆發藥
    await slot("H1",{"r2":["a1"],"q1":["a2"]});t=await T("H1","q1","a2");ok("和星極抽卡共用 CD" in t and "P1 用過" in t and "還差 25 秒" in t,"抽卡共用 CD 也接續 "+t)
    t=await p.locator('#gw td.cell[data-a="pcell"][data-r="q2"]').get_attribute("title");ok("P1 用過" in t and "還差 100 秒" in t,"爆發藥 CD 接續 "+t)
    # 間隔比 P1 的機制短：當作轉場當下才放
    await duty(60,None);t=await T("MT","q1","p2");ok("410 秒" in t,"間隔比機制早：用最保守的算法 "+t)
    # 清單
    await duty(120,120);await tab(2);await p.click('[data-a="vmode"][data-v="list"]');await p.click('[data-a="filt"][data-s="all"]');await p.wait_for_timeout(300)
    ok("P1 用過，CD 還差 270 秒" in await p.inner_text("#gw"),"我的減傷也會提醒")
    # 副本設定
    await p.click('[data-a="tools"]');await p.click('.tmenu button:has-text("副本設定")');await p.wait_for_timeout(300)
    ok(await p.locator("[data-stg]").count()==2 and await p.input_value('[data-stg="1"]')=="2:00","副本設定：第 2 階段起可以填間隔")
    ok("上一階段最後的機制在 1:40" in await p.inner_text(".gaprow >> nth=0"),"附上一階段最後機制的時間")
    await p.locator('.gaprow').first.scroll_into_view_if_needed();await p.screenshot(path=OUT+"/G-set-1440.png")
    await p.fill('[data-stg="1"]',"abc");await p.click('[data-a="dutysave"]');await p.wait_for_timeout(200)
    ok("格式不對" in await p.inner_text("#toast") and await p.locator("[data-stg]").count()==2,"格式不對不會存")
    await p.fill('[data-stg="1"]',"4:10");await p.fill('[data-stg="2"]',"");await p.fill('[data-stn="2"]',"P3 改");await p.click('[data-a="stadd"]');await p.wait_for_timeout(200)
    ok(await p.input_value('[data-stg="1"]')=="4:10" and await p.input_value('[data-stn="2"]')=="P3 改","按新增階段，剛填的不會不見")
    await p.click('[data-a="dutysave"]');await p.wait_for_timeout(500)
    S=await p.evaluate("JSON.parse(JSON.stringify(window.__MOCK.db['mitDuties/d1'].stages))")
    ok(S[1].get("gap")==250 and "gap" not in S[2] and "gap" not in S[0] and len(S[1]["rows"])==2 and len(S)==4,"儲存成秒數，機制都還在，留空不寫入")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    ctx,p,errs,calls=await open_page(b,URL,390,850);await p.wait_for_timeout(900)
    await p.click('[data-a="tools"]');await p.click('.tmenu button:has-text("副本設定")');await p.wait_for_timeout(300)
    ok(await p.evaluate("document.documentElement.scrollWidth-innerWidth")<=0 and await p.evaluate("(()=>{const m=document.querySelector('.gaprow').getBoundingClientRect();return m.right<=innerWidth})()"),"[390] 副本設定不溢位")
    ok(errs==[],"[390] 沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    await b.close();print(RES)
asyncio.run(m())
