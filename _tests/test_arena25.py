"""三補版本 P2 兩節共用同一條演練時間軸。只使用模擬資料庫。"""
from lib import *

async def main():
 async with async_playwright() as pw:
  b=await browser(pw)
  ctx=await b.new_context(viewport={"width":1440,"height":900})
  await ctx.add_init_script(FIX+"""
    const db=window.__MOCK.db;
    db["statics/s1"].comp="233";
    db["mitDuties/ucob"]={name:"絕巴哈姆特",stages:[{name:"P2 奈爾",id:"p2",rows:[]}]};
    db["statics/s1/guides/g1"]={did:"ucob",by:"u2",title:"P2",order:0,stage:"p2",blocks:[
     {id:"aa",t:"h",text:"第一段 台詞一"},{id:"a1",t:"p",text:"先讀台詞"},
     {id:"bb",t:"h",text:"第二段 第二次火球"},{id:"b1",t:"p",text:"火球"}]};
  """)
  await ctx.route("**/*",route)
  p=await ctx.new_page()
  p.set_default_timeout(5500)
  errors=[]
  p.on("pageerror",lambda e:errors.append(str(e)))
  try:
   await p.goto("http://localhost:8765/guide.html?mock=owner&team=s1&duty=ucob&g=g1&run=nael1#b-aa")
   await p.wait_for_selector('dialog.na-app[open]')
   writes=await p.evaluate('window.__writes.length')
   ok(await p.locator(".g-nael").count()==2,"兩個段落都有校對入口")
   ok(await p.locator('.g-mast').evaluate('e=>getComputedStyle(e,"::before").content')=='none',"目錄只留漸層")
   ok(await p.locator('.na-row').count()==8,"八人直排")
   ok(await p.evaluate("""async()=>{
    const {targeting,conditions}=await import("./arena-nael.js?v=1");
    for(let i=0;i<150;i++){
      const s=targeting(true);
      const tags=(t,k)=>Object.values(conditions(s,t)).flat().filter(([name])=>name===k).length;
      if(new Set(s.ice).size!==8||s.doom[0]===s.doom[1]||s.first.length!==2||s.last.length!==2||
        s.last.includes(s.fire2)||tags(39,"冰")!==4||tags(43,"冰")||tags(43,"火")!==4||
        tags(55,"火")||tags(55,"冰")||tags(57,"火")!==1||tags(60,"雷"))return false;
    }return true
   }"""),"150 輪點名與冰火抵銷")
   async def at(t):
    return await p.locator(".na-seek").evaluate("""(el,x)=>{
     el.value=x;el.dispatchEvent(new Event('input'));
     const $=s=>document.querySelector(s),n=s=>document.querySelectorAll(s).length;
     return {hits:$('.na-board svg').dataset.hits,ice:n('.na-debuffs img[alt=冰]'),fire:n('.na-debuffs img[alt=火]'),
        doom:n('.na-debuffs img[alt=死宣]'),bolt:n('.na-debuffs img[alt=雷]'),line:n('.na-line path'),
        mt:$('[data-unit=MT]').getAttribute("transform")}
    }""",t)
   ok((await at(30))["bolt"]==2 and (await at(35))["bolt"]==0,"雷持續 5 秒")
   ok('donut' not in (await at(35.99))["hits"] and 'donut' in (await at(36))["hits"],"月環直接判定")
   ok((await at(37))['line'] and (await at(38.99))['hits']=='foe',"火線顯示，分攤不預告")
   await p.click("[data-route=iron]")
   ok((await at(38.99))['hits']=='foe' and (await at(39))['ice']==4 and 'circle' in (await at(39))['hits'],"鋼鐵分支精確到秒")
   ok((await at(41))['doom']==2 and (await at(43))['fire']==4 and (await at(43))['ice']==0,"同時放圈與吃火")
   ok((await at(44.5))['doom']==1 and (await at(47.5))['doom']==0,"短、長死宣依序解除")
   ok([(await at(t))["fire"] for t in [49,51,53,55]]==[3,2,1,0],"後四顆冰逐一消火")
   ok((await at(56.99))['line'] and not (await at(57))['line'] and (await at(57))['bolt']==2,"火線消失才分雷")
   await p.click(".na-shuffle")
   ok(await p.inner_text(".na-time")=="00:30","重抽後重播")
   await p.click(".na-sort")
   await p.click("[data-member=ST] [data-order='-1']")
   ok(await p.locator('.na-row').first.get_attribute('data-member')=='ST',"小隊可調整順序")
   await p.click(".na-exit")
   await p.locator(".g-nael").last.click()
   ok(await p.inner_text(".na-time")=="00:52","第二段直接從火連線開始")
   await p.set_viewport_size(dict(width=390,height=844))
   ok(await p.locator(".na-mini").is_visible() and await p.locator(".na-mrow").count()==8,"手機直排小隊與主列表同步")
   await p.click(".na-play")
   await p.wait_for_timeout(350)
   await p.click(".na-play")
   ok(float(await p.input_value(".na-seek"))>52,"手機可播放與暫停")
   ok(await p.locator('dialog.na-app').evaluate("el=>el.scrollWidth<=el.clientWidth+1"),"手機不溢位")
   ok(await p.evaluate("window.__writes.length")==writes,"不更動既有文章")
  finally:
   ok(not errors,"JS 錯誤 "+str(errors[:2]))
   await b.close()
   print(RES)
asyncio.run(main())
