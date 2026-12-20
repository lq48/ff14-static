from lib import *
import re,json
# 減傷軸：技能格右鍵（手機長按）小視窗：微調施放時間（提前／延後）、指定對象、移除
URL="mit.html?mock=owner&team=s1&duty=d1"
W="""async(a)=>{const fs=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');const db=fs.getFirestore();await fs.setDoc(fs.doc(db,...a.path),a.data,a.merge?{merge:true}:{});}"""
SLOT=lambda s:f"JSON.parse(JSON.stringify(window.__MOCK.db['statics/s1/mit/d1/slots/{s}']||{{}}))"
cell=lambda s,r,k:f'#gw td.cell[data-s="{s}"][data-r="{r}"][data-k="{k}"]'
async def setup(p):
    await p.evaluate(W,{"path":["mitSkills","lib"],"data":{"jobs":{"WHM":{"skills":[{"id":"h1","name":"節制","cd":120,"dur":20,"minLv":1},{"id":"h2","name":"神祝禱","cd":30,"dur":15,"minLv":1,"tgt":"ally"}]}}},"merge":True})
    await p.evaluate(W,{"path":["statics","s1","mit","d1"],"data":{"comp":{"H1":"SCH","H2":"WHM"}},"merge":True});await p.wait_for_timeout(800)
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,URL,1440,900,init="localStorage.setItem('mitView','grid');");await p.wait_for_timeout(900)
    await setup(p)
    await p.click(cell("H1","r1","k1"),button="right");await p.wait_for_timeout(200)
    ok(await p.locator("#skpop").is_visible(),"右鍵已放的技能格，跳出小視窗")
    ok("野戰治療陣" in await p.inner_text("#skpop") and "H1" in await p.inner_text("#skpop .cmn"),"視窗標出技能、位置與機制")
    await p.click('#skpop [data-c="eo"]:has-text("早 1 秒")');await p.wait_for_timeout(300)
    o=(await p.evaluate(SLOT("H1"))).get("o",{});ok(o.get("r1",{}).get("k1")==1,"早 1 秒：存成提前 1 秒")
    ok(await p.inner_text(cell("H1","r1","k1")+" .eb")=="-1","格子角落標 -1")
    await p.fill("#cmEo","-3");await p.press("#cmEo","Enter");await p.wait_for_timeout(300)
    o=(await p.evaluate(SLOT("H1"))).get("o",{});ok(o.get("r1",{}).get("k1")==-3,"輸入負數＝延後 3 秒")
    ok(await p.inner_text(cell("H1","r1","k1")+" .eb.lt")=="+3","延後的格子標 +3（不同底色）")
    ok("延後 3 秒" in await p.inner_text("#skpop .cmst"),"視窗顯示實際施放時間與延後秒數")
    ok("放太晚" in (await p.get_attribute(cell("H1","r1","k1"),"title") or ""),"延後到判定之後會警告「放太晚」")
    await p.fill("#cmEo","-99");await p.press("#cmEo","Enter");await p.wait_for_timeout(300)
    o=(await p.evaluate(SLOT("H1"))).get("o",{});ok(o.get("r1",{}).get("k1")==-30,"延後最多 30 秒")
    await p.click('#skpop [data-c="eo"]:has-text("準時")');await p.wait_for_timeout(300)
    o=(await p.evaluate(SLOT("H1"))).get("o",{});ok("k1" not in o.get("r1",{}),"準時：清除微調")
    await p.keyboard.press("Escape");await p.wait_for_timeout(150)
    ok(await p.locator("#skpop").count()==0,"Esc 關閉")
    # 空格子右鍵：先放上去再開視窗
    await p.click(cell("H1","r2","k1"),button="right");await p.wait_for_timeout(300)
    ok("k1" in (await p.evaluate(SLOT("H1")))["a"].get("r2",[]) and await p.locator("#skpop").is_visible(),"空格子右鍵：放上技能並開視窗")
    await p.click('#skpop [data-c="del"]');await p.wait_for_timeout(300)
    ok("k1" not in (await p.evaluate(SLOT("H1")))["a"].get("r2",[]) and await p.locator("#skpop").count()==0,"移除這個技能")
    # 對隊友的技能：選施放對象
    await p.click(cell("H2","r2","h2"),button="right");await p.wait_for_timeout(300)
    ok(await p.locator('#skpop .cmg [data-c="tg"]').count()==8,"對隊友技能列出 8 個位置")
    await p.click('#skpop .cmg [data-v="MT"]');await p.wait_for_timeout(300)
    ok((await p.evaluate(SLOT("H2"))).get("tg",{}).get("r2",{}).get("h2")=="MT","點 MT 就指定對象")
    ok(await p.inner_text(cell("H2","r2","h2")+" .tb")=="MT","格子顯示對象 MT")
    await p.screenshot(path=OUT+"/C-cm-1440.png")
    await p.click('#skpop .cmg [data-v="MT"]');await p.wait_for_timeout(300)
    ok(not (await p.evaluate(SLOT("H2"))).get("tg",{}).get("r2",{}).get("h2"),"再點一次取消指定")
    await p.mouse.click(5,450);await p.wait_for_timeout(150)
    ok(await p.locator("#skpop").count()==0,"點視窗外面關閉")
    b2=await p.evaluate("document.querySelector('#skpop')");box=await p.evaluate("(()=>{const r=document.querySelector('"+cell("H2","r2","h2").replace("'","\\'")+"').getBoundingClientRect();return [r.x,r.y]})()")
    await p.mouse.click(box[0]+5,box[1]+5,button="right");await p.wait_for_timeout(200)
    bb=await p.evaluate("(()=>{const r=document.querySelector('#skpop').getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,innerWidth,innerHeight]})()")
    ok(bb[0]>=0 and bb[1]>=0 and bb[2]<=bb[4] and bb[3]<=bb[5],"視窗不會超出畫面")
    st=await p.evaluate("(()=>{const c=getComputedStyle(document.querySelector('#gw td.cm'));return [c.position,c.borderRadius,c.width]})()")
    ok(st[0]=="sticky" and st[1] in ("0px",""),"機制欄維持原樣（不受小視窗樣式影響）："+str(st))
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    # 手機：清單長按
    ctx,p,errs,calls=await open_page(b,URL,390,850,init="localStorage.setItem('mitView','list');");await p.wait_for_timeout(900)
    await p.click('[data-a="filt"][data-s="all"]');await p.wait_for_timeout(300)
    li=p.locator('.lsk li[data-s="H1"][data-k="k1"]').first;r=await li.bounding_box()
    cdp=await ctx.new_cdp_session(p);pt=[{"x":r["x"]+20,"y":r["y"]+10}]
    await cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":pt});await p.wait_for_timeout(800)
    await cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]});await p.wait_for_timeout(300)
    ok(await p.locator("#skpop.sheet").is_visible(),"[390] 長按清單上的技能，從下方跳出")
    ok(await p.evaluate("document.documentElement.scrollWidth-innerWidth")<=0,"[390] 無水平溢位")
    await p.screenshot(path=OUT+"/C-cm-390.png")
    ok(errs==[],"[390] 沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    # 不能編輯的格子（沒有 data-a="cell"）：右鍵不開
    ctx,p,errs,calls=await open_page(b,URL,1440,900,init="localStorage.setItem('mitView','grid');");await p.wait_for_timeout(900)
    await p.evaluate("document.querySelector('"+cell("H1","r1","k1")+"').removeAttribute('data-a')")
    await p.click(cell("H1","r1","k1"),button="right");await p.wait_for_timeout(200)
    ok(await p.locator("#skpop").count()==0,"不能編輯的格子右鍵不開視窗")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    await b.close();print(RES)
asyncio.run(m())
