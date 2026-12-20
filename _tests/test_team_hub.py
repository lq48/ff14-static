# 固定團頁（作戰中心）：順序、團隊備忘錄（權限、各團獨立、空白不佔版面）、冒險準備、精簡陣容
import asyncio
from lib import *
FIXM=FIX.replace('roles:{MT:"u2",ST:"u3",H1:"u1",H2:"u4",D1:"u5",D2:"u8",D3:"u6",D4:"u7"}};',
 'roles:{MT:"u2",ST:"u3",H1:"u1",H2:"u4",D1:"u5",D2:"u8",D3:"u6",D4:"u7"},currentGoal:"完成 M6S\\n剩 2 場",leaderNote:""};')
assert FIXM!=FIX
def ok(c,m):print(("PASS " if c else "FAIL ")+m)
async def page(b,sc,url,w=1280,h=900):
    ctx=await b.new_context(viewport={"width":w,"height":h},is_mobile=w<500,has_touch=w<500);await ctx.add_init_script(FIXM);await ctx.route("**/*",route)
    p=await ctx.new_page();errs=[];p.on("pageerror",lambda e:errs.append(str(e)))
    await p.goto("http://localhost:8765/index.html?mock="+sc+"&"+url);await p.wait_for_timeout(1000);return ctx,p,errs
async def m():
    async with async_playwright() as pw:
        b=await pw.chromium.launch(**LAUNCH)
        # 一般團員（u1：團長但沒有「團隊資料」權限）
        ctx,p,errs=await page(b,"member","team=s1")
        order=await p.evaluate("[...document.querySelectorAll('#view .tm-hero,#view .tm-memo,#view .tm-prep,#view .tm-roster')].map(e=>e.className.match(/tm-\\w+/g).pop())")
        ok(order==["tm-hero","tm-memo","tm-prep","tm-roster"],"順序：團名 → 備忘錄 → 冒險準備 → 陣容 "+str(order))
        ok("8 位正選" in await p.inner_text(".tm-count"),"團名下方顯示正選人數")
        ok(await p.evaluate("getComputedStyle(document.querySelector('.memo-it p')).whiteSpace")=="pre-wrap" and "完成 M6S\n剩 2 場" in await p.inner_text(".memo-it p"),"備忘錄保留換行")
        ok(await p.evaluate("document.querySelectorAll('.memo-it').length")==1,"空的欄位不顯示")
        ok(not await p.query_selector('[data-act="memoEdit"]'),"沒有團隊資料權限：只能閱讀")
        ok(await p.is_visible(".tm-nx"),"有連結固定團的出席調查時顯示下次團練／進行中調查")
        ch=await p.evaluate("[...document.querySelectorAll('.tm-roster .slot')].map(s=>(s.querySelector('.ch')||{}).textContent||'')")
        ok("伊弗利特" in ch and not any("Satoru Gojo @ " in c and c.count("Satoru")>1 for c in ch),"沒有角色名稱時只顯示伺服器")
        ok(await p.evaluate("(()=>{const s=document.querySelector('.tm-roster .slot'),l=s.querySelector('.lab').getBoundingClientRect(),j=s.querySelector('.jb').getBoundingClientRect();return Math.abs(l.top-j.top)<8&&j.left>l.right})()"),"職責左上、職業右上")
        ok(not await p.query_selector(".tm-lock"),"一般成員看不到鎖頭")
        ok(not errs,"沒有 JS 錯誤 "+str(errs[:2]))
        await ctx.close()
        # 總團長
        ctx,p,errs=await page(b,"owner","team=s1")
        ok(await p.is_visible('.tm-top [data-act="manage"]'),"管理固定團在右上角")
        ok(await p.evaluate("document.querySelectorAll('.tm-prep .tm-lock').length")>=1,"只有團長可見的功能顯示小鎖頭")
        ok(not await p.evaluate("document.querySelector('.tm-prep [data-mod=review]').classList.contains('wip')"),"復盤紀錄已上線，不再標示建置中")
        await p.click('[data-act="memoEdit"]');await p.wait_for_timeout(150)
        await p.fill("#memoNote","下次練習前請複習攻略\n記得帶食物");await p.click('[data-act="memoSave"]');await p.wait_for_timeout(300)
        w=await p.evaluate("__writes.filter(x=>x.path.startsWith('statics/'))")
        ok(len(w)==1 and w[0]["path"]=="statics/s1" and set(w[0]["data"])=={"currentGoal","leaderNote"} and w[0]["data"]["leaderNote"]=="下次練習前請複習攻略\n記得帶食物","只寫入這一團的 currentGoal／leaderNote")
        ok(await p.evaluate("document.querySelectorAll('.memo-it').length")==2,"儲存後顯示兩個欄位")
        await p.goto("http://localhost:8765/index.html?mock=owner&team=s2");await p.wait_for_timeout(800)
        ok(not await p.query_selector(".memo-it") and await p.is_visible('.tm-memo-add [data-act="memoEdit"]'),"另一團的備忘錄不受影響；空白時管理者只看到低調的新增入口")
        ok(not errs,"沒有 JS 錯誤 "+str(errs[:2]))
        await ctx.close()
        # 手機
        ctx,p,errs=await page(b,"member","team=s1",390,844)
        ok(await p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),"手機不會橫向捲動")
        ok(await p.evaluate("getComputedStyle(document.querySelector('.roster')).gridTemplateColumns.split(' ').length")==2,"手機陣容維持兩欄")
        await b.close()
if __name__=="__main__":asyncio.run(m())
