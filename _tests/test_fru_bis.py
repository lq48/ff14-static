"""僅使用虛構固定團和測試角色，所有讀寫都由記憶體裡的 Firebase mock 接管。"""
from lib import *
import lib
from pathlib import Path
import re

tid="mock-fru"
url="index.html?team="+tid+"&mod=bis&mock="
base="statics/"+tid+"/bis/"
# 本機頁面使用專用測試團號。這個替換只發生在 Playwright 模擬回應中。
mock_page,count=re.subn(r'const FRU_TEAM="[^"]+";',f'const FRU_TEAM="{tid}";',
                       Path(REPO,"index.html").read_text(encoding="utf-8"))
assert count==1
original_route=lib.route
async def mock_route(request):
    if request.request.url.startswith("http://localhost:8765/index.html?"):
        return await request.fulfill(status=200,content_type="text/html; charset=utf-8",body=mock_page)
    return await original_route(request)
lib.route=mock_route

lib.FIX += """
(()=>{
  const {db,user}=window.__MOCK, team='statics/mock-fru', roles={};
  const self=new URLSearchParams(location.search).get('mock')==='owner'?'MT':'H2';
  db[team]={name:'BiS 測試團',modules:{bis:'all'},roles,leaders:{},targets:[]};
  // D3 特意使用已有範例的職業，確認自動填入時仍會跳過這個位置。
  for(const [slot,job] of Object.entries({MT:'PLD',ST:'DRK',H1:'WHM',H2:'SCH',D1:'MNK',D2:'RDM',D3:'PCT',D4:'PCT',coach:'GNB'})){
    const uid=slot===self?user.uid:'mock-'+slot;
    if(slot!=='coach')roles[slot]=uid;
    db['users/'+uid]={...db['users/'+uid],nick:'測試'+slot,job};
    db[team+'/members/'+uid]={status:'active',perms:{bis:'own'},job,coach:slot==='coach'};
  }
  db[team+'/bisTiers/t2']={name:'次重量級',floors:['M5S','M6S','M7S','M8S'],createdAt:2};
  db[team+'/bis/t2__'+roles.MT]={tier:'t2',uid:roles.MT,final:{weapon:{name:'次重量級武器',src:'raid',st:'got'}}};
  db[team+'/bis/fru735__'+roles.ST]={tier:'fru735',uid:roles.ST,final:{weapon:{name:'舊武器 <b>測試</b>',src:'raid',st:'got'}}};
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
        owner=await p.evaluate("__MOCK.user.uid")
        ok(await p.locator("[data-fr-member] > option").count()==8 and not await p.locator('[data-fr-member] option[value="mock-coach"]').count(),"八名團員，排除教官")
        ok(await p.locator("[data-fr-member] optgroup option").count()==7,"七種職業範例可獨立預覽")
        for code,gcd,food,weapon,stats in [
            ("DRK","2.50","46003","47879",{"暴擊":5,"直擊":15}),
            ("WHM","2.50","46003","47874",{"暴擊":9,"直擊":7,"信念":2}),
            ("SCH","2.40","46007","43109",{"暴擊":10,"詠唱速度":10}),
            ("MNK","1.94","46002","47870",{"暴擊":11,"信念":5,"技能速度":3,"直擊":1}),
            ("RDM","2.50","46003","43115",{"暴擊":7,"信念":10,"直擊":5}),
            ("PCT","2.50","46003","47889",{"暴擊":7,"信念":10,"直擊":3}),
        ]:
            await p.select_option("[data-fr-member]","preview/"+code)
            link=await p.get_attribute(".fr-foot a","href")
            ok("job="+code in link and "tg="+gcd in link and "food="+food in link and "set=1.0."+weapon in link,code+" 配裝連結、武器、GCD 與食物")
            gems=await p.locator(".fr-foot .fr-gem").all_text_contents()
            ok(sorted(gems)==sorted(f"{s} ×{n}" for s,n in stats.items()),code+" 魔晶石合計")
            ok(await p.locator(".fr-row").count()==12 and await p.locator("[data-fr-got]:enabled").count()==0,code+" 範例唯讀，無盾牌")
        for slot,word in [("ST","霧憶禦敵角盔"),("H1","幻影手杖"),("H2","烤乳酪莫雷特"),("D1","甜瑪黛茶"),("D2","黑馬冠軍花劍"),("D4","幻影平筆")]:
            await p.select_option("[data-fr-member]","mock-"+slot)
            ok(word in await p.inner_text(".fr-table"),"依固定團職業套用 "+word)
        await p.select_option("[data-fr-member]","mock-D3")
        ok(not await p.locator(".fr-table .fr-gem,.fr-foot a").count() and await p.locator("[data-fr-got]:enabled").count()==0,"D3 預設留白")
        await p.select_option("[data-fr-member]","mock-H2")
        ok("M5S" in await p.inner_text('[data-fr-row="ring1"]') and "M1S" in await p.inner_text('[data-fr-row="ring2"]'),"兩枚治癒戒指分屬不同期別")
        await p.click('[data-fr-detail="ring1"]')
        ok("第1頁次重量級斷章 ×3" in await p.inner_text(".fr-dialog"),"次重量級戒指兌換資訊")
        await p.click("[data-fr-close]")
        await p.click('[data-bistab="manual"]')
        ok("戒指、戒指" not in await p.inner_text(".bsum") and "戒指" in await p.inner_text(".bsum"),"M1S 缺件只統計黑馬冠軍戒指")
        await p.click('[data-bistab="mine"]')
        await p.select_option("[data-fr-member]",owner)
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
        record=await p.evaluate("path=>window.__MOCK.db[path]",base+"fru735__"+owner)
        ok(record['final']['body']['st']=='aug' and record['final']['shield']['st']=='got',"強化、盾牌欄位正確")
        await p.check("[data-fr-missing]")
        ok(await p.locator(".fr-row").count()==10,"只看未取得")
        await p.select_option("[data-fr-filter]","meso")
        ok(await p.locator(".fr-row").count()==3,"依迷宮篩選")
        await p.click('[data-bistab="routes"]')
        ok(await p.locator(".fr-groups .fr-line").count()==3,"取得途徑沿用篩選")
        await p.click('[data-bistab="all"]')
        ok("盾牌✓" in await p.inner_text(f'[data-bisgo="{owner}"].bcard'),"全團總表可看盾牌")
        await p.click('[data-bisgo="mock-ST"].bcard')
        ok(not await p.is_checked("[data-fr-missing]") and not await p.input_value("[data-fr-filter]"),"從全團總表切換成員時清除舊篩選")
        ok("舊武器 <b>測試</b>" in await p.inner_text(".fr-table"),"保留並跳脫手填文字")
        await p.select_option("[data-bistier]","t2")
        ok(await p.locator(".fr-panel").count()==0 and await p.input_value('[data-bisname="weapon"]')=="次重量級武器","其他期別仍用原有配裝介面")
        await check_page(p,errs)
        await ctx.close()

        ctx,p,errs,_=await open_page(b,url+"member",375,812,dark=True)
        p.set_default_timeout(5000)
        await p.wait_for_selector(".fr-row")
        member=await p.evaluate("__MOCK.user.uid")
        ok("烤乳酪莫雷特" in await p.inner_text(".fr-table") and await p.input_value("[data-fr-member]")==member,"登入後預設本人學者配裝")
        await p.screenshot(path=OUT+"/fru-sch-mobile.png")
        await p.select_option("[data-fr-member]","mock-MT")
        ok(await p.is_disabled('[data-fr-got="weapon"]'),"一般團員不可勾選其他人的裝備")
        await p.screenshot(path=OUT+"/fru-mobile.png")
        await check_page(p,errs)
        await p.click('[data-fr-self]')
        ok(await p.locator('[data-fr-row="shield"]').count()==0,"學者不顯示盾牌")
        await p.click('[data-fr-detail="weapon"]')
        await p.click(".fr-change summary")
        await p.select_option("[data-fr-item]","43109")
        await p.select_option(".fr-sockets select:first-child","CRT")
        await p.click("[data-fr-save]")
        await p.wait_for_selector('[data-fr-row="weapon"] .fr-gem')
        await p.check('[data-fr-got="weapon"]')
        await p.wait_for_selector('[data-fr-row="weapon"].fr-done')
        await p.click('[data-fr-import]')
        urlbox=p.locator(".fr-dialog textarea")
        await p.click("[data-fr-preset]")
        ok("job=SCH" in await urlbox.input_value() and "tg=2.40" in await urlbox.input_value(),"可重新套用學者範例")
        await urlbox.fill("https://bis.xivtc.com/?job=DNC&duty=M8S")
        await p.click("[data-fr-apply]")
        ok("FRU" in await p.inner_text(".fr-error"),"擋下其他副本連結")
        await urlbox.fill(await p.get_attribute(".fr-foot a","href"))
        await p.click("[data-fr-apply]")
        await p.click("[data-fr-apply]")
        await p.wait_for_selector(".fr-dialog",state="detached")
        ok(await p.is_checked('[data-fr-got="weapon"]'),"匯入相同裝備保留進度")
        writes=await p.evaluate("__writes.filter(x=>x.path.includes('/bis'))")
        ok(writes and all(w["path"]==base+"fru735__"+member for w in writes),"只寫本人這一期的裝備")
        await check_page(p,errs)
        await ctx.close()
        await b.close()
    print(RES)
asyncio.run(run())
