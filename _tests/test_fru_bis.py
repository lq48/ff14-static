"""指定絕伊甸固定團。所有讀寫都由飛地既有的 Firebase mock 接管。"""
from lib import *
import lib

tid="t69YnvuCgp076yhqyegA"
url="index.html?team="+tid+"&mod=bis&mock="
base="statics/"+tid+"/bis/"
lib.FIX += """
(()=>{
  const db=window.__MOCK.db, team='statics/t69YnvuCgp076yhqyegA';
  db[team]={...db['statics/s2'],modules:{bis:'all'},roles:{MT:'u2',ST:'u3',H1:'u1'}};
  for (const uid of ['u1','u2','u3','u4'])db[team+'/members/'+uid]={status:'active',perms:{bis:'own'},coach:uid==='u4'};
  db[team+'/bisTiers/t2']={name:'次重量級',floors:['M5S','M6S','M7S','M8S'],createdAt:2};
  db[team+'/bis/t2__u2']={tier:'t2',uid:'u2',final:{weapon:{name:'次重量級武器',src:'raid',st:'got'}}};
  db[team+'/bis/fru735__u3']={tier:'fru735',uid:'u3',final:{weapon:{name:'舊武器 <b>測試</b>',src:'raid',st:'got'}}};
})();
"""

async def check_page(p,errs):
    ok(await p.evaluate("document.documentElement.scrollWidth<=innerWidth"),"手機／桌機沒有水平溢位")
    ok(not errs,"沒有 JS 錯誤 "+str(errs[:1]))

async def run():
    async with async_playwright() as pw:
        b=await browser(pw)
        ctx,p,errs,_=await open_page(b,url+"owner",1280,960)
        p.set_default_timeout(5000)
        await p.wait_for_selector(".fr-table")
        ok(await p.locator(".fr-row").count()==13,"騎士有盾牌、兩枚戒指、食物")
        ok("黑馬冠軍之劍" in await p.inner_text(".fr-table"),"顯示騎士預設裝備")
        ok(await p.locator("[data-fr-member] option").count()==4,"只有正式團員與範例，排除教官")
        ok(await p.evaluate("!__writes.some(x=>x.path.includes('/bis'))"),"開啟預設配裝不會寫入資料")
        await p.screenshot(path=OUT+"/fru-desktop.png",full_page=True)
        await check_page(p,errs)
        await p.click('[data-fr-detail="body"]')
        ok("界雷強化纖維" in await p.inner_text(".fr-dialog"),"有對應強化素材")
        await p.screenshot(path=OUT+"/fru-detail.png")
        await p.click("[data-fr-part]")
        await p.wait_for_selector(".fr-part")
        await p.check('[data-fr-got="body"]')
        await p.wait_for_selector(".fr-part",state="detached")
        await p.check('[data-fr-got="shield"]')
        await p.wait_for_selector('[data-fr-row="shield"].fr-done')
        await p.check('[data-fr-got="food"]')
        await p.wait_for_selector('[data-fr-row="food"].fr-done')
        ok(await p.inner_text(".fr-progress b")=="2","食物排除、盾牌計入個人裝備進度")
        record=await p.evaluate("window.__MOCK.db['"+base+"fru735__u2']")
        ok(record['final']['body']['st']=='aug' and record['final']['shield']['st']=='got',"強化、盾牌欄位正確")
        await p.check("[data-fr-missing]")
        ok(await p.locator(".fr-row").count()==10,"只看未取得")
        await p.select_option("[data-fr-filter]","meso")
        ok(await p.locator(".fr-row").count()==3,"依迷宮篩選")
        await p.click('[data-bistab="routes"]')
        ok(await p.locator(".fr-groups .fr-line").count()==3,"取得途徑沿用篩選")
        await p.click('[data-bistab="all"]')
        ok("盾牌✓" in await p.inner_text('[data-bisgo="u2"].bcard'),"全團總表可看盾牌")
        await p.click('[data-bisgo="u3"].bcard')
        ok(not await p.is_checked("[data-fr-missing]") and not await p.input_value("[data-fr-filter]"),"從全團總表切換成員時清除舊篩選")
        ok("舊武器 <b>測試</b>" in await p.inner_text(".fr-table"),"保留並跳脫手填文字")
        await p.select_option("[data-bistier]","t2")
        ok(await p.locator(".fr-panel").count()==0 and await p.input_value('[data-bisname="weapon"]')=="次重量級武器","其他期別仍用原有配裝介面")
        await check_page(p,errs)
        await ctx.close()

        ctx,p,errs,_=await open_page(b,url+"member",375,812,dark=True)
        p.set_default_timeout(5000)
        await p.wait_for_selector(".fr-row")
        ok(await p.is_disabled('[data-fr-got="weapon"]'),"一般團員不可勾選其他人的裝備")
        await p.screenshot(path=OUT+"/fru-mobile.png")
        await check_page(p,errs)
        await p.click('[data-fr-self]')
        ok(await p.locator('[data-fr-row="shield"]').count()==0,"學者不顯示盾牌")
        await p.click('[data-fr-detail="weapon"]')
        await p.select_option("[data-fr-item]",index=1)
        await p.select_option(".fr-sockets select:first-child","CRT")
        await p.click("[data-fr-save]")
        await p.wait_for_selector('[data-fr-row="weapon"] .fr-gem')
        await p.check('[data-fr-got="weapon"]')
        await p.wait_for_selector('[data-fr-row="weapon"].fr-done')
        await p.click('[data-fr-import]')
        urlbox=p.locator(".fr-dialog textarea")
        await urlbox.fill("https://bis.xivtc.com/?job=DNC&duty=M8S")
        await p.click("[data-fr-apply]")
        ok("FRU" in await p.inner_text(".fr-error"),"擋下其他副本連結")
        await urlbox.fill(await p.get_attribute(".fr-foot a","href"))
        await p.click("[data-fr-apply]")
        await p.click("[data-fr-apply]")
        await p.wait_for_selector(".fr-dialog",state="detached")
        ok(await p.is_checked('[data-fr-got="weapon"]'),"匯入相同裝備保留進度")
        writes=await p.evaluate("__writes.filter(x=>x.path.includes('/bis'))")
        ok(writes and all(w["path"]==base+"fru735__u1" for w in writes),"只寫本人這一期的裝備")
        await check_page(p,errs)
        await ctx.close()
        await b.close()
    print(RES)
asyncio.run(run())
