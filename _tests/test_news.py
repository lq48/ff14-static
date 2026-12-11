from lib import *
from news_rules import check
# 飛地最新情報：大廳只顯示已發布的 3 篇、情報頁列表與閱讀、投稿送審、總團長發布與置頂、Markdown 安全、規則
FS="https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"
async def writes(p,pre=("news/","newsBody/","newsImgs/")):return [w for w in await p.evaluate("__writes") if w["path"].startswith(pre)]
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    # ---- 大廳 ----
    ctx,p,errs,calls=await open_page(b,"index.html?mock=member",1180,900);await p.wait_for_timeout(800)
    t=await p.inner_text("#newsPanel")
    ok("絕光暗未來殲滅戰" in t and "7.35 更新重點整理" in t and "重量級零式前瞻與準備" in t,"大廳顯示最新 3 篇已發布情報")
    ok("我的草稿" not in t and "生產職整理" not in t,"草稿與審核中不出現在大廳")
    first=await p.evaluate("document.querySelector('#newsPanel .nw-feat .nw-t').textContent");ok(first=="絕光暗未來殲滅戰・招募中","置頂的排第一當主打")
    ok(await p.evaluate("document.querySelector('#newsPanel .nw-feat').classList.contains('noimg') && !document.querySelector('#newsPanel .nw-feat img')"),"主打沒有封面時是純文字卡，不留空白圖片區")
    reads=await p.evaluate("__reads");ok(not [r for r in reads if str(r).startswith(("newsBody","newsImgs"))],"大廳不讀內文與圖片")
    r=await p.evaluate("(()=>{const n=document.getElementById('newsPanel').getBoundingClientRect(),f=document.getElementById('memFrame').getBoundingClientRect(),m=document.querySelector('.lc-main').getBoundingClientRect();return [n.top<f.top, n.left>m.right, Math.abs(n.top-m.top), m.width/(m.width+n.width)]})()")
    ok(r[0] and r[1] and r[2]<2 and 0.56<r[3]<0.64,f"右欄：情報在回憶上方，左右頂部對齊（左欄 {r[3]:.0%}）")
    ok(await p.evaluate("[...document.querySelectorAll('#newsPanel a')].every(a=>a.getAttribute('href').startsWith('news.html'))"),"點文章進入情報頁、有全部情報入口")
    ok(await p.evaluate("!!document.querySelector('.sb-nav [data-navk=\"news\"]')"),"導覽列有「情報」")
    ok(errs==[],"大廳沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    ctx,p,errs,calls=await open_page(b,"index.html?mock=member",375,812);await p.wait_for_timeout(700)
    r=await p.evaluate("['teams','newsPanel','memFrame'].map(i=>document.getElementById(i).getBoundingClientRect().top)");ok(r==sorted(r),"手機：固定團 → 情報 → 回憶")
    ok(await p.evaluate("document.documentElement.scrollWidth-innerWidth")<=0,"手機無水平溢位");await ctx.close()
    ctx,p,errs,calls=await open_page(b,"index.html?mock=empty",1180,900);await p.wait_for_timeout(600)
    ok(not await p.evaluate("!!document.getElementById('newsPanel')"),"沒有已發布情報時不顯示情報區");await ctx.close()
    # ---- 列表與閱讀（一般成員） ----
    ctx,p,errs,calls=await open_page(b,"news.html?mock=member",1180,900);await p.wait_for_timeout(700)
    L=await p.evaluate("[...document.querySelectorAll('.nlist .ntitle')].map(x=>x.textContent)")
    ok(L==["絕光暗未來殲滅戰・招募中","7.35 更新重點整理","重量級零式前瞻與準備"],"列表只有已發布的（置頂優先）："+str(L))
    mine=await p.inner_text("#app");ok("我的投稿" in mine and "我的草稿" in mine and "生產職整理" not in mine,"看得到自己的草稿，看不到別人的投稿")
    await p.click('[data-cat="plan"]');ok(await p.evaluate("document.querySelectorAll('.nlist .ncard').length")==1,"分類篩選")
    await p.goto("http://localhost:8765/news.html?mock=member&id=n1");await p.wait_for_timeout(800)
    ok(await p.evaluate("!document.querySelector('.md script') && !document.querySelector('.md a[href^=\"javascript\"]')") and "<script>" in await p.inner_text(".md"),"內文的 HTML 與 javascript: 連結只會顯示成文字")
    ok(await p.evaluate("[...document.querySelectorAll('.md a')].every(a=>a.rel.includes('noopener')&&/^https?:/.test(a.href))"),"連結只接受 http(s)，開新分頁")
    ok(await p.evaluate("!!document.querySelector('.md h2') && document.querySelectorAll('.md li').length==2 && !!document.querySelector('.md blockquote')"),"Markdown：標題、清單、引用")
    ok(await p.evaluate("document.querySelector('.md .nimg img').src.length")>2000,"內文圖片載入")
    ok(not await p.evaluate("!!document.querySelector('[data-act=\"mgr\"]')"),"別人的已發布文章：一般成員沒有管理按鈕")
    ok(errs==[],"情報頁沒有 JS 錯誤 "+str(errs[:1]))
    # 投稿
    await p.goto("http://localhost:8765/news.html?mock=member&new=1");await p.wait_for_timeout(500)
    await p.click('[data-act="save"][data-st="pending"]');await p.wait_for_timeout(200);ok("請輸入標題" in await p.inner_text("#fst"),"沒有標題不能送出")
    await p.fill('[data-ff="title"]',"副本小技巧");await p.click('[data-fcat="plan"]');await p.fill('[data-ff="summary"]',"一些小技巧")
    await p.fill('[data-ff="src"]',"javascript:alert(1)");await p.click('[data-act="save"][data-st="pending"]');await p.wait_for_timeout(200)
    ok("http" in await p.inner_text("#fst"),"原文來源只接受 http(s)")
    await p.fill('[data-ff="src"]',"");await p.fill("#bodyta","## 開場\n- 先站好");await p.click('[data-act="save"][data-st="pending"]');await p.wait_for_timeout(500)
    W=await writes(p);nw=[w for w in W if w["path"].startswith("news/")]
    ok(nw and nw[-1]["data"]["status"]=="pending" and nw[-1]["data"]["rank"]==0 and nw[-1]["data"]["by"]=="u1","投稿＝審核中（未發布、rank 0）")
    bad=[(w["path"],check(w)[1]) for w in W if not check(w)[0]];ok(not bad,"投稿的寫入符合規則 "+str(bad))
    ok("審核中" in await p.inner_text("#app") and "生產職" not in await p.inner_text("#app"),"送出後看到自己的文章（審核中）")
    await ctx.close()
    # ---- 總團長：審核、發布、置頂、刪除 ----
    ctx,p,errs,calls=await open_page(b,"index.html?mock=owner",1180,900);await p.wait_for_timeout(700)
    ok("1 篇情報投稿等你審核" in await p.inner_text("#todoH >> xpath=.."),"總團長待辦：情報投稿審核");await ctx.close()
    ctx,p,errs,calls=await open_page(b,"news.html?mock=owner",1180,900);await p.wait_for_timeout(700)
    ok("待審核（1）" in await p.inner_text("#app"),"總團長看到待審核")
    await p.goto("http://localhost:8765/news.html?mock=owner&id=n4");await p.wait_for_timeout(600)
    ok(not await p.is_visible('[data-act="publish"]'),"管理操作預設收起")
    await p.click('[data-act="mgr"]');await p.click('[data-act="publish"]');await p.wait_for_timeout(300)
    await p.click('[data-act="mgr"]') if not await p.is_visible('[data-act="pin"]') else None
    await p.click('[data-act="pin"]');await p.wait_for_timeout(300)
    W=await writes(p);u=[w for w in W if w["path"]=="news/n4"]
    d={**u[0]["prev"],**u[-1]["prev"],**u[-1]["data"]} if u else {}
    ok(len(u)==2 and d.get("status")=="published" and d.get("pinned") is True and d.get("rank")==d.get("pubAt")+10000000000000,"發布後置頂：rank＝pubAt＋10^13")
    bad=[(w["path"],check(w)[1]) for w in W if not check(w)[0]];ok(not bad,"總團長的寫入符合規則 "+str(bad))
    await p.click('[data-act="del"]');await p.wait_for_timeout(100);await p.click('[data-act="del"]');await p.wait_for_timeout(400)
    W=await writes(p);ok(any(w["path"]=="news/n4" and "delete" in w["op"] for w in W) and any(w["path"]=="newsBody/n4" and "delete" in w["op"] for w in W),"刪除要按兩次，文章與內文一起刪")
    ok(errs==[],"總團長沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    # ---- 規則：一般成員不能自己發布或置頂（用規則副本驗證） ----
    ok(not check({"op":"setDoc","path":"news/x","uid":"u1","prev":None,"data":{"title":"t","cat":"ver","summary":"","cover":"","thumb":"","src":"","status":"published","pinned":False,"pubAt":5,"rank":5,"by":"u1","createdAt":1,"updatedAt":1}})[0],"規則：一般成員不能直接發布")
    ok(not check({"op":"setDoc","path":"news/x","uid":"u1","prev":None,"data":{"title":"t","cat":"ver","summary":"","cover":"","thumb":"","src":"","status":"pending","pinned":True,"pubAt":0,"rank":0,"by":"u1","createdAt":1,"updatedAt":1}})[0],"規則：未發布不能置頂")
    R=open(os.path.join(os.path.dirname(__file__),"..","firestore.rules"),encoding="utf-8").read()
    ok("match /news/{id}" in R and "match /newsBody/{id}" in R and "match /newsImgs/{id}" in R and "resource.data.rank > 0" in R,"firestore.rules 有 news、newsBody、newsImgs 三段")
    await b.close();print(RES)
asyncio.run(m())
