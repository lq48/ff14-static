from lib import *
import json,os,re
# 復盤紀錄：FFLogs 團滅分析（review-core.js 純計算）、總團長新增／分析／儲存、成員只能看、權限
# 測試資料 ucob-report-sample.json 是一份真的絕巴哈 report（PZbGBNQVJc6fmLt8）的前 24 場：
#   場次、masterData、死亡紀錄、階段標誌技能、最後的 Boss 血量、減傷 buff／debuff、隊員受到的傷害（2026-12 從 FFLogs 抓下來、只留用得到的欄位）
H=os.path.dirname(__file__)
SAMPLE=json.load(open(os.path.join(H,"data","ucob-report-sample.json"),encoding="utf-8"))
TOKEN="localStorage.setItem('fflogsTok',JSON.stringify({v:'test-token',exp:Date.now()+3600000}));"

def fflogs_handler(log):
    async def h(r):
        body=json.loads(r.request.post_data or "{}");q=body.get("query","");log.append(q)
        if r.request.headers.get("authorization")!="Bearer test-token":
            return await r.fulfill(status=401,body="")
        rep={}
        if "hits:events(" in q:
            t=SAMPLE["fights"][9]["startTime"]
            rep["masterData"]=SAMPLE["masterData"]
            rep["hits"]={"data":[
                {"type":"damage","timestamp":t+36652,"targetID":9,"abilityGameID":9900,"amount":15897,"absorbed":3100,"multiplier":0.9,"targetResources":{"hitPoints":12345}},
                {"type":"damage","timestamp":t+36652,"targetID":4,"amount":999999},
                {"type":"calculateddamage","timestamp":t+36652,"targetID":9,"amount":999999}]}
            rep["heals"]={"data":[{"type":"heal","timestamp":t+34652,"targetID":9,"amount":890,"abilityGameID":1234}]}
        if "fights(" in q:
            rep={k:SAMPLE[k] for k in ("code","title","startTime","fights","masterData")};rep["endTime"]=0;rep["zone"]={"name":"Ultimates (Legacy)"}
        for m in re.finditer(r"(d\d+):table\(dataType:Deaths,fightIDs:\[([\d,]+)\]",q):
            ids={int(x) for x in m.group(2).split(",")}
            rep[m.group(1)]={"data":{"entries":[e for e in SAMPLE["entries"] if e["fight"] in ids]}}
        for m in re.finditer(r"(h\d+):events\(fightIDs:\[(\d+)\]",q):
            rep[m.group(1)]={"data":SAMPLE["hp"].get(m.group(2),[])}
        if re.search(r"(^|[{\s])events\(",q):
            ev=SAMPLE["markers"]["events"] if "hostilityType:Enemies,startTime" in q and "dataType:All" in q else \
               SAMPLE["mit"]["buffs"] if "dataType:Buffs" in q else SAMPLE["mit"]["debuffs"] if "dataType:Debuffs" in q else \
               SAMPLE["mit"]["dmg"] if "dataType:DamageTaken" in q else []
            # 測換頁：資料多的分兩頁
            m=re.search(r"startTime:(\d+)",q);st=int(m.group(1)) if m else 0
            half=ev[len(ev)//2]["timestamp"] if len(ev)>10 else None
            if half is None:rep["events"]={"data":ev,"nextPageTimestamp":None}
            elif st<half:rep["events"]={"data":[e for e in ev if e["timestamp"]<half],"nextPageTimestamp":half}
            else:rep["events"]={"data":[e for e in ev if e["timestamp"]>=half],"nextPageTimestamp":None}
        await r.fulfill(status=200,content_type="application/json",body=json.dumps({"data":{"reportData":{"report":rep}}}))
    return h

# 假的 YouTube 播放器：記下跳到哪裡，時間由測試控制
YT="""window.__yt={t:0,seeks:[],made:0,rate:1,state:2};window.YT={Player:function(id,o){__yt.made++;__yt.vid=o.videoId;document.getElementById(id).dataset.fake=1;
 Object.assign(this,{seekTo:s=>{__yt.t=s;__yt.seeks.push(s);},getCurrentTime:()=>__yt.t,getDuration:()=>12000,playVideo:()=>{__yt.state=1;},pauseVideo:()=>{__yt.state=2;},getPlayerState:()=>__yt.state,setPlaybackRate:r=>{__yt.rate=r;},destroy:()=>{__yt.dead=1;}});
 setTimeout(()=>o.events.onReady({}),30);}};window.onYouTubeIframeAPIReady&&window.onYouTubeIframeAPIReady();"""
async def yt_route(r):await r.fulfill(status=200,content_type="text/javascript",body=YT)

async def open_rv(b,url,w=1280,h=900,extra="",log=None):
    ctx=await b.new_context(viewport={"width":w,"height":h},is_mobile=w<500,has_touch=w<500)
    await ctx.add_init_script(FIX+";"+extra);await ctx.route("**/*",route)
    await ctx.route("https://www.fflogs.com/api/v2/user",fflogs_handler(log if log is not None else []))
    await ctx.route("https://www.youtube.com/iframe_api",yt_route)
    p=await ctx.new_page();errs=[];p.on("pageerror",lambda e:errs.append(str(e)))
    await p.goto("http://localhost:8765/"+url);await p.wait_for_timeout(900)
    return ctx,p,errs

async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    # ---------- 純計算 ----------
    ctx,p,errs=await open_rv(b,"review.html?team=s1&mock=owner")
    r=await p.evaluate("""async(S)=>{const R=await import('./review-core.js?v=6');const MIT=await import('./review-mit.js?v=4');
      const d=R.normalize([{code:S.code,rep:S,entries:S.entries,markers:S.markers,hp:S.hp,mit:S.mit}]);
      const [g]=R.analyze(d);const ma=MIT.analyzeMit(g,d);
      const old=R.normalize([{code:S.code,rep:{...S,masterData:null},entries:S.entries.map(e=>({...e,events:[]})),markers:S.markers}]);const [go]=R.analyze(old);
      const p1=g.pulls[0];
      // 自己切階段：P2 之後才認 P3 的技能；P2 沒出現就不會跳到 P3
      const f={id:9,startTime:0,phaseTransitions:[{id:1,startTime:0}]};
      const st1=R.phaseStarts(f,{ids:[1,2,3],events:[{fight:9,timestamp:50,abilityGameID:2},{fight:9,timestamp:80,abilityGameID:1},{fight:9,timestamp:90,abilityGameID:2}]});
      const st2=R.phaseStarts(f,{ids:[1,2,3],events:[{fight:9,timestamp:50,abilityGameID:2}]});
      // 有分階段的副本直接用 FFLogs 的 phaseTransitions
      const st3=R.phaseStarts({id:1,startTime:0,phaseTransitions:[{id:1,startTime:0},{id:2,startTime:300}]},null);
      // 分批查死亡：剛好 200 筆的批次要拆開重查
      const calls=[];const big=Array.from({length:200},(_,i)=>({fight:1+(i%2),id:i,name:'a',type:'Monk',timestamp:i}));
      const q=async(qs)=>{calls.push(qs);if(qs.includes('fights('))return{reportData:{report:{code:'X',startTime:0,fights:[{id:1,encounterID:5,name:'B',startTime:0,endTime:10},{id:2,encounterID:5,name:'B',startTime:0,endTime:10},{id:3,encounterID:5,name:'B',startTime:0,endTime:0}]}}};
        const out={};[...qs.matchAll(/(d\\d+):table\\(dataType:Deaths,fightIDs:\\[([\\d,]+)\\]/g)].forEach(m=>{const ids=m[2].split(',').map(Number);out[m[1]]={data:{entries:ids.length>1?big:big.filter(e=>e.fight===ids[0]).slice(0,5)}}});return{reportData:{report:out}}};
      const col=await R.collect('X',q);
      const p24=g.pulls.find(p=>p.f===24),p14=g.pulls.find(p=>p.f===14);
      return {n:d.pulls.length,pl:d.pl.length,size:JSON.stringify(d).length,jobs:d.pl.map(x=>x.j),
        wipes:g.wipes,kills:g.kills,deaths:g.deaths,best:R.progressText(g.best),phases:g.phases,
        p24:R.progressText(p24),p14:R.progressText(p14),p24pp:p24.pp.length,oldBest:R.progressText(go.best),oldMit:MIT.analyzeMit(go,old),oldHas:go.hasDeathMit,
        hp4:R.progressText({ph:4,mp:1,hp:[{g:8159,n:'雙塔尼亞',v:40,t:1},{g:8161,n:'奈爾',v:55,t:1},{g:0,n:'巴哈姆特・始祖',v:70,t:1}]}),
        hp5:R.progressText({ph:5,mp:1,hp:[{g:0,n:'巴哈姆特・始祖',v:0,t:5},{g:0,n:'巴哈姆特・始祖',v:62,t:9}]}),
        mF:g.mechanics.find(m=>m.a==='火球'),dm:g.hasDeathMit,st:d.st,
        hl:ma.highlights,hab:ma.habits.map(h=>h.n+'|'+h.s+'|'+h.occ+'|'+h.used+'/'+h.eligible+'|'+h.miss.map(m=>m.no+':'+m.wipeIn).join(',')),
        basic:ma.basic.map(b=>b.n+'|'+b.s+'|'+b.cast+'|'+b.cnt),cov:ma.coverage.map(c=>c.label+' '+c.withMit+'/'+c.reached),
        first1:p1.first.map(x=>d.pl[x.p].n).sort(),cause1:d.ab[p1.cause.a],
        top:g.players[0].n,topF:g.players[0].firsts,sumF:g.players.reduce((n,x)=>n+x.firsts,0),
        mech0:g.mechanics[0].a,fix:d.ab.includes('雙塔自動攻擊'),unk:R.abilityName({name:'unknown_26ff',guid:1}),nd:R.abilityName(null),
        st1:st1.map(x=>x.ph+'@'+x.t).join(' '),st2:st2.length,st3:st3.map(x=>x.ph).join(''),
        codes:R.parseReportCodes('https://cn.fflogs.com/reports/PZbGBNQVJc6fmLt8#fight=3\\nPZbGBNQVJc6fmLt8 abc https://www.fflogs.com/reports/aaaaBBBBccccDDDD'),
        colN:col.entries.length,colCalls:calls.length,valid:R.validFights(col.rep).length,
        cas:R.cascade([{t:0,a:1,ph:1},{t:20000,a:2,ph:1},{t:21000,a:2,ph:1},{t:25000,a:3,ph:1}]),
        rem:[R.progressText({ph:1,mp:1,bp:0.01,pct:80}),R.progressText({ph:2,mp:1,bp:35,pct:87}),R.progressText({ph:3,mp:0,bp:20,pct:41.2})],
        cause2:R.wipeCause([{t:5,a:7,ph:2}]),fd:R.firstDeaths([{t:100,p:1},{t:300,p:2},{t:500,p:3}]).length}}""",SAMPLE)
    ok(r["n"]==24 and r["pl"]==8,"24 場、8 位隊員")
    ok(r["size"]<30000,f"壓縮後的復盤資料很小（{r['size']} 字元，含減傷）")
    ok(set(r["jobs"])<= {"PLD","DNC","AST","SCH","SGE","DRK","SMN","MNK"} and "DNC" in r["jobs"],"FFLogs 職業名稱換成網站的職業代碼")
    ok(r["wipes"]==24 and r["kills"]==0 and r["deaths"]==213,"24 次滅團、213 個死亡")
    ok(r["phases"]==[{"ph":1,"reached":24,"wiped":23},{"ph":2,"reached":1,"wiped":1}],"第 24 場出現天崩地裂（26B8）→ 自己切出 P2")
    ok(r["p14"]=="P1・雙塔剩 17.1%" and r["p24"]=="P2・奈爾剩 73.7%","各階段的血量：P1 雙塔、P2 奈爾（讀最後打到 Boss 時的血量）")
    ok(r["best"]=="P2・奈爾剩 73.7%","最佳進度：階段優先、再比該階段 Boss 血量")
    ok(r["hp4"]=="P4・雙塔剩 40.0%・奈爾剩 55.0%・巴哈剩 70.0%","P4 三巨頭三隻都列（用遊戲內編號或名稱比對）")
    ok(r["hp5"]=="P5・金巴哈剩 62.0%","P5 取最後被打到的巴哈（金巴哈）")
    ok(r["oldBest"]=="P2" and r["oldMit"] is None and not r["oldHas"],"舊版紀錄（沒有血量、減傷資料）照常顯示：P2 以後只顯示階段，減傷分析不顯示")
    ok(r["p24pp"]==8,"記下每場在場的 8 位隊員")
    ok(r["first1"]==["Jman","Shiro一"],"第 1 場兩人同時被旋風即死，都算首死")
    ok(r["cause1"]=="旋風","第 1 場團滅原因是旋風")
    ok(r["top"]=="Shiro一" and r["topF"]==8,"首死排行第一名是 Shiro一（8 次）")
    ok(r["sumF"]>=24,"每次滅團至少一個首死")
    ok(r["mech0"]=="旋風","造成最多次滅團的機制排第一")
    mf=r["mF"]
    ok(r["dm"] and mf and abs(mf["mit"]-0.09)<0.02 and abs(mf["shield"]-0.67)<0.02,f"死亡時減傷：被火球打死平均只減了 9%、67% 有盾（{mf and round(mf['mit'],3)}／{mf and round(mf['shield'],3)}）")
    ok({"堅角清汁","聖光幕簾","均衡預後","野戰治療陣","鼓舞","命運之輪"}<=set(r["st"]),"減傷名稱用 FFLogs 給的繁中名稱")
    ok("Cirtus|堅角清汁|P1 火球（第 1 次）|17/17|" in r["hab"],"第 24 場 P1 有堅角清汁，不能混入 P2 同名火球誤報漏放")
    ok(not any(x.get("no")==24 for x in r["hl"]),"原始報告第 24 場沒有跨階段誤報")
    ok(any("山壯 整晚沒有放過雪仇" in x["txt"] for x in r["hl"]) and any("飛雷虛 整晚沒有放過牽制" in x["txt"] for x in r["hl"]) and any("Paku 整晚沒有放過昏亂" in x["txt"] for x in r["hl"]),"職能減傷整晚 0 次會提醒")
    ok(any(x["txt"]=="Jman 放了 1 次雪仇，但都沒有蓋到全體 AOE" for x in r["hl"]) and not any("Jman 整晚沒有放過" in x["txt"] for x in r["hl"]),"有放但沒蓋到 AOE 不會說成沒放過")
    ok("P1 火球（第 1 次） 17/17" in r["cov"] and "P2 火球 1/1" in r["cov"],"P1 與 P2 的火球覆蓋分列，合計 18 次")
    ok(r["fix"] and r["unk"]=="未命名技能（26FF）" and r["nd"]=="非傷害致死","沒有名稱的技能：手動補的名稱、未命名、非傷害致死")
    ok(r["st1"]=="1@0 2@80 3@90" and r["st2"]==1,"自己切階段：依序認標誌技能，前一階段沒進去就不往後跳")
    ok(r["st3"]=="12","有階段資料的副本用 FFLogs 的 phaseTransitions")
    ok(r["codes"]==["PZbGBNQVJc6fmLt8","aaaaBBBBccccDDDD"],"從網址取出 report 代碼（去掉重複和看不懂的）")
    ok(r["valid"]==2 and r["colN"]==10 and r["colCalls"]==6,"死亡表剛好 200 筆時拆成一場一批重查；0 秒的場次不算（另外 3 次是減傷查詢）")
    ok(r["cas"] and r["cas"]["a"]==2 and r["cas"]["n"]==3,"10 秒內倒 3 人＝一波團滅，取最多人中的技能")
    ok(r["rem"]==["P1・雙塔剩 0.01%","P2","P3・剩 41.2%"],"進度文字：絕巴哈 P1 顯示雙塔血量、P2 以後先不顯示；一般副本用整場百分比")
    ok(r["cause2"]["a"]==7 and not r["cause2"]["wave"],"沒有一波團滅時用第一個死亡")
    ok(r["fd"]==2,"300 毫秒內同時倒下都算首死")
    ok(not errs,"沒有錯誤 "+str(errs[:2]))
    await ctx.close()

    # ---------- 同份 FFLogs 分段：本段重編號，原 fight ID 及影片基準要保留 ----------
    ctx,p,errs=await open_rv(b,"review.html?team=s1&mock=owner",w=390,extra=TOKEN)
    await p.click('[data-a="new"]')
    await p.fill("#fCodes",SAMPLE["code"])
    await p.fill("#fRange","20-18")
    await p.click('[data-a="analyze"]')
    ok("有效的起訖場次" in await p.inner_text("main"),"場次範圍拒絕起訖顛倒")
    await p.fill("#fRange","20-25")
    await p.click('[data-a="analyze"]')
    await p.get_by_text("這份報告只有 24 場",exact=False).wait_for()
    ok(await p.locator(".enc").count()==0,"超出範圍不會誤匯整份報告")
    await p.fill("#fRange","20～24")
    await p.click('[data-a="analyze"]')
    await p.get_by_text("分析結果：5 場",exact=False).wait_for()
    ok(await p.evaluate("document.documentElement.scrollWidth<=innerWidth"),"手機分段表單沒有水平溢出")
    await p.fill("#fRange","")
    await p.click('[data-a="save"]')
    ok("請先重新分析 FFLogs" in await p.inner_text("main"),"改變範圍後不能儲存舊分析")
    await p.fill("#fRange","20-24")
    await p.fill("#rvVideo","https://www.youtube.com/live/abcdefghijk")
    await p.fill("#rvAnchor","1:08")
    await p.click('[data-a="save"]')
    await p.wait_for_selector('[data-a="edit"]:enabled')
    part=await p.evaluate("window.__writes.find(x=>x.path.endsWith('/private/main')).data")
    chosen=part["ana"]["pulls"]
    ok([q["f"] for q in chosen]==[20,21,22,23,24] and part["video"]["t0"]==chosen[0]["s"]-68000,"只儲存分段場次，影片對齊本段首場")
    await p.click('[data-a="edit"]')
    ok(await p.input_value("#fRange")=="20-24" and not errs,"重新編輯帶回原區間")
    await ctx.close()

    # ---------- 總團長：新增、分析、儲存 ----------
    log=[]
    ctx,p,errs=await open_rv(b,"review.html?team=s1&mock=owner",extra=TOKEN,log=log)
    ok(await p.locator('text=已連結 FFLogs').count()==1,"列表顯示已連結 FFLogs")
    await p.click('[data-a="new"]');await p.wait_for_timeout(200)
    await p.fill("#fCodes","https://cn.fflogs.com/reports/PZbGBNQVJc6fmLt8#fight=last")
    await p.fill("#fNotes","火球要圍緊一點")
    await p.click('[data-a="analyze"]');await p.wait_for_timeout(1500)
    ok(await p.locator("text=分析結果：24 場").count()==1,"分析完成：24 場")
    ok(any("fights(" in q for q in log) and any("table(dataType:Deaths" in q for q in log) and any("9912" in q for q in log),"查了場次、死亡表、絕巴哈的標誌技能")
    ok(any("includeResources:true" in q for q in log) and any("dataType:Buffs" in q for q in log) and any("dataType:Debuffs" in q for q in log) and any("dataType:DamageTaken" in q for q in log),"查了 Boss 血量、減傷 buff／debuff、受到的傷害")
    ok(sum(1 for q in log if "dataType:Buffs" in q)==2,"減傷紀錄會換頁")
    ok(await p.input_value("#fDate")=="2026-12-20" or await p.input_value("#fDate")=="2026-12-21","日期自動帶入 report 的日期")
    ok(await p.locator(".enc h3",has_text="各階段").count()==1,"絕巴哈有自己切的階段表")
    t=await p.locator(".enc").inner_text()
    ok("P2" in t and "奈爾剩 73.7%" in t,"第 24 場進 P2，顯示奈爾血量")
    ok("減傷：本晚重點" in t and "第 24 場漏放" not in t and "整晚沒有放過雪仇" in t,"本晚重點保留職能減傷提示，排除錯誤的 P1 漏放")
    ok("死時減傷" in t,"滅團原因表有死時減傷")
    ok("階段是依各階段的標誌技能自動判斷" in t,"說明階段是網站判斷的")
    await p.click('[data-a="save"]');await p.wait_for_timeout(500)
    w=await p.evaluate("window.__writes.filter(x=>x.path.startsWith('statics/s1/reviews/'))")
    pub=next(x["data"] for x in w if not x["path"].endswith("/private/main"));pv=next(x["data"] for x in w if x["path"].endswith("/private/main"))
    ok(len(w)==2 and pv["codes"]==["PZbGBNQVJc6fmLt8"] and len(pv["ana"]["pulls"])==24 and pub["notes"]=="火球要圍緊一點","儲存：結論和分析分兩份，分析在 private")
    ok(set(pub)=={"date","title","notes","next","sum","shared","createdAt","updatedAt","by"} and pub["by"]=="u2" and pub["shared"] is False,"公開那份的欄位和 firestore.rules 的 reviewValid 一致，預設不發布")
    ok(not any(x["n"] in json.dumps(pub,ensure_ascii=False) for x in pv["ana"]["pl"]) and "PZbG" not in json.dumps(pub),"公開那份沒有任何隊員名字和 FFLogs 代碼")
    ok(await p.locator("h1").inner_text()=="2026-12-20 團練" or "團練" in await p.locator("h1").inner_text(),"存完顯示這筆紀錄")
    t=await p.locator("main").inner_text()
    ok("首死排行" in t and "滅團原因" in t and "火球要圍緊一點" in t,"詳情頁：檢討、滅團原因、首死排行")
    await p.locator("summary",has_text="首死排行").click()
    first_row=await p.locator("h3:has-text('首死排行') + .tw tbody tr").first.inner_text()
    ok("Shiro一" in first_row,"首死排行第一列是 Shiro一")
    ok(await p.locator("h3:has-text('首死排行') + .tw img.jico").count()>=8,"首死排行有職業圖示")
    pd=p.locator("details.pulls",has=p.locator("summary",has_text="每一場"))
    await pd.locator("summary").click();await p.wait_for_timeout(100)
    ok(await pd.locator("tbody tr").count()==24,"每一場的列表")
    ok(not await p.locator(".hl [data-play]").count(),"第 24 場 03:40 的 P2 火球不會被列為 P1 漏放跳點")
    href=await pd.locator("tbody tr a").first.get_attribute("href")
    ok(href=="https://www.fflogs.com/reports/PZbGBNQVJc6fmLt8#fight=1","場次連到 FFLogs 那一場")
    # 刪除要按兩次
    await p.click('[data-a="del"]');await p.wait_for_timeout(200)
    ok(not await p.evaluate("window.__writes.some(x=>x.op==='batch.delete')"),"刪除按一次不會刪")
    await p.click('[data-a="del"]');await p.wait_for_timeout(400)
    ok(await p.evaluate("window.__writes.filter(x=>x.op==='batch.delete'&&x.path.startsWith('statics/s1/reviews/')).length")==2,"按第二次才刪除（結論和私人資料一起刪）")
    ok(not errs,"沒有錯誤 "+str(errs[:2]))
    await ctx.close()

    # ---------- 影片復盤（用舊格式的紀錄：同時測自動搬進 private） ----------
    ctx,p,errs=await open_rv(b,"review.html?team=s1&mock=owner")
    ana=await p.evaluate("""async(S)=>{const R=await import('./review-core.js?v=6');return R.normalize([{code:S.code,rep:S,entries:S.entries,markers:S.markers,hp:S.hp,mit:S.mit}]);}""",SAMPLE)
    # 舊版沒有技能 ID。另造一筆第 13 場 P1 第二顆缺野戰治療陣的正例，保留實際受擊、死亡時間。
    legacy=await p.evaluate("""async d=>{
      const R=await import('./review-core.js?v=6'), M=await import('./review-mit.js?v=4');
      for(const p of d.pulls){delete p.small; for(const o of p.oc) delete o.id;}
      d.v=2;
      const ma=M.analyzeMit(R.analyze(d)[0],d);
      const item=d.pulls[12].oc.find(o=>o.t===36507);
      item.mt=item.mt.split(' ').filter(tok=>d.st[tok.split('.')[1]]!=='野戰治療陣').join(' ');
      const positive=M.analyzeMit(R.analyze(d)[0],d);
      return {ma:ma.coverage.map(c=>[c.label,c.reached]),wrong:ma.misses.length,hl:positive.highlights[0],d};
    }""",ana)
    ok(legacy['wrong']==0 and ['P1 火球（第 1 次）',17] in legacy['ma'] and ['P2 火球',1] in legacy['ma'],"v2 無技能 ID 仍能正確分開兩個階段")
    h=legacy['hl']
    ok(h['lv']==3 and h['no']==13 and h['t']==36507 and "P1 火球（第 2 次）" in h["txt"] and "2 秒後滅團" in h["txt"],"真漏放對應第 13 場第二顆，時間和減傷線索一致")
    cases=await p.evaluate("""async d=>{
      const M=await import('./review-mit.js?v=4');
      const p=d.pulls[23], first=p.oc[0], second=p.oc[1];
      const same={...first,id:99999,t:20000,mt:""};
      const small={...first,k:2};
      const hit={...second,n:1};
      const summary=(oc,small=[])=>M.analyzeMit({pulls:[{...p,no:1,oc,small}]},d).coverage.map(x=>[x.label,x.t]);
      return [summary([first,same]),summary([hit],[small]),summary([hit])];
    }""",ana)
    ok(len(cases[0])==2 and cases[0][1][1]==20000,"同階段同名但技能 ID 不同也不合併")
    ok(cases[1]==cases[2]==[["P1 火球（第 2 次）",36702]],"第一顆不足 4 人或未記錄，不會把第二顆當成第一顆")
    pure=await p.evaluate("""async(D)=>{const P=await import('./review-replay.js?v=3');const ps=P.buildPulls(D);const p24=ps.find(x=>x.f===24);
      return {v:['https://youtu.be/M_HWBEQI62A?t=3','https://www.youtube.com/live/M_HWBEQI62A?si=x','https://studio.youtube.com/video/M_HWBEQI62A/edit','M_HWBEQI62A','https://example.com/watch?v=M_HWBEQI62A','亂打'].map(x=>(P.parseVideo(x)||{}).v||null),
        t:P.parseVideo('https://dj8ps3cfl.github.io/ff14-prog-tracker/#/replay/PZbGBNQVJc6fmLt8?v=M_HWBEQI62A&t0=1797771818000'),
        sec:P.videoSec({s:1000000},5000,900000),ev:P.eventsOf(p24,D),ev13:P.eventsOf(ps.find(x=>x.f===13),D),draft:P.conclusionDraft(D),names:D.pl.map(x=>x.n),
        ni:P.namesIn('shiro一 的火球，打了 33 場',['Shiro一','33','Jman'])}}""",legacy["d"])
    ok(pure["v"]==["M_HWBEQI62A"]*4+[None,None],"看得懂各種 YouTube 網址，其他網站不收")
    ok(pure["t"]=={"v":"M_HWBEQI62A","t0":1797771818000},"影片復盤連結的 t0 直接沿用")
    ok(pure["sec"]==105,"影片秒數＝開打時間＋場內時間−t0")
    ok({"aoe","death","miss"}=={e["k"] for e in pure["ev13"]} and not any(e["k"]=="miss" for e in pure["ev"]) and all(a["t"]<=c["t"] for a,c in zip(pure["ev"],pure["ev"][1:])),"第 13 場有漏放，第 24 場沒有誤報，時間軸依序排列")
    ok("主要卡在" in pure["draft"] and "旋風" in pure["draft"] and not any(n in pure["draft"] for n in pure["names"]),"結論草稿只講機制，沒有人名")
    ok(pure["ni"]==["Shiro一"],"人名檢查：不分大小寫，純數字的暱稱不算")
    await ctx.close()
    OLD=json.dumps({"date":"2026-12-20","title":"初見","notes":"","next":"","codes":["PZbGBNQVJc6fmLt8"],"ana":ana,"anaAt":1,"createdAt":1,"updatedAt":1,"by":"u2"})
    seed=f"window.__MOCK.db['statics/s1'].modules.review='all';window.__MOCK.db['statics/s1/reviews/rv1']={OLD};"
    missSeed=seed+"window.__MOCK.db['statics/s1/reviews/rv1'].ana="+json.dumps(legacy['d'])+";"
    ctx,p,errs=await open_rv(b,"review.html?team=s1&r=rv1&mock=owner",extra=missSeed)
    d=await p.evaluate("({a:window.__MOCK.db['statics/s1/reviews/rv1'],b:window.__MOCK.db['statics/s1/reviews/rv1/private/main']})")
    ok("ana" not in d["a"] and "codes" not in d["a"] and d["a"]["shared"] is False and len(d["b"]["ana"]["pulls"])==24,"舊紀錄打開時自動把分析搬進 private")
    hd=p.locator("details.pulls",has=p.locator("summary",has_text="減傷習慣"))
    await hd.locator("summary").click();await p.wait_for_timeout(100)
    ok(await hd.locator(".miss.w").count()==1,"減傷習慣表：漏放後滅團的場次標紅")
    ok(await hd.locator("[data-play]").count()>=1,"漏放的場次可以跳影片")
    ok(await hd.locator(".miss a").first.get_attribute("href")=="https://www.fflogs.com/reports/PZbGBNQVJc6fmLt8#fight=13","漏放的場次連到 FFLogs 那一場")
    ok("0:36.50" in await p.inner_text(".hl [data-play]") and await p.get_attribute(".hl [data-play]","data-at")=="36507","總覽按鈕顯示場內時間，保留毫秒定位")
    await p.click(".hl [data-play]");await p.wait_for_timeout(300)
    ok("play=13&at=36507" in p.url and await p.locator("#rpBody").is_hidden(),"從本晚重點進影片復盤；還沒有影片時先要網址")
    await p.fill("#rpUrl","亂打");await p.click("#rpForm button");ok(await p.locator("#rpErr").is_visible(),"看不懂的網址有提示")
    await p.fill("#rpUrl","https://youtu.be/M_HWBEQI62A");await p.click("#rpForm button");await p.wait_for_timeout(300)
    ok(await p.locator('#rpList [data-rp="start"]').first.is_disabled(),"還沒對齊時不能跳")
    p24=next(x for x in ana["pulls"] if x["f"]==24);p1=ana["pulls"][0]
    await p.evaluate("__yt.t=600");await p.select_option("#rpPick","1");await p.click('[data-rp="align"]');await p.wait_for_timeout(900)
    v=await p.evaluate("window.__MOCK.db['statics/s1/reviews/rv1/private/main'].video")
    ok(v=={"v":"M_HWBEQI62A","t0":p1["s"]-600000},"手動對齊：算出 t0 並存進私人資料")
    where=600+(ana['pulls'][12]['s']-p1['s']+36507)/1000-5
    ok(abs(await p.evaluate("__yt.seeks.at(-1)")-where)<0.01 and '第 13 場' in await p.inner_text('#rpTitle'),"拿第 1 場對齊後自動返回原本選的第 13 場第二顆火球前 5 秒")
    await p.select_option('#rpLead','0')
    await p.locator('#rpEvs button',has_text='火球 · 第 2 次').click()
    ok(abs(await p.evaluate("__yt.seeks.at(-1)")-where-5)<0.01,"提前 0 秒時直接跳到受擊秒數")
    await p.select_option('#rpLead','5')
    await p.click('#rpList [data-no="24"] [data-rp="start"]');await p.wait_for_timeout(500)
    want=600+(p24["s"]-p1["s"])/1000-2
    ok(abs(await p.evaluate("__yt.seeks.at(-1)")-want)<0.01,"跳到第 24 場開打前 2 秒")
    ok("第 24 場" in await p.locator("#rpTitle").inner_text() and await p.locator("#rpLine .rp-dot").count()==len(pure["ev"]),"時間軸標出這一場的事件")
    await p.locator('#rpEvs button').nth(1).click();await p.wait_for_timeout(500)
    ok(abs(await p.evaluate("__yt.seeks.at(-1)")-(want+2+pure["ev"][1]["t"]/1000-5))<0.01,"點事件跳到前 5 秒")
    await p.click("#rpSync summary");await p.click('[data-rp="nudge"][data-n="1"]') if await p.locator('[data-rp="nudge"][data-n="1"]').is_visible() else await p.evaluate("document.querySelector('[data-rp=\"nudge\"][data-n=\"1\"]').click()")
    await p.wait_for_timeout(900)
    ok(await p.evaluate("window.__MOCK.db['statics/s1/reviews/rv1/private/main'].video.t0")==p1["s"]-601000,"微調晚 1 秒：t0 早 1 秒")
    await p.evaluate("__yt.t=601");await p.wait_for_timeout(500)
    ok("第 1 場" in await p.locator("#rpTitle").inner_text(),"影片播到別場時自動切換")
    await p.fill("#rpNote","旋風要早點散開");await p.press("#rpNote","Enter");await p.wait_for_timeout(200)
    mk=await p.evaluate("window.__MOCK.db['statics/s1/reviews/rv1/private/main'].marks")
    ok(len(mk)==1 and mk[0]["no"]==1 and mk[0]["t"]==0 and mk[0]["txt"]=="旋風要早點散開","筆記記下場次與時間，存進私人資料")
    ok(await p.evaluate("__yt.made")==1,"存檔時影片不會重新載入")
    await p.screenshot(path=os.path.join(OUT,"review_replay.png"),full_page=True)
    await p.click('[data-a="unplay"]');await p.wait_for_timeout(200)
    ok(await p.evaluate("__yt.dead")==1 and await p.locator("text=團滅分析").count()>=1,"離開時關掉播放器，回到分析")
    await p.click('.hl [data-play]');await p.wait_for_timeout(400)
    ok(abs(await p.evaluate("__yt.seeks.at(-1)")-(where+1))<0.01 and 'P1 火球 · 第 2 次' in await p.inner_text('#rpEvidence'),"已有影片時，本晚重點使用微調後的時間定位場次與招式")
    await p.click('[data-a="unplay"]')
    # 結論：草稿、筆記、人名提醒、發布
    await p.click('[data-a="edit"]');await p.click('[data-a="fill"]');await p.click('[data-a="fillm"]')
    n=await p.input_value("#fNotes")
    ok("主要卡在" in n and "・旋風要早點散開" in n and await p.locator("#nameWarn").is_hidden(),"帶入草稿和筆記，沒有人名就不提醒")
    await p.fill("#fNext","Jman 記得放聖光幕簾");ok(await p.locator("#nameWarn").is_visible() and "Jman" in await p.locator("#nameWarn").inner_text(),"打到隊員名字馬上提醒")
    await p.click('[data-a="save"]');await p.wait_for_timeout(300)
    await p.click('[data-a="share"]');await p.wait_for_timeout(200)
    ok(not await p.evaluate("window.__MOCK.db['statics/s1/reviews/rv1'].shared"),"有人名時按一次不會發布")
    await p.click('[data-a="share"]');await p.wait_for_timeout(300)
    r=await p.evaluate("({d:window.__MOCK.db['statics/s1/reviews/rv1'],v:window.__MOCK.db['statics/s1/reviews/rv1/private/main']})")
    ok(r["d"]["shared"] is True and "ana" not in r["d"] and r["v"]["video"] and len(r["v"]["marks"])==1,"第二次才發布；影片和筆記沒有被編輯蓋掉")
    await p.screenshot(path=os.path.join(OUT,"review_detail.png"))
    ok(not errs,"沒有錯誤 "+str(errs[:2]))
    await ctx.close()
    saved=missSeed+"window.__MOCK.db['statics/s1/reviews/rv1/private/main']="+json.dumps({"codes":[],"ana":legacy["d"],"video":v,"marks":[]})+";"
    ctx,p,errs=await open_rv(b,"review.html?team=s1&r=rv1&play=13&at=36507&mock=owner",extra=saved)
    await p.reload();await p.wait_for_timeout(900)
    ok(abs(await p.evaluate("__yt.seeks.at(-1)")-where)<0.01 and 'P1 火球 · 第 2 次' in await p.inner_text('#rpEvidence') and not errs,"重整帶有場次和時間的網址，保留本晚重點跳點")
    await ctx.close()
    # 同機制對照：保留 4 人以下的火球，切換到有 5 人受擊的場次。用模擬播放器驗證時間。
    detail_log=[]
    ctx,p,errs=await open_rv(b,"review.html?team=s1&r=rv1&mock=owner",1440,900,extra=seed+TOKEN,log=detail_log)
    await p.click('[data-a="play"]')
    await p.click('#rpList [data-rp="pick"][data-no="10"]')
    await p.locator('#rpEvs button',has_text='火球 · 第 2 次').click()
    ok('4 人受擊' in await p.inner_text('#rpEvidence') and '野戰治療陣' in await p.inner_text('#rpEvidence'),"未貼影片也能看受擊、團減和死亡紀錄")
    await p.click('[data-rp="compare"]')
    ok(await p.locator('#rpList li[data-no]').count()==14 and '1 人受擊' in await p.inner_text('#rpList li[data-no="3"]'),"第二顆火球包含 1～3 人受擊的場次")
    await p.fill("#rpNote","核對第二顆火球");await p.press("#rpNote","Enter")
    await p.select_option('#rpReason','分攤人數')
    await p.wait_for_selector('#rpSaved:text("私人判定已儲存")')
    await p.fill("#rpUrl","https://dj8ps3cfl.github.io/ff14-prog-tracker/#/replay/PZbGBNQVJc6fmLt8?v=M_HWBEQI62A&t0="+str(p1["s"]-600000))
    await p.click("#rpForm button");await p.wait_for_timeout(350)
    await p.click('#rpList [data-rp="pick"][data-no="24"]');await p.wait_for_timeout(500)
    ok(abs(await p.evaluate("__yt.seeks.at(-1)")-(want+2+36.702-5))<0.01 and '5 人受擊' in await p.inner_text('#rpEvidence'),"同招跨場定位到第二顆火球前五秒，列出五人受擊")
    ok(await p.input_value('#rpState')=='todo' and not await p.inner_text('#rpMarks') and await p.evaluate("__yt.made")==1,"跨場不帶入別場的判定、筆記，且未重載影片")
    await p.screenshot(path=os.path.join(OUT,"review_compare.png"))
    await p.select_option('[data-filter="state"]','done')
    ok(await p.locator('#rpList li[data-no]').count()==1 and await p.input_value('#rpReason')=='分攤人數' and '核對第二顆火球' in await p.inner_text('#rpMarks'),"依進度篩選回到已確認的場次")
    await p.locator('#rpEvs button',has_text='倒下（火球）').first.click()
    await p.wait_for_selector('#rpHistory .rp-hit')
    detail=await p.inner_text('#rpHistory')
    ok('HP 12345' in detail and '−15897' in detail and '+890' in detail and '盾 3100' in detail and '999999' not in detail,"回溯含目標血量、傷害、盾與治療，排除其他人和 calculateddamage")
    await p.locator('#rpHistory .rp-hit').last.click()
    ok(any('startTime:1218602,endTime:1228603' in x and 'includeResources:true' in x for x in detail_log),"十秒回溯使用該次死亡的 report 相對時間")
    await p.click('[data-a="notes"]')
    ok('分攤人數 1 場' in await p.inner_text('main') and not await p.locator('#rpRoot').count(),"結論分頁彙整手動主因")
    await p.click('[data-a="edit"]');await p.click('[data-a="fill"]')
    ok("已確認主因" in await p.input_value('#fNotes') and "核對第二顆火球" not in await p.input_value('#fNotes'),"草稿優先採用已確認分類，私人筆記須手動帶入")
    await p.click('[data-a="save"]');await p.wait_for_timeout(350)
    x=await p.evaluate("({pub:__MOCK.db['statics/s1/reviews/rv1'],pv:__MOCK.db['statics/s1/reviews/rv1/private/main']})")
    ok("verdicts" not in x["pub"] and x["pv"]["verdicts"]["PZbGBNQVJc6fmLt8_10"]["state"]=="done" and x['pv']['marks'][0]['t']==36652,"判定只存私人資料，編輯後保留時間筆記")
    remap=await p.evaluate("""async()=>{const E=await import('./review-evidence.js?v=2');
      const a={reps:[{c:'A'}],pulls:[{r:0,f:1}]},b={reps:[{c:'B'},{c:'A'}],pulls:[{r:0,f:1},{r:1,f:1}]};
      return E.reindexMarks([{no:1,t:900}],a,b)[0].no;}""")
    ok(remap==2,"多份報告重排時以 report 和 fight ID 對回筆記")
    ok(not errs,"逐場比較沒有程式錯誤 "+str(errs[:2]))
    await ctx.close()
    ctx,p,errs=await open_rv(b,"review.html?team=s1&r=rv1&play=24&mock=owner",390,844,extra=seed.replace('"by": "u2"','"by": "u2"')+"window.__MOCK.db['statics/s1/reviews/rv1/private/main']="+json.dumps({"codes":[],"ana":ana,"anaAt":1,"video":{"v":"M_HWBEQI62A","t0":p1["s"]-600000},"marks":[]})+";")
    await p.wait_for_timeout(500)
    ok(await p.evaluate("__yt.seeks.length")==1 and await p.evaluate("document.documentElement.scrollWidth-innerWidth")<=0,"直接開連結就跳到那一場；手機版沒有橫向溢出")
    await p.screenshot(path=os.path.join(OUT,"review_replay_m.png"),full_page=True)
    ok(not errs,"沒有錯誤 "+str(errs[:2]))
    await ctx.close()

    # ---------- token 過期：提示重新連結 ----------
    ctx,p,errs=await open_rv(b,"review.html?team=s1&mock=owner",extra="localStorage.setItem('fflogsTok',JSON.stringify({v:'bad',exp:Date.now()+3600000}));")
    await p.click('[data-a="new"]');await p.fill("#fCodes","PZbGBNQVJc6fmLt8");await p.click('[data-a="analyze"]');await p.wait_for_timeout(800)
    ok(await p.locator(".err",has_text="重新連結").count()==1,"FFLogs 回 401：提示重新連結")
    ok(await p.evaluate("localStorage.getItem('fflogsTok')") is None,"過期的 token 會被清掉")
    await p.fill("#fCodes","不是網址");await p.click('[data-a="cancel"]');await p.click('[data-a="cancel"]');await p.wait_for_timeout(100)
    await ctx.close()

    # ---------- 一般成員（plain：不是團長）：功能只開放給團長時看不到；開放後只能看、不能改 ----------
    SEED=json.dumps({"date":"2026-12-20","title":"第 1 次團練","notes":"<img src=x onerror=alert(1)>","next":"","sum":[{"n":"Bahamut Prime","c":24,"k":0,"b":"P2・奈爾剩 73.7%"}],"shared":True,"createdAt":1,"updatedAt":1,"by":"u2"})
    HID=json.dumps({**json.loads(SEED),"title":"還沒發布的","shared":False})
    ctx,p,errs=await open_rv(b,"review.html?team=s1&mock=plain",extra=f"window.__MOCK.db['statics/s1/reviews/rv1']={SEED};")
    ok(await p.locator("text=復盤紀錄目前沒有開放給你").count()==1,"功能開放設定為「只有團長」時成員看不到")
    ok(not any("reviews" in x for x in await p.evaluate("window.__reads")),"看不到時不會去讀紀錄")
    await ctx.close()
    ctx,p,errs=await open_rv(b,"review.html?team=s1&mock=plain",extra=f"window.__MOCK.db['statics/s1'].modules.review='all';window.__MOCK.db['statics/s1/reviews/rv1']={SEED};window.__MOCK.db['statics/s1/reviews/rv2']={HID};")
    ok(await p.locator(".rcard").count()==1 and await p.locator('[data-a="new"]').count()==0,"成員只看得到已發布的紀錄，沒有新增按鈕")
    await p.click(".rcard");await p.wait_for_timeout(200)
    ok(await p.locator('[data-a="edit"],[data-a="del"],[data-a="play"],[data-a="share"],[data-play]').count()==0,"成員沒有編輯、刪除、影片、發布")
    ok("團滅分析" not in await p.locator("main").inner_text() and "奈爾剩 73.7%" in await p.locator("main").inner_text(),"成員只看到進度和結論")
    ok(not any("private" in x for x in await p.evaluate("window.__reads")),"成員的瀏覽器不會去讀私人分析")
    await p.goto(p.url+"&play=24");await p.wait_for_timeout(700)
    ok(await p.locator("#rpRoot").count()==0,"成員直接打影片復盤網址也進不去")
    ok(await p.locator("main img[src=x]").count()==0 and "<img src=x" in await p.locator(".txt").inner_text(),"檢討內容當純文字顯示（不執行 HTML）")
    ok(not errs,"沒有錯誤 "+str(errs[:2]))
    await ctx.close()

    # ---------- 手機 ----------
    ctx,p,errs=await open_rv(b,"review.html?team=s1&mock=owner",390,844,extra=TOKEN)
    await p.click('[data-a="new"]');await p.fill("#fCodes","PZbGBNQVJc6fmLt8");await p.click('[data-a="analyze"]');await p.wait_for_timeout(1500)
    ov=await p.evaluate("document.documentElement.scrollWidth-innerWidth")
    ok(ov<=0,f"手機版沒有橫向溢出（{ov}）")
    await p.screenshot(path=os.path.join(OUT,"review_mobile.png"),full_page=True)
    await ctx.close()

    # ---------- 大廳：復盤紀錄不再是「建置中」，點了進 review.html ----------
    ctx,p,errs,calls=await open_page(b,"index.html?mock=owner&team=s1")
    await p.wait_for_timeout(600)
    btn=p.locator('button[data-mod="review"]')
    if await btn.count():
        ok("建置中" not in await btn.inner_text(),"大廳的復盤紀錄沒有「建置中」")
        await btn.click();await p.wait_for_timeout(600)
        ok("review.html?team=s1" in p.url,"點了進復盤紀錄頁")
    else:
        ok(False,"大廳找不到復盤紀錄按鈕")
    await ctx.close()
    await b.close()
  print(f"\n{RES['pass']} passed, {RES['fail']} failed");sys.exit(1 if RES["fail"] else 0)
asyncio.run(m())
