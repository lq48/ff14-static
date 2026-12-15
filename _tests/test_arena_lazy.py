"""站位圖載入邊界。用真實模組請求測量，Firebase 由現有 fixture 模擬。"""
from lib import *
import base64, zlib
from urllib.parse import urlsplit

def sample():
    step = dict(secs=2.6, end={"MT":[0,0],"ST":[120,0]}, members={"MT":{"id":1},"ST":{"id":2}},
                layers=[], status=[], decor=[])
    scene = dict(format="feidi-arena-21", nextId=3, arena=dict(shape="circle",width=600,height=600),
                 scenario=dict(label="靠近",cue="月環"),steps=[step,dict(step,end={"MT":[20,80],"ST":[130,20]})])
    scene["branches"]=[dict(scene,scenario=dict(label="遠離",cue="鋼鐵"))]
    url = "fd21:"+base64.urlsafe_b64encode(zlib.compress(json.dumps(scene).encode())).decode().rstrip("=")
    return dict(did="d1",by="u2",order=0,title="預習",stage="",blocks=[
        dict(t="h",text="台詞",id="title1"),dict(t="p",id="note",text="觀察站位"),
        dict(id="chart",t="xp",xs=[dict(label="示意",url=url)])])

async def page(b,user):
    ctx=await b.new_context(viewport={"width":1440,"height":940})
    await ctx.add_init_script(FIX+"""
      const db=window.__MOCK.db;
      db["statics/s1"].leaders={};
      db["statics/s1"].modules.guide="all";
      db["statics/s1/guides/gd"]="""+json.dumps(sample())+";")
    await ctx.route("**/*",route)
    p=await ctx.new_page()
    p.set_default_timeout(12000)
    requests,responses,errors=[],[],[]
    p.on("request",lambda r:requests.append(urlsplit(r.url).path.split("/")[-1]))
    p.on("response",lambda r:responses.append(r) if r.request.resource_type=="script" else None)
    p.on("pageerror",lambda e:errors.append(str(e)))
    await p.goto("http://localhost:8765/guide.html?mock="+user+"&team=s1&duty=d1&g=gd")
    await p.wait_for_selector('[data-xp="chart"] .arena-branch-reader')
    await p.wait_for_load_state("networkidle")
    return p,requests,responses,errors

async def measure(p,responses):
    scripts={r.url:len(await r.body()) for r in responses}
    external=sum(scripts.values())
    own=sum(n for url,n in scripts.items() if urlsplit(url).hostname=="localhost")
    inline=await p.evaluate("""[...document.scripts].filter(s=>!s.src).reduce((n,s)=>n+new TextEncoder().encode(s.textContent).length,0)""")
    print("JS bytes (uncompressed) local",own,"inline",inline,"mock",external-own,"total",external+inline)
    print("modules",[(urlsplit(url).path.split("/")[-1],n) for url,n in scripts.items()])


EDITOR={"arena-editor.js","arena-tools.js","arena-studio.js","arena-routes.js"}
DEFERRED=EDITOR|{"guide-files.js","guide-copy.js"}

async def reader(b):
    p,req,res,errors=await page(b,"member")
    await measure(p,res)
    ok(await p.evaluate("window.__reads.filter(path=>path==='statics/s1/guides').length===1"),"一般成員只訂閱一次攻略")
    ok("僅檢視" in await p.inner_text(".perm") and not DEFERRED.intersection(req),"一般成員初次閱讀不下載編輯模組")
    chart=p.locator('[data-xp="chart"]')
    await chart.locator("button[data-xp]").click()
    await chart.locator('button[data-xp][aria-pressed=true]').wait_for()
    await chart.locator('[data-xi="1"]').click()
    await chart.locator('[data-pick="1"]').click()
    await chart.locator('[data-case=random]').click()
    await chart.locator('[data-answer]').first.click()
    await chart.locator(".arena-branch-result").wait_for()
    await chart.locator('[data-case=close]').click()
    for mode in ("study","practice"):
        await p.locator(f'[data-desk="{mode}"]:visible').first.click()
        await p.locator(".g-count",has_text="逐步預習" if mode=="study" else "站位演練").wait_for()
    await p.wait_for_selector(".practice .xpv-stage")
    await p.wait_for_load_state("networkidle")
    ok(not DEFERRED.intersection(req),"播放、選讀、隨機預習、逐步預習和演練不下載編輯模組")
    ok(not errors,"閱讀無 JS 錯誤 "+str(errors))
    await p.context.close()

