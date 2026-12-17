"""飛地成員核可：未核可的 Discord 使用者看到等待畫面並送出申請；總團長在 members.html 核可、拒絕、移除與一次核可現有成員。"""
from lib import *
import os
B="http://localhost:8765/"
W=lambda p:p.evaluate("window.__writes.map(w=>({op:w.op,path:w.path,data:w.data}))")
PUT="""async ([p,d])=>{const f=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
  await f.setDoc(f.doc(f.getFirestore(),...p.split('/')),d);}"""
async def main():
  async with async_playwright() as pw:
    b=await browser(pw)
    # ---- 未核可的新人 ----
    ctx,p,errs,_=await open_page(b,"index.html?mock=newbie",1280,800)
    await p.wait_for_selector("#enclavePending",timeout=8000)
    ok("等待總團長核可" in await p.inner_text("#enclavePending") and "新來的" in await p.inner_text("#enclavePending"),"未核可：顯示等待核可畫面")
    w=[x for x in await W(p) if x["path"].startswith("enclaveReq/")]
    ok(len(w)==1 and w[0]["path"]=="enclaveReq/u10" and set(w[0]["data"])=={"dc","dcName","avatar","at"} and w[0]["data"]["dc"]=="111122223333444455","自動送出申請（只有允許的欄位）："+str(w[:1]))
    ok("申請已送出" in await p.inner_text("#enclavePending"),"顯示申請已送出")
    ok(await p.evaluate("getComputedStyle(document.querySelector('#enclavePending')).position")=="fixed","等待畫面蓋住整頁")
    await p.click('#enclavePending [data-nav="logout"]');await p.wait_for_timeout(400)
    ok(await p.locator("#enclavePending").count()==0,"登出後等待畫面消失")
    await ctx.close()
    # ---- 已核可的成員 ----
    ctx,p,errs,_=await open_page(b,"events.html?mock=member",1280,800);await p.wait_for_timeout(1200)
    ok(await p.locator("#enclavePending").count()==0 and not [x for x in await W(p) if x["path"].startswith("enclaveReq/")],"已核可成員：沒有等待畫面、不送申請")
    ok(not await p.locator('a[href="members.html"]').count(),"一般成員選單沒有核可入口")
    await p.goto(B+"members.html?mock=member");await p.wait_for_timeout(800)
    ok("只有總團長" in await p.inner_text("#app"),"一般成員不能使用核可頁")
    await ctx.close()
    # ---- 總團長 ----
    ctx,p,errs,_=await open_page(b,"index.html?mock=owner",1280,800);await p.wait_for_timeout(800)
    await p.evaluate(PUT,["enclaveReq/dc_333344445555666677",{"dc":"333344445555666677","dcName":"申請者甲","avatar":"","at":5}])
    await p.wait_for_timeout(400)
    ok(await p.locator("#enclavePending").count()==0,"總團長不受核可限制")
    ok("1 人等待加入飛地" in await p.inner_text("body"),"大廳待辦提醒有人等待核可")
    await p.click("#sbUbtn");ok(await p.locator('#sbMenu a[href="members.html"]').is_visible(),"總團長選單有「飛地成員核可」")
    await p.goto(B+"members.html?mock=owner");await p.wait_for_timeout(300)
    await p.evaluate(PUT,["enclaveReq/dc_333344445555666677",{"dc":"333344445555666677","dcName":"申請者甲","avatar":"","at":5}])
    await p.evaluate(PUT,["enclaveReq/dc_444455556666777788",{"dc":"444455556666777788","dcName":"申請者乙","avatar":"","at":6}])
    await p.evaluate(PUT,["users/dc_222233334444555566",{"dc":"222233334444555566","nick":"老玩家","job":"WAR","createdAt":1}])
    await p.evaluate(PUT,["users/dc_999988887777666655",{"dc":"999988887777666655","nick":"代建的人","placeholder":True,"placeholderTid":"s1","createdAt":1}])
    await p.wait_for_timeout(500)
    t=await p.inner_text("#app")
    ok("申請者甲" in t and "申請者乙" in t and "等待核可" in t,"列出等待核可的人")
    ok("還有 1 位" in t,"一次核可只算自己登入建立過水晶的人（代建、測試帳號不算）："+t[:200].replace("\n"," "))
    await p.evaluate(PUT,["enclaveReq/dc_222233334444555566",{"dc":"222233334444555566","dcName":"老玩家","avatar":"","at":4}]);await p.wait_for_timeout(300)
    ok("老玩家" in await p.inner_text("#app"),"核可前，老玩家也送出了申請")
    n=len(await W(p))
    await p.click('[data-act="seed"]');await p.wait_for_timeout(500)
    w=(await W(p))[n:]
    ok("老玩家" not in (await p.inner_text("#app")).split("已核可成員")[0],"一次核可後，順便清掉他的申請")
    w=[x for x in w if x["op"]=="batch.set"]
    ok([x["path"] for x in w]==["enclaveMembers/dc_222233334444555566"] and w[0]["data"]["dc"]=="222233334444555566" and set(w[0]["data"])=={"dc","name","approvedAt","by"},"核可所有現有成員："+str(w))
    n=len(await W(p))
    await p.click('[data-act="ok"][data-id="dc_333344445555666677"]');await p.wait_for_timeout(500)
    w=(await W(p))[n:]
    ok({x["op"]+" "+x["path"] for x in w}=={"batch.set enclaveMembers/dc_333344445555666677","batch.delete enclaveReq/dc_333344445555666677"},"核可：加入名單並刪除申請："+str([x["op"]+" "+x["path"] for x in w]))
    n=len(await W(p))
    await p.click('[data-act="no"][data-id="dc_444455556666777788"]');await p.wait_for_timeout(200)
    ok(len(await W(p))==n and "再按一次拒絕" in await p.inner_text("#app"),"拒絕要按兩次")
    await p.click('[data-act="no"][data-id="dc_444455556666777788"]');await p.wait_for_timeout(500)
    ok([x["op"]+" "+x["path"] for x in (await W(p))[n:]]==["deleteDoc enclaveReq/dc_444455556666777788"],"拒絕：刪除申請")
    n=len(await W(p))
    await p.click('[data-act="rm"][data-id="dc_333344445555666677"]');await p.click('[data-act="rm"][data-id="dc_333344445555666677"]');await p.wait_for_timeout(500)
    ok([x["op"]+" "+x["path"] for x in (await W(p))[n:]]==["deleteDoc enclaveMembers/dc_333344445555666677"],"移除成員要按兩次")
    ok(not errs,"沒有 JS 錯誤 "+str(errs[:1]))
    await p.set_viewport_size({"width":390,"height":844});await p.wait_for_timeout(200)
    ok(await p.evaluate("document.documentElement.scrollWidth<=innerWidth"),"手機無水平溢位")
    await ctx.close()
    # ---- 規則 ----
    R=open(os.path.join(os.path.dirname(__file__),"..","firestore.rules"),encoding="utf-8").read()
    ok("match /enclaveMembers/{uid}" in R and "match /enclaveReq/{uid}" in R,"規則：新增核可名單與申請")
    seg=R[R.index("match /enclaveMembers/{uid}"):R.index("match /enclaveReq/{uid}")]
    ok("allow create, update: if isOwner()" in seg and "allow delete: if isOwner();" in seg,"規則：只有總團長能改名單")
    seg=R[R.index("match /enclaveReq/{uid}"):R.index("match /users/{uid}")]
    ok("isDiscordUser(uid)" in seg and "hasOnly(['dc', 'dcName', 'avatar', 'at'])" in seg,"規則：申請只能建立自己的，欄位固定")
    sig=R[R.index("function signedIn()"):R.index("function isDiscordUser")]
    ok("exists(/databases/$(database)/documents/enclaveMembers/$(request.auth.uid))" in sig and "isOwner()" in sig,"規則（第二階段）：signedIn 要求在核可名單裡")
    en=R[R.index("function enclaveMember()"):R.index("function enclaveMember()")+80]
    ok("return signedIn();" in en,"規則（第二階段）：enclaveMember 與 signedIn 相同")
    await b.close();print(RES)
asyncio.run(main())
