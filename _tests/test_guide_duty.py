from lib import *
# 攻略法：總團長在攻略頁新增「只有攻略」的副本；減傷軸看不到它、攻略頁不顯示減傷軸按鈕
W="""async(a)=>{const fs=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');const db=fs.getFirestore();await fs.setDoc(fs.doc(db,...a.path),a.data,{merge:true});}"""
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,"guide.html?mock=owner&team=s1&duty=d1",1440,900);await p.wait_for_timeout(900)
    ok(await p.locator('a.btn',has_text="減傷軸").count()==1,"一般副本：有減傷軸按鈕")
    await p.click('[data-a="dnew"]');await p.wait_for_timeout(200)
    ok("只建立攻略頁" in await p.inner_text("#modal"),"新增副本視窗")
    await p.fill("#dnn","絕亞歷山大討伐戰");await p.fill("#dni","d1");await p.click('[data-a="dnewgo"]');await p.wait_for_timeout(300)
    ok("代號已經有人用了" in await p.inner_text("#toast"),"代號重複：擋下")
    await p.fill("#dni","te a");await p.click('[data-a="dnewgo"]');await p.wait_for_timeout(300)
    ok("代號只能用英數字" in await p.inner_text("#toast"),"代號格式不對：擋下")
    n0=len(await p.evaluate("window.__writes"))
    await p.fill("#dni","tea");await p.click('[data-a="dnewgo"]');await p.wait_for_timeout(900)
    ws=[w for w in (await p.evaluate("window.__writes"))[n0:] if w["path"]=="mitDuties/tea"]
    ok(ws and ws[-1]["data"].get("guideOnly") is True and ws[-1]["data"].get("name")=="絕亞歷山大討伐戰" and ws[-1]["data"].get("stages")==[],"寫入 mitDuties/tea（guideOnly）")
    ok("duty=tea" in p.url and await p.locator("#dutySel").input_value()=="tea","新增後切到新副本")
    ok(await p.locator('a.btn',has_text="減傷軸").count()==0 and await p.locator('[data-a="newg"]').count()>=1,"只有攻略的副本：沒有減傷軸按鈕，可以新增文章")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    # 減傷軸：不列出只有攻略的副本，代號也不能重複
    ctx,p,errs,calls=await open_page(b,"mit.html?mock=owner&team=s1&duty=d1",1440,900);await p.wait_for_timeout(900)
    await p.evaluate(W,{"path":["mitDuties","tea"],"data":{"name":"絕亞歷山大討伐戰","guideOnly":True,"slots":["MT"],"stages":[]}});await p.wait_for_timeout(600)
    opts=await p.locator("#dutySel option").all_inner_texts()
    ok("絕亞歷山大討伐戰" not in opts and len(opts)>=1,"減傷軸的副本清單不含只有攻略的副本 "+str(opts))
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    # 沒指定副本：選這團有攻略的副本，不是清單第一個；之後記住上次看的
    SEED="""Object.defineProperty(window,'__MOCK',{configurable:true,get(){return this.__m},set(v){v.db['mitDuties/aa']={name:'AAA 先排前面',guideOnly:true,slots:['MT'],stages:[]};v.db['statics/s1/guides/g9']={did:'d1',title:'有攻略',blocks:[],stage:'',order:0,by:'u2',updatedAt:Date.now(),createdAt:1};this.__m=v;}});"""
    ctx,p,errs,calls=await open_page(b,"guide.html?mock=owner&team=s1",1440,900,init=SEED);await p.wait_for_timeout(1200)
    ok(await p.locator("#dutySel").input_value()=="d1","沒指定副本：選這團有攻略的副本（不是清單第一個）")
    await p.select_option("#dutySel","aa");await p.wait_for_timeout(400)
    await p.goto("http://localhost:8765/guide.html?mock=owner&team=s1");await p.wait_for_timeout(1200)
    ok(await p.locator("#dutySel").input_value()=="aa","記住上次在這團看的副本")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    # 一般成員沒有新增副本按鈕
    ctx,p,errs,calls=await open_page(b,"guide.html?mock=plain&team=s1&duty=d1",1440,900);await p.wait_for_timeout(700)
    await p.evaluate(W,{"path":["statics","s1"],"data":{"modules":{"guide":"all"}}});await p.wait_for_timeout(600)
    ok(await p.locator('[data-a="dnew"]').count()==0,"一般成員看不到新增副本")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close();await b.close();print(RES)
asyncio.run(m())
