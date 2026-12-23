"""三層復盤。使用虛構場次，檢查跨身分的實際讀寫路徑。"""
from lib import *

root = 'statics/s1/reviews/demo'
main = root+'/team/main'
private = root+'/private/main'
mine = root+'/personal/u5'
pub = dict(date="2026-12-20",title="練習",notes="記得分攤",next="核對火球",shared=False,createdAt=1,updatedAt=1,by="u2",sum=[])
pull = dict(r=0,f=1,e=1,k=0,ph=1,mp=1,s=110000,d=40000,pp=[0],
            ds=[dict(p=0,a=0,i=8,t=21000,ph=1),dict(p=1,a=0,i=9,t=21900,ph=1)],
            oc=[dict(a=0,id=9900,n=1,t=17000,ph=1,k=5,w="0",mt="0.0",sh=90,m=0.9)])
data = dict(v=3,pl=[dict(n="甲",j="WHM"),dict(n="乙",j="SCH")],enc={"1":"測試副本"},ab=["火球"],st=["測試團減"],sid=[100],
            reps=[dict(c="DEMO000000000001",s=100000,t="不分享的標題")],pulls=[pull,dict(pull,f=2,s=170000,ds=[])])
base = {root:pub,private:dict(ana=data,anaAt=8,codes=["DEMO000000000001"],video=dict(v="DemoVideo01",t0=100000),
        marks=[dict(no=1,t=10,id="m",txt="團長私人筆記")],verdicts={"DEMO000000000001_1":{"state":"done","reason":"跑位"}})}
