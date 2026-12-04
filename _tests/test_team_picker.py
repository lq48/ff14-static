import asyncio
from lib import *
# 三個固定團：s1（BiS＋減傷都開放）、s2（只開減傷）、s3（都沒開，但是成員）
FIX3=FIX.replace('["u2","u9"].forEach(k=>db["statics/s2/members/"+k]={status:"active"});','''["u2","u9","u1"].forEach(k=>db["statics/s2/members/"+k]={status:"active",perms:{bis:"own",mit:"view"}});
 db["statics/s2"].modules={mit:"all"};db["statics/s2"].roles={H1:"u1"};
 db["statics/s3"]={name:"休閒挖寶團",createdAt:3,leaders:{},modules:{},targets:[]};db["statics/s3/members/u1"]={status:"active"};''')
assert FIX3!=FIX
def ok(c,m):print(("PASS " if c else "FAIL ")+m)
async def m():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(**LAUNCH)
        for w,h in [(1280,900),(375,812)]:
            ctx=await b.new_context(viewport={"width":w,"height":h},is_mobile=w<500,has_touch=w<500);await ctx.add_init_script(FIX3);await ctx.route("**/*",route)
            p=await ctx.new_page();errs=[];p.on("pageerror",lambda e:errs.append(str(e)))
            await p.goto("http://localhost:8765/index.html?mock=member");await p.wait_for_timeout(1000)
            if w==1280:
                await p.click('[data-dd="team"]');await p.wait_for_timeout(150)
                d=await p.evaluate("""(()=>{const o={};let g='';document.querySelectorAll('#sbDrop-team a').forEach(a=>{if(a.classList.contains('g')){g=a.textContent;o[g]=[];}else if(a.classList.contains('s'))o[g].push(a.textContent);});return o})()""");print(" ",d)
                ok(list(d)==["週三零式團","絕伊甸挑戰團","休閒挖寶團"] or len(d)==3,"下拉列出我所屬的 3 個固定團")
                ok("裝備進度" in d.get("週三零式團",[]) and not any("裝備進度" in v for k,v in d.items() if k!="週三零式團"),"依權限：只有開放 BiS 的團有「裝備進度」")
                ok(sum("攻略與減傷" in v for v in d.values())==2 and "攻略與減傷" not in d.get("休閒挖寶團",[]),"依權限：2 團有「攻略與減傷」")
                await p.click('#sbDrop-team a.g:has-text("休閒挖寶團")');await p.wait_for_timeout(300)
                ok("team=s3" in p.url and await p.evaluate("localStorage.lastTeam")=="s3","選了「休閒挖寶團」就打開那一團並記住")
                await p.click('.sb-nav [data-navk="lobby"]');await p.wait_for_timeout(300)
                first=await p.evaluate("document.querySelector('#sbDrop-team a.g').textContent");ok(first.startswith("休閒挖寶團"),"上次用的排第一："+first)
                await p.click('[data-dd="team"]');await p.click('#sbDrop-team a.s[href="mit.html?team=s2"]');await p.wait_for_timeout(500)
                ok("mit.html?team=s2" in p.url,"減傷軸選「絕伊甸挑戰團」開對的團："+p.url.split("/")[-1])
                n=await p.evaluate("document.querySelectorAll('#sbDrop-team a.g').length");ok(n==3,f"其他頁面的導覽也有我的固定團（{n}）")
            else:
                await p.click('#sbMbtn');await p.wait_for_timeout(200)
                await p.screenshot(path=OUT+"/picker-375.png")
                ok(await p.evaluate("document.querySelectorAll('#sbMpanel a.g').length")==3,"手機選單也列出 3 個固定團")
                ov=await p.evaluate("document.documentElement.scrollWidth-innerWidth");ok(ov<=0,"手機版沒有水平溢位")
            ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]))
            await ctx.close()
        await b.close()
asyncio.run(m())