async def author(b):
    p,req,_,errors=await page(b,"owner")
    await p.click("[data-a=edit]")
    btn=p.locator('[data-a=xped][data-b=chart]')
    await btn.wait_for()
    label=await btn.inner_text()
    ok(not DEFERRED.intersection(req),"團主只進文章編輯也不下載站位工具")
    blocked,release=asyncio.Event(),asyncio.Event()
    async def offline(r):
        blocked.set()
        await release.wait()
        await r.abort()
    await p.route("**/arena-studio.js*",offline,times=1)
    await btn.click()
    await asyncio.wait_for(blocked.wait(),5)
    ok(await btn.is_disabled() and await btn.get_attribute("aria-busy")=="true" and "載入中" in await btn.inner_text(),"等待圖層工具時停用原按鈕並顯示載入中")
    release.set()
    await p.locator("#toast",has_text="站位編輯器載入失敗").wait_for()
    ok(await btn.is_enabled() and await btn.inner_text()==label and not await btn.get_attribute("aria-busy") and not await p.locator("#modal .xpv-edit").count(),"失敗有提示、按鈕復原且未開空白視窗")
    await btn.click()
    ed=p.locator("#modal .xpv-edit")
    await ed.wait_for()
    badge=await p.locator("#modal h2").first.evaluate("el=>getComputedStyle(el,'::after').content")
    ok(badge in ("none","normal",'""'),"攻略的調整站位標題不顯示開發版本徽章")
    ok(EDITOR.issubset(req) and req.count("arena-studio.js")==2 and not (DEFERRED-EDITOR).intersection(req),"重試載入編輯器、動線和圖層，未下載草稿或匯入工具")
    await ed.locator('[data-xcap="0"]').fill("隊伍集合")
    await ed.locator("[data-xe=save]").click()
    await ed.wait_for(state="detached")
    counts={f:req.count(f) for f in EDITOR}
    await btn.click()
    await ed.wait_for()
    ok(await ed.locator('[data-xcap="0"]').input_value()=="隊伍集合" and all(req.count(f)==counts[f] for f in EDITOR),"重開沿用已載入模組並保留編輯")
    await ed.locator("[data-xe=cancel]").click()
    await p.click("[data-a=done]")
    await p.wait_for_function("window.__writes.some(w=>w.path==='statics/s1/guides/gd' && w.data.blocks)")
    saved=await p.evaluate("""async()=>{
        const {decodeArena}=await import('./arena-data.js?v=2');
        const g=window.__writes.filter(w=>w.path==='statics/s1/guides/gd' && w.data.blocks).at(-1).data;
        const url=g.blocks.find(b=>b.id==='chart').xs[0].url;
        const sc=await decodeArena(url);
        return url.startsWith('fd21:') && sc.steps[0].objects.some(o=>o.text==='隊伍集合') &&
          sc.branches[0].scenario.label==='遠離' && sc.steps.length===2;
    }""")
    ok(saved,"實際解碼模擬寫入的 fd21 資料，標題已更新、步驟和分支保留")
    ok(not errors,"編輯無 JS 錯誤 "+str(errors))
    await p.context.close()

async def main():
    async with async_playwright() as pw:
        b=await browser(pw)
        try:
            await reader(b)
            await author(b)
        finally:
            await b.close()
            print(RES)

if __name__=="__main__":
    asyncio.run(main())