async def page(b,role,db,link="",width=1340,setup=""):
    ctx=await b.new_context(viewport={"width":width,"height":880},is_mobile=width<500,has_touch=width<500)
    init=""";window.__MOCK.db['statics/s1'].modules.review='all';Object.assign(__MOCK.db,%s);"""%json.dumps(db)
    if role=="owner": init+="localStorage.setItem('fflogsTok',JSON.stringify({v:'fake',exp:Date.now()+3600000}));"
    await ctx.add_init_script(FIX+init+setup)
    await ctx.route("**/*",route)
    calls=[]
    async def api(r):
        calls.append(json.loads(r.request.post_data)["query"])
        rep={"masterData":{"abilities":[dict(gameID=1,name="測試招式")]},"h0":{"data":[dict(type="damage",timestamp=31000,amount=1234,targetID=8,abilityGameID=1,targetResources=dict(hitPoints=123)),dict(type="damage",timestamp=31100,amount=999,targetID=9)]},"r0":{"data":[dict(type="heal",timestamp=29000,targetID=8,amount=56)]}}
        if 'friendlyPlayers' in calls[-1]:
            # 同名換職、同名同職不同場，以及無法區別的同名同職。
            rep["masterData"]["actors"]=[
              dict(id=i,name=n,type="Player",subType=j) for i,n,j in
              [(2,"甲","Unknown"),(3,"甲","Scholar"),(4,"甲","WhiteMage"),(8,"甲","WhiteMage"),
               (9,"乙","Scholar"),(10,"乙","Scholar")]]
            rep["fights"]=[dict(id=1,friendlyPlayers=[2,3,8,9,10]),dict(id=2,friendlyPlayers=[4])]
            rep["h0"]["data"] += [dict(type="damage",timestamp=31000,amount=9876,targetID=i) for i in [3,4]]
            rep["hits"],rep["heals"]=rep["h0"],rep["r0"]
        await r.fulfill(json={"data":{"reportData":{"report":rep}}})
    await ctx.route("https://www.fflogs.com/api/v2/user",api)
    async def yt(r):
        await r.fulfill(content_type="text/javascript",body="""window.YT={Player:function(id,opt){
          Object.assign(this,{getDuration:()=>600,getCurrentTime:()=>window.sec||0,seekTo:t=>window.sec=t,playVideo:()=>{},destroy:()=>window.closedPlayer=true});
          setTimeout(()=>opt.events.onReady(),10)}};window.onYouTubeIframeAPIReady()""")
    await ctx.route("https://www.youtube.com/iframe_api",yt)
    p=await ctx.new_page()
    p.set_default_timeout(8000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    await p.goto("http://localhost:8765/review.html?team=s1&r=demo&mock="+role+link)
    await p.wait_for_timeout(550)
    return ctx,p,calls,errors
async def read(p):
    return await p.evaluate("root=>Object.fromEntries(Object.entries(__MOCK.db).filter(([k])=>k.startsWith(root)))",root)
async def main_test():
  async with async_playwright() as pw:
    b=await browser(pw)
    c,p,calls,errs=await page(b,'owner',base)
    await p.click('[data-a="full"]')
    ok(not (await read(p))[root]['shared'] and not calls,"完整復盤發布前先確認，不提前讀取死亡明細")
    await p.click('[data-a="full"]')
    await p.wait_for_selector('[data-a="full"]:text("更新團隊復盤")')
    db=await read(p)
    ok(db[root]["shared"] and db[root]["replay"]["parts"]==1 and set(db[main])=={"rev","ana","video","index"},"結論、分析、死亡明細分開，記錄目前發布版本")
    team=json.dumps({k:v for k,v in db.items() if k!=private},ensure_ascii=False)
    ok(all(x not in team for x in ["團長私人筆記","跑位","不分享的標題","verdicts","marks","codes","fake"]),"團長私密資料未複製到分享文件")
    ok(len(calls)==1 and 'startTime:21000,endTime:31901' in calls[0] and len(db[main]["index"])==2,"同場相鄰死亡合併一次讀取，分開保留兩個人的資料")
    await p.locator(".rv-publish").screenshot(path=os.path.join(OUT,"review_publish.png"))
    await p.click('[data-a="edit"]');await p.fill('#fNext','明天練習');await p.click('[data-a="save"]')
    await p.wait_for_timeout(250)
    ok((await read(p))[root]["replay"]==db[root]["replay"],"編輯結論保留原有發布版本")
    await p.click('[data-a="share"]');await p.wait_for_timeout(250)
    limited=await read(p)
    ok(limited[root]["shared"] and "replay" not in limited[root] and main not in limited and root+"/team/h0" not in limited and private in limited,"改為僅結論，撤下分析與死亡明細，保留工作稿")
    await p.click('[data-a="unshare"]');await p.wait_for_timeout(200)
    ok(not (await read(p))[root]["shared"] and not errs,"收回為私人")
    await c.close()
    c,p,calls,errs=await page(b,'plain',db)
    ok("團滅分析" in await p.inner_text('main') and await p.locator('[data-a="edit"],[data-a="full"],[data-a="del"]').count()==0,"一般團員查看完整總覽，無管理按鈕")
    await p.click('[data-a="play"]')
    await p.wait_for_selector('.rp-hit')
    ok(await p.locator('#rpSource,#rpSync,#rpReason,#rpState,[data-a="ffin"]').count()==0,"沒有換影片、校時、判定與 OAuth 操作")
    history=await p.inner_text('#rpHistory')
    ok("1234" in history and "+56" in history and "999" not in history and not calls,"未連結 FFLogs 的團員只見指定隊員的死亡明細")
    await p.locator('#rpEvs button',has_text='火球 · 第 1 次').click()
    await p.click('[data-rp="compare"]')
    await p.click('[data-rp="pick"][data-no="2"]')
    ok(await p.evaluate("window.sec")==82 and "測試團減" in await p.inner_text('#rpEvidence'),"團員可以跨場比較並按已校準時間看影片")
    await p.click('[data-rp="favorite"]');await p.wait_for_selector('[data-rp="favorite"][aria-pressed="true"]')
    await p.fill("#rpNote","只給我看");await p.press("#rpNote","Enter")
    await p.wait_for_selector('#rpMarks [data-rp="mark"]')
    saved=await read(p)
    ok(set(saved[mine])=={"favorites","marks"} and saved[mine]["marks"][0]["no"]==2 and saved[mine]["favorites"]==["DEMO000000000001_2"],"收藏與筆記綁定同一份報告的實際場次")
    ok(all(x["path"]==mine for x in await p.evaluate("__writes")) and private not in await p.evaluate("__reads") and db[private]==saved[private],"所有寫入只到本人，完全沒有讀取團長工作稿")
    await p.select_option('[data-filter="state"]','saved')
    ok(await p.locator('#rpList li[data-no]').count()==1 and not errs,"只看我的收藏")
    await p.evaluate("""async k=>{const m=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
      await m.setDoc(m.doc({},k),{shared:true,title:"僅有結論",notes:"已撤回播放"})}""",root)
    await p.wait_for_selector("#rpRoot",state="detached")
    ok(await p.evaluate("window.closedPlayer") and '已撤回播放' in await p.inner_text("main"),"團長撤回完整復盤時，已開啟的播放器立即關閉")
    await c.close()
    c,p,calls,errs=await page(b,"member",saved,"&play=2",390)
    await p.wait_for_selector("#rpRoot")
    ok("只給我看" not in await p.inner_text("main") and mine not in await p.evaluate("__reads") and await p.get_attribute('[data-rp="favorite"]','aria-pressed')=='false',"另一位隊員不會讀到筆記與收藏")
    ok(await p.evaluate("document.documentElement.scrollWidth<=innerWidth+1") and not errs,"手機沒有橫向溢出或程式錯誤")
    await c.close()
    swapped={**saved,main:{**saved[main],"ana":{**data,"pulls":data["pulls"][::-1]}}}
    c,p,calls,errs=await page(b,"plain",swapped,"&play=1")
    await p.wait_for_selector('#rpMarks [data-rp="mark"]')
    ok("只給我看" in await p.inner_text('#rpMarks') and await p.get_attribute('[data-rp="favorite"]','aria-pressed')=='true',"場次重排後仍能找回本人的收藏和筆記")
    await p.click('[data-rp="mdel"]');await p.click('[data-rp="favorite"]')
    await p.wait_for_timeout(200)
    ok((await read(p))[mine]==dict(marks=[],favorites=[]) and not errs,"可刪除個人筆記和取消收藏")
    await c.close()
    c,p,calls,errs=await page(b,"plain",saved,"&play=1",setup="__MOCK.db['statics/s1'].modules.review='selected';")
    ok(not any('reviews/' in x for x in await p.evaluate('__reads')) and not await p.locator('#rpRoot').count(),"未獲指定權限的成員不能直連")
    await c.close()
    c,p,calls,errs=await page(b,"owner",base,setup="__MOCK.failWrites='permission-denied';")
    await p.click('[data-a="full"]');await p.click('[data-a="full"]')
    await p.wait_for_selector('#rvPublishing:text("尚未變更")')
    failed=await read(p)
    ok(failed==base and not errs,"規則未發布時保留原狀，不出現假的發布成功")
    await c.close()
    only={**saved,main:{**saved[main],"video":None}}
    c,p,calls,errs=await page(b,"plain",only,"&play=1",setup="__MOCK.db['statics/s1'].modules.review='selected';__MOCK.db['statics/s1/members/u5'].perms={review:'view'};")
    await p.wait_for_selector('.rp-hit')
    ok(await p.locator('#rpBody').is_hidden() and not calls,"指定團員可以查看無影片的逐場明細")
    await p.evaluate("""async()=>{const m=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
      await m.updateDoc(m.doc({},'statics/s1/members/u5'),{status:"left"})}""")
    await p.wait_for_selector('#rpRoot',state='detached')
    ok('沒有開放' in await p.inner_text('main') and not errs,"離團後不再顯示已載入的復盤")
    await c.close()
    old=json.loads(json.dumps(base))
    for death in old[private]["ana"]["pulls"][0]["ds"]: del death["i"]
    c,p,calls,errs=await page(b,"owner",old,"&play=1")
    await p.wait_for_selector('.rp-hit')
    detail=await p.inner_text('#rpHistory')
    ok("1234" in detail and "9876" not in detail and "999" not in detail,"舊版逐場回看依當場名單和職業辨識，排除同名的其他角色")
    await p.click('[data-a="notes"]')
    await p.click('[data-a="full"]');await p.click('[data-a="full"]')
    await p.wait_for_selector('[data-a="full"]:text("更新團隊復盤")')
    shared=await read(p)
    traces=json.loads(shared[root+"/team/h0"]["rows"])
    ok(shared[root]["shared"] and len(traces)==2 and "1 筆死亡" in await p.inner_text("main"),"無法辨識一人時仍發布整晚，團長看到略過筆數")
    ok("9876" not in str(traces) and "999" not in str(traces) and shared[private]==old[private] and not errs,"不誤用其他人的明細，也不改動原始存檔")
    await c.close()
    c,p,calls,errs=await page(b,"plain",shared,"&play=1")
    await p.wait_for_selector('.rp-hit')
    ok("1234" in await p.inner_text('#rpHistory'),"團員仍能讀取已辨識的隊員明細")
    await p.click('[data-rp="death"][data-j="1"]')
    await p.locator("#rpHistory").filter(has_text="無法確認").wait_for()
    ok(not await p.locator('.rp-hit').count() and not calls and not errs,"無法辨識的隊員顯示原因，不混入他人資料")
    await c.close()
    await b.close()
  print(RES)
  sys.exit(1 if RES['fail'] else 0)
asyncio.run(main_test())
