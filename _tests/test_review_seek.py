"""Replay transport with synthetic events, including two within one video seek tolerance."""
from lib import *

# A paused seek lands slightly late, then reports the same approximate frame again.
MOUNT = """async () => {
 const frame=document.createElement('iframe')
 frame.style='width:100%;height:860px;border:none'
 const loaded=new Promise(r=>frame.onload=r)
 frame.src='review-arena.html'
 document.body.replaceChildren(frame)
 await loaded
 const w=frame.contentWindow
 const jobs=['DRK','PLD','AST','SCH','MNK','DNC','SMN','NIN']
 const units=[...jobs,'T','N'].map((label,i)=>({label,job:label,role:'TTHHDDDDBB'[i],
    life:[],path:[[0,i,0,0]],hp:[[0,100,100]]}))
 const duration=90000,epoch=1800000000000
 const run={duration,way:{},units,reason:'test',icons:[],status:[],tethers:[],yells:[],
   deaths:[],zones:[],feed:[],partyFX:jobs.map(()=>[]),partyCast:jobs.map(()=>[]),
   actions:[10000,20000,20100,40000].map(end=>({aid:9898,start:end-1000,end,hits:[],target:-1}))}
 const ix={i:0,no:1,stage:0,duration,epoch,jobs,wind:[],loss:[],preview:run,
   strip:{life:jobs.map(()=>[]),roles:[],links:[],icons:[],buff:[],events:[]},audit:{damage:[],raid:[]}}
 const ana={pulls:[{f:1,r:0,s:epoch,d:duration,ds:[]}],reps:[{c:'synthetic'}]}
 w.YT={Player:class{
   constructor(el,opts){
     w.mock=this;this.el=el;this.cb=opts.events;this.state=2;this.sec=0;this.seeks=[]
     setTimeout(()=>this.cb.onReady(),0)
   }
   getIframe(){return this.el}
   getCurrentTime(){return this.sec}
   getPlayerState(){return this.state}
   getPlaybackRate(){return 1}
   getDuration(){return 999}
   report(state){this.state=state;this.cb.onStateChange({data:state})}
   pauseVideo(){this.report(2)}
   playVideo(){this.report(1)}
   seekTo(sec){
     this.seeks.push(sec)
     this.sec=sec+.045
     this.report(this.state)
   }
 }}
 await w.mountPosition({index:[ix],ana,scope:'test',user:'test',no:1,at:50000,
   video:{v:'testVideo01',t0:epoch-5000},fetchRun:async()=>run})
}"""

async def main():
    async with async_playwright() as pw:
        b=await browser(pw)
        ctx,p,errors,_=await open_page(b,'review.html?team=s1&mock=owner')
        await p.evaluate(MOUNT)
        f=p.frames[-1]
        async def at(ms):
            return int(await f.input_value('#range'))==ms
        async def sought(sec):
            await f.wait_for_function('s=>window.mock?.seeks.at(-1)===s',arg=sec,timeout=4000)
        await sought(55)
        await f.click('#prev')
        await sought(45)
        await f.evaluate('mock.report(2)')
        await f.click('#prev')
        await sought(25.1)
        ok(await at(20100),'影片回報晚 45ms 後仍能回到上一筆判定')
        await f.click('#prev')
        await sought(25)
        ok(await at(20000),'相隔 100ms 的判定仍可逐一選擇')
        await f.locator('#prev').press(']')
        await sought(25.1)
        ok(await at(20100),'下一個判定可反向切回')
        await f.click('#forward30')
        await sought(55.1)
        await f.evaluate("""()=>{
          for(let i=0;i<3;i++) document.querySelector('#back5').click()
        }""")
        await sought(40.1)
        ok(await at(35100) and await f.evaluate('mock.state===2'),'連按倒退 5 秒三次，影片及站位同步退 15 秒且保持暫停')
        await p.keyboard.press('Shift+ArrowLeft')
        await p.keyboard.press('ArrowRight')
        await p.keyboard.press('Comma')
        ok(await at(10000),'Shift + 左鍵退 30 秒、右鍵進 5 秒、逗號退 0.1 秒')
        await p.keyboard.press('Period')
        await f.evaluate('mock.report(2)')
        await sought(15.1)
        ok(await at(10100),'回報不會取消尚未送出的 0.1 秒微調')
        await f.click('#play')
        before=await f.evaluate("""()=>{
          const ms=+document.querySelector('#range').value
          document.querySelector('#forward5').click()
          return ms
        }""")
        await sought((before+5000+5000)/1000)  # video offset + skip
        ok(await f.evaluate('mock.state===1') and await f.get_attribute('#play','aria-label')=='暫停','播放中快轉仍維持同步播放')
        await f.click('#back30')
        await sought(5)
        ok(await f.evaluate('mock.state===1'),'倒退至開頭不會切換場次或停止播放')
        await f.click('#play')
        await f.evaluate('mock.sec=85;mock.report(2)')
        ok(await at(80000),'手動拖曳影片可更新站位')
        await p.keyboard.press('Shift+ArrowRight')
        await sought(95)
        ok(await at(90000),'超出結尾停在本場最後一刻')
        await f.click('#shutFilm')
        await p.keyboard.press('ArrowLeft')
        ok(await at(85000),'未連影片仍可使用 5 秒跳轉')
        for width in (360, 1024, 1440):
            await p.set_viewport_size({'width':width,'height':920})
            ok(await f.evaluate("""()=>[...document.querySelectorAll('.transportKeys > *')].every(b=>{
              const r=b.getBoundingClientRect()
              return r.left>=0 && r.right<=innerWidth && r.width>0 && b.scrollWidth<=b.clientWidth+1
            })"""),f'{width}px 播放按鈕不溢出')
        ok(not errors,'無腳本錯誤 '+str(errors)[:200])
        await b.close()
    print(RES)
    sys.exit(1 if RES['fail'] else 0)
asyncio.run(main())
