"""Synthetic two-phase pull. Team recordings must never go into fixtures."""
from lib import *

MOUNT = """async () => {
 const frame=document.createElement('iframe')
 frame.style='display:block;width:100%;height:920px;border:none'
 const ready=new Promise(r=>frame.onload=r)
 frame.src='review-arena.html'
 document.body.replaceChildren(frame)
 await ready
 const jobs=['DRK','PLD','AST','SCH','MNK','DNC','SMN','NIN']
 const roles=[...'TTHHDDDD']
 const life=jobs.map(()=>[])
 life[4]=[[20000,true],[25000,false],[67000,true],[73000,false],[84000,true]]
 for (const i of [0,1,2,3]) life[i]=[[80000+500*i,true]]
 const units=[...jobs,'T','N'].map((label,i)=>({label,job:label,role:roles[i]||'B',
    life:life[i]||[],path:[[0,i,0,0]],hp:[[0,100,100]]}))
 const duration=90000,epoch=1800000000000
 const loss=[20000,67000,84000].map(t=>({t,who:4,label:'MNK',aid:9899,hit:t-300}))
 const run={duration,way:{},units,reason:'重置',icons:[],status:[],tethers:[],yells:[],
   deaths:loss,zones:[],feed:[],partyFX:jobs.map(()=>[]),partyCast:jobs.map(()=>[]),
   actions:[],dragons:48000,p2:45000}
 const wind=[{ct:19000,hit:19700,w:1,owner:5,who:5,splash:[4],gaps:[1,1,1,1],near:[[0,5],[1,4]]}]
 const preview={...run,actions:[{aid:9925,target:4,hits:[2,3,4,5,6,7,1,0],end:67000}]}
 const events=[[19000,9898,-1,[]],[22000,9900,2,[2,4,5,6,7]],[24000,9900,2,[2,4,5,6,7]],
   [27000,9895,0,[0]],[28000,9901,4,[4]],[29000,9901,4,[4]],[30000,9901,4,[4]],
   [31000,9900,3,[2,3,5,6,7]]]
 const ix={i:0,no:1,stage:2,duration,epoch,jobs,wind,loss,preview,p2:45000,reason:'重置',
   strip:{life,roles,links:[],icons:[],buff:[],events},audit:{damage:[],raid:[]}}
 const ana={pulls:[{f:1,r:0,s:epoch,d:duration,pp:[0],ds:loss.map(d=>({p:0,t:d.t,a:0})),
   oc:[{t:31000,mt:'0.0',a:1},{t:84000,mt:'0.0',a:1}]}],reps:[{c:'synthetic'}],
   pl:[{j:'MNK'}],ab:['旋風','火球'],sid:[1195]}
 window.loads=0
 await frame.contentWindow.mountPosition({index:[ix],ana,scope:'test',user:'test',
   fetchRun:async()=>{window.loads++;return run}})
}"""

async def main():
    async with async_playwright() as pw:
        b=await browser(pw)
        ctx,p,errors,_=await open_page(b,'review-position.js')
        await p.evaluate(MOUNT)
        f=p.frames[-1]
        fjob='#roles button:nth-child(6)'
        await f.click(fjob)
        async def stats():
            return await f.locator('#prStats strong').all_text_contents()
        ok((await stats())[:3]==['1 場','2 次','1 次'],'保留同一人多次倒地並排除團滅後')
        ok(await f.locator('#prList summary').count()==2,'相同致死技能依 P1 和 P2 分組')
        await f.check('#prFilter')
        ok(await f.locator('#prList summary').count()==1,'只看首死')
        await f.uncheck('#personal .wipeToggle')
        ok((await stats())[1]=='3 次','取消團滅分界可查看所有倒地')
        await f.check('#personal .wipeToggle')
        await f.click('#prTabs [data-tab=mechanics]')
        ok('P2 · 火球' in await f.inner_text('#prList'),'含 P2 判定')
        await f.locator('#prList summary',has_text='P1-3').click()
        await f.wait_for_selector('#prList details[open] .pr-event')
        ok('可免分，未進' in await f.inner_text('#prList'),'五人達標，帶火者免分')
        await f.click('#prTabs [data-tab=guards]')
        await f.click('#prList summary')
        await f.wait_for_selector('#prList details[open] .pr-event')
        ok('牽制' in await f.inner_text('#prList') and await f.locator('#prList .pr-event').count()==1,'自己施放的團減依來源與時間篩選')
        ok(await p.evaluate('loads')==0,'摘要不下載完整重播')
        await f.click('#prTabs [data-tab=deaths]')
        await f.locator('#prList summary',has_text='P1').click()
        await f.wait_for_selector('#prList details[open] .pr-event')
        ok('受到波及' in await f.inner_text('#prList'),'區分旋風受波及與直接觸發')
        await f.click('#prList details[open] button')
        await f.wait_for_selector('#history')
        ok(await f.input_value('#range')=='10000','回看倒地前十秒')
        await f.click('#backHub')
        ok(await f.is_visible('#prList details[open]'),'返回首頁保留展開項目')
        await p.set_viewport_size({'width':360,'height':960})
        ok(await f.evaluate('()=>document.querySelector("#personal").scrollWidth<=innerWidth'),'小螢幕個人分析不溢出')
        await f.click('#roles button:first-child')
        ok(await f.is_visible('#metrics') and await f.is_hidden('#personal'),'全隊旋風詳情仍可用')
        ok(not errors,'無腳本錯誤 '+str(errors)[:200])
        await b.close()
    print(RES)
    sys.exit(1 if RES['fail'] else 0)
asyncio.run(main())
