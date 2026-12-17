"""用戰鬥時鐘檢查預兆、判定與停點。所有頁面均用模擬攻略，不需遊戲或 Firebase。"""
import asyncio
import json
import subprocess
from pathlib import Path
from lib import OUT, REPO, async_playwright, browser
from test_guide_drill import article, SRC, writes
from test_drill_generic import seek

TRANSITION = "ucob-p2-transition"
DATA = json.loads((Path(REPO)/"data/drills"/(TRANSITION+".json")).read_text(encoding="utf8"))

CHECK = r"""
import assert from "node:assert/strict";
import fs from "node:fs";
import {validateDrill,drawAssignment,resolveDrill} from "./arena-drill.js";
const load=id=>JSON.parse(fs.readFileSync("data/drills/ucob-p2-"+id+".json"));
const data=load("transition"), nael=load("nael1");
for(const d of [data,nael]){
  assert.deepEqual(validateDrill(d),[]);
  assert.equal(d.meta.floor,"ucob-p2");
}
assert(nael.effects.every(e=>!("hit" in e)));
assert.deepEqual(resolveDrill(nael,drawAssignment(nael)).pauses,nael.text.map(r=>r.time));
function reject(change,key){
  const d=structuredClone(data);
  change(d);
  assert(validateDrill(d).some(e=>e.includes(key)),key);
}
for(const bad of [true,false,0,"instant",null]) reject(d=>d.effects.find(e=>e.type==="fan").hit=bad,"hit");
reject(d=>d.effects[0].hit="end","hit");
reject(d=>d.meta.floor="../other","floor");
for(const bad of [-1,1,true,"0.5",null]) reject(d=>d.text[0].pause=bad,"pause");
reject(d=>d.text.at(-1).pause=19,"pause");
reject(d=>d.text.find(r=>r.when?.order==="intercard").pause=6,"pause");
const sample=structuredClone(data);
sample.text.find(r=>r.when?.order==="cardinal").pause=5.8;
assert.deepEqual(validateDrill(sample),[]);
assert.deepEqual(resolveDrill(sample,drawAssignment(sample)).pauses,[0,5.8,6,9,12,14,18]);
console.log("PASS hit 僅接受 start/end，pause 檢查依情境的段落上下界，舊資料照文字時間暫停");

let seed=121;
const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const samples=Array.from({length:200},()=>drawAssignment(data,{fixed:false,rng}));
for(const order of ["cardinal","intercard"]){
  for(const a of samples){
    const m=resolveDrill(data,{...a,options:{order}});
    assert.deepEqual(m.pauses,[0,4,6,9,12,14,18]);
    assert(m.pauses.every((v,i)=>!i||v-m.pauses[i-1]>=1.5));
    for(const t of [6,9,12]){
      const at=m.moves.findLastIndex(([time])=>time<=t-.3);
      const p=m.moves[at][1];
      // 從判定前 0.3 秒所在的插值段到判定為止，兩端必須完全重合。
      for(let i=at;m.moves[i][0]<t;i++)assert.deepEqual(m.moves[i+1][1],p);
      if(t!==12){
        const fans=m.overlays.filter(e=>e.type==="fan"&&e.time+e.duration===t);
        assert.equal(fans.length,8);
        for(const f of fans){
          assert.equal(f.hit,"end");
          for(const [x,y] of Object.values(p)){
            const dir=Math.atan2(x-f.at[0],y-f.at[1])*180/Math.PI;
            assert(Math.abs((dir-f.dir+900)%360-180)>f.angle/2);
          }
        }
      }
      const circles=m.effects.filter(e=>e.time===t);
      const targets=t===12?["MT"]:Array.from({length:4},(_,i)=>a.ids["隕石"+(i+(t===6?1:5))]);
      const actual=circles.map(({hit,layer:c})=>{
        assert.equal(hit,"start");
        const inside=data.roles.filter(k=>Math.hypot(p[k][0]-c.x,p[k][1]-c.y)<=c.size);
        assert.equal(inside.length,1);
        return inside[0];
      });
      assert.deepEqual(actual.sort(),targets.sort());
    }
  }
  console.log("PASS",order,"200 組的間距、提前定位、扇形安全、隕石單吃、月華衝只中 MT");
}
"""

async def capture(p, name):
    await p.mouse.move(0, 0)
    await p.evaluate("document.fonts.ready")
    await p.screenshot(path=f"{OUT}/rhythm-{name}.jpg", quality=94)


async def visible(p, mobile=False):
    # 同時檢查視窗及所有會裁切內容的祖先，避免只驗證元素有尺寸。
    await p.evaluate("""async()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))""")
    details = await p.evaluate("""mobile=>{
      const root=document.querySelector(".na-app");
      const call=root.querySelector(".na-call");
      if(!call.closest(mobile?".na-board":".na-step:has([aria-current=step])"))return "說明位置";
      if(root.offsetHeight>innerHeight || document.documentElement.scrollWidth>innerWidth)return "整體尺寸";
      for(const sel of [".na-board",".na-control",".na-practice",".na-call",".na-call>div"]){
        const e=root.querySelector(sel),r=e.getBoundingClientRect();
        const top=root.matches("dialog")?0:parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
        if(!r.width || r.top<top || r.bottom>innerHeight || r.left<0 || r.right>innerWidth ||
           e.scrollWidth>e.clientWidth+1 || e.scrollHeight>e.clientHeight+1)return [sel,r.toJSON(),e.scrollHeight];
        for(let a=e.parentElement;a!==document.body;a=a.parentElement){
          if(getComputedStyle(a).overflowY==="visible")continue;
          const box=a.getBoundingClientRect();
          if(r.top<box.top-1||r.bottom>box.bottom+1)return [sel,a.className,box.toJSON(),r.toJSON()];
        }
      }
    }""", mobile)
    assert not details, details


async def page_for(b, src, **extra):
    p, _, errors = await article(b, [
        dict(t="h", id="section", text="轉場" if src==TRANSITION else "台詞一"),
        dict(t="drill", id="trial", src=src, cap="觀察預兆，確認站位。", **extra),
        dict(t="p", id="after", text="練習後可重新抽點名。")
    ], member=True)
    await p.set_viewport_size(dict(width=1366,height=768))
    await p.wait_for_selector(".na-inline .na-play")
    await p.click(".g-drill-hint button")
    return p, errors


async def transition(b):
    p, errors = await page_for(b, TRANSITION)
    assert await p.locator('[data-floor="ucob-p2"]').count()==1
    marks = await p.inner_html(".na-marks")
    for t in [0,4,5.99,6,6.15,6.3,8,9,9.3,12,12.3,14,18]:
        await seek(p,t)
        assert await p.inner_html(".na-marks")==marks
        assert await p.locator('[data-hit-flash=fan]').count()==(8 if t in (6,6.15,9) else 0)
        assert await p.locator('[data-hit-flash=circle]').count()==(4 if t in (6,6.15,9) else 1 if t==12 else 0)
        if t in (4,6,9,12,18):
            await visible(p)
        if t==4:
            warning = p.locator('[data-shape=fan]').first
            alpha = float(await warning.get_attribute("fill-opacity"))
            assert 0 < alpha < .42 and await warning.get_attribute("stroke")=="#ffdb4a"
            await capture(p,"warning")
        if t==6:
            flash=p.locator('[data-hit-flash=fan]').first
            assert await flash.get_attribute("stroke")=="white"
            assert float(await flash.get_attribute("fill-opacity"))>alpha
            await capture(p,"impact")
        if t==6.15:
            assert 0 < float(await flash.get_attribute("opacity")) < 1
        if t==18:
            await capture(p,"transition")
    await seek(p,6)
    await p.click(".na-full")
    await p.wait_for_selector("dialog[open] .na-call")
    await visible(p)
    await p.click(".na-exit")
    await p.wait_for_selector(".na-inline .na-play")
    await p.set_viewport_size(dict(width=390,height=844))
    await p.click(".g-drill-hint button")
    for t in [0,4,6,8,9,12,14,18]:
        await seek(p,t)
        await visible(p,True)
        if t==6:
            await capture(p,"mobile")
    await p.click(".na-full")
    await p.wait_for_selector("dialog[open] .na-call")
    await visible(p,True)
    assert not errors and not await writes(p), errors
    await p.context.close()
    print("PASS 預兆與白框閃光、固定場標、1366×768 同屏與 390px 字幕，含全螢幕")


async def custom(b):
    data = dict(DATA)
    data["text"] = [dict(time=0,lines=["開始","起點",""]),
                    dict(time=.1,pause=False,lines=["移動","略過停點",""]),
                    dict(time=.2,pause=.7,lines=["定位","延後暫停",""]),
                    dict(time=1,lines=["判定","正常暫停",""])]
    shapes = [dict(type="rect", w=80, h=100, rot=0), dict(type="fan", dir=0, angle=60, size=100),
              dict(type="circle", size=100), dict(type="donut", size=100, inside=40)]
    data["effects"] = [dict(shape, at="@4", time=t, duration=1, color="#f29752", alpha=40, **attr)
                       for t,attr in [(1,dict(hit="end")),(3,dict(hit="start")),(5,{})] for shape in shapes]
    p, errors = await page_for(b, TRANSITION, data=json.dumps(data,ensure_ascii=False))
    for at in [.7,1]:
        await p.click(".na-play")
        await p.wait_for_selector('.na-play[aria-label="播放"]')
        assert float(await p.input_value(".na-seek"))==at
    for t, flashes in [(1.99,0),(2,4),(2.29,4),(2.3,0),(2.99,0),(3,4),(3.29,4),(3.3,0),(5,0),(6,0)]:
        await seek(p,t)
        assert await p.locator("[data-hit-flash]").count()==flashes
        if flashes:
            assert set(await p.locator("[data-hit-flash]").evaluate_all("a=>a.map(e=>e.dataset.hitFlash)"))=={x["type"] for x in shapes}
        if t==1.99:
            assert await p.locator("[data-shape]").count()==4
        if t==3.3:
            assert not await p.locator("[data-shape]").count()
    assert not errors and not await writes(p),errors
    await p.context.close()
    print("PASS 播放中略過 false、改停 0.7 秒、預設停 1 秒，四種形狀兩種閃光均持續 0.3 秒，未指定不閃")


async def marks(b):
    p, errors = await page_for(b,SRC,start=33.6)
    assert await p.locator('[data-floor="ucob-p2"]').count()==1
    await visible(p)
    await capture(p,"nael")
    await seek(p,39)
    assert not await p.locator("[data-hit-flash]").count()
    drill = await p.locator(".na-marks .waymark").evaluate_all("a=>a.map(e=>e.outerHTML)")
    assert len(drill)==7
    code = await p.evaluate("""async()=>{
      const {blankArena,encodeArena}=await import('./arena-data.js');
      return encodeArena(blankArena());
    }""")
    assert not errors, errors
    await p.context.close()
    p, _, errors = await article(b,[dict(t="h",id="standard",text="場標及基本站位"),
                                    dict(t="xp",id="map",url=code)],member=True)
    await p.set_viewport_size(dict(width=1366,height=960))
    await p.wait_for_selector(".xpv .xm")
    ordinary = await p.locator(".xm .waymark").evaluate_all("a=>a.map(e=>e.outerHTML)")
    assert len(ordinary)==8 and set(drill).issubset(ordinary)
    colors = dict(zip("ABCD1234",["#ff646e","#ffdf59","#58bbff","#cc88ff"]*2))
    for m in await p.locator(".xm").all():
        name = await m.locator("text.gl").text_content()
        assert await m.locator(".waymark").get_attribute("color")==colors[name]
        assert await m.locator(".waymark " + ("rect" if name.isdigit() else "circle")).count()==1
        assert await m.locator(":scope > circle").get_attribute("r")=="17"
        assert await m.get_attribute("data-oid")
    for file in ("arena-player.js","arena-nael.js"):
        js=(Path(REPO)/file).read_text(encoding="utf8")
        assert 'from "./arena-marks.js?' in js and "waymarkSVG(" in js
    await p.locator(".xpv-stage").scroll_into_view_if_needed()
    await p.locator(".xpv-stage").screenshot(path=f"{OUT}/rhythm-marks.jpg",quality=95)
    assert not errors and not await writes(p),errors
    await p.context.close()
    print("PASS 台詞一共用 P2 場地，場標共用繪圖、外框配色一致，保留編輯命中區")


async def check_party(p, mobile, order):
    # 檢查實際座標及祖先裁切。窄版主列表在場地下方，整頁可捲，列表本身不可捲。
    info = await p.locator(".na-sidebar").evaluate("""(side,mobile)=>{
      const box=el=>el.getBoundingClientRect();
      const inside=(r,b)=>r.left>=b.left-1 && r.right<=b.right+1 && r.top>=b.top-1 && r.bottom<=b.bottom+1;
      const rows=[...side.querySelectorAll('.na-row')], list=side.querySelector('.na-rows');
      const fits=el=>el.scrollHeight<=el.clientHeight+1 && el.scrollWidth<=el.clientWidth+1;
      const bounds=box(list);
      const clipped=[];
      for(let a=list;a;a=a.parentElement){
        if(getComputedStyle(a).overflowY!=="visible" && !inside(bounds,box(a)))clipped.push(a.className);
        if(a.matches("dialog") || (mobile && a===side))break;
      }
      const badges={};
      for(const [i,row] of rows.entries()){
        const r=box(row),label=row.querySelector('b');
        if(!inside(r,bounds)||r.left!==box(rows[0]).left||r.height<26||r.height>28||
           (i && r.top<box(rows[i-1]).bottom)||!inside(box(label),r))clipped.push(row.dataset.member);
        let right=box(label).right;
        for(const img of row.querySelectorAll('.na-debuffs img')){
          const icon=box(img),timer=img.parentElement.querySelector('em');
          if(!img.naturalWidth||icon.width<18||icon.height<18||icon.left<right||!inside(icon,r)||
             (timer && (!inside(box(timer),r)||parseFloat(getComputedStyle(timer).fontSize)<12)))clipped.push(img.alt);
          right=timer?box(timer).right:icon.right;
          (badges[row.dataset.member]??=[]).push(img.alt+(timer?.textContent??""));
        }
      }
      return {clipped,badges,order:rows.map(r=>r.querySelector('b').textContent),
              fits:[side,list,side.querySelector('.na-panel')].every(fits),
              inView:bounds.top>=0 && bounds.bottom<=innerHeight && bounds.left>=0 && bounds.right<=innerWidth,
              toggles:box(side.querySelector('.na-toggle')).height};
    }""", mobile)
    assert info["order"] == order and not info["clipped"] and info["fits"], info
    assert (mobile or info["inView"]) and 0 < info["toggles"] <= 22, info
    return info["badges"]


async def party_and_timeline(b):
    p, errors = await page_for(b, SRC, start=41)
    order = DATA["roles"].copy()
    for w,h,minimum in [(1366,768,520),(1920,1080,700),(390,844,0)]:
        await p.set_viewport_size(dict(width=w,height=h))
        await p.click(".g-drill-hint button")
        for modal in (False,True):
            if modal:
                await p.click(".na-full")
                await p.wait_for_selector("dialog[open] .na-call")
            await seek(p,41)
            await visible(p,w==390)
            await p.evaluate("Promise.all([...document.querySelectorAll('.na-debuffs img')].map(i=>i.decode()))")
            badges = await check_party(p,w==390,order)
            assert badges["D2"] == ["冰","死宣10"] and badges["H1"] == ["死宣6"], badges
            side = (await p.locator(".na-board svg").bounding_box())["width"]
            assert side >= minimum, side
            if w==1366 and not modal:
                await capture(p,"party-nael-1366")
                await p.click(".na-sort")
                await p.click('[data-member="ST"] [data-order="-1"]')
                await p.click(".na-sort")
                order[:2] = ["ST","MT"]
                assert await check_party(p,False,order) == badges
            if w==390:
                assert await p.locator(".na-mrow b").all_text_contents() == order
                assert await p.locator(".na-mtags img").evaluate_all("imgs=>imgs.every(i=>i.getBoundingClientRect().width>=18)")
            # 從尾段跳回前段，瀏覽器不得靠捲動整個側欄來顯示目前機制。
            for t in (60,33):
                await seek(p,t)
                await visible(p,w==390)
                assert await p.locator(".na-stops").evaluate("""(el,mobile)=>{
                  const s=el.getBoundingClientRect(),r=el.querySelector('[aria-current=step]').parentElement.getBoundingClientRect();
                  return mobile ? el.scrollWidth>el.clientWidth && r.left>=s.left-1 && r.right<=s.right+1 :
                    el.scrollHeight>el.clientHeight && getComputedStyle(el).overflowY==="auto" &&
                    r.top>=s.top-1 && r.bottom<=s.bottom+1;
                }""",w==390), (w,modal,t)
            badges = await check_party(p,w==390,order)
            assert badges["H2"]==["冰"] and badges["H3"]==badges["D1"]==["雷2"], badges
            if modal:
                await p.click(".na-exit")
                await p.wait_for_selector(".na-inline .na-play")
            print("PASS",w,"全螢幕" if modal else "內嵌","奈爾場地",side,"單欄八人、狀態、倒數與時間軸跟隨")
    assert not errors and not await writes(p),errors
    await p.context.close()


async def phased_layout(b):
    # 用階段卡跳到演練，不另捲播放器或頁面來補償控制列被擋住的情形。
    for src, start in [(TRANSITION,6),(SRC,41)]:
        p, _, errors = await article(b, [
            dict(t="h", id="section", text="P2 轉場" if src==TRANSITION else "台詞一", phase=True),
            dict(t="h", id="practice", text="全程練習", sub=True),
            dict(t="drill", id="trial", src=src, start=start, cap="觀察預兆，確認站位。"),
            dict(t="h", id="next", text="台詞一" if src==TRANSITION else "台詞二", phase=True),
            dict(t="p", id="after", text="練習後可重新抽點名。"*30)
        ], member=True)
        for width,height in [(1024,768),(1280,720),(1366,768)]:
            await p.set_viewport_size(dict(width=width,height=height))
            await p.wait_for_selector(".na-inline .na-play")
            await p.evaluate("document.fonts.ready")
            await p.click(".g-phase-card .g-drill-hint button")
            await p.wait_for_function("""()=>{
              const box=s=>document.querySelector(s).getBoundingClientRect();
              return Math.abs(box('.na-inline').top-box('.g-progress').bottom-16)<=1;
            }""")
            await p.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")
            info = await p.evaluate("""()=>{
              const box=s=>document.querySelector(s).getBoundingClientRect();
              const bar=box('.g-progress'),player=box('.na-inline'),wrap=box('.na-wrap');
              const field=box('.na-board>svg'),center=box('.na-center');
              const clipped=['.na-title','.na-board>svg','.na-control','.na-play','.na-seek','.na-practice'].filter(s=>{
                const r=box(s);
                return !r.width || !r.height || r.top<Math.max(bar.bottom,wrap.top) ||
                  r.bottom>Math.min(innerHeight,wrap.bottom)+.5 || r.left<wrap.left || r.right>wrap.right;
              });
              return {clipped, side:field.width, square:field.width===field.height,
                centered:Math.abs(field.left+field.right-center.left-center.right)<1,
                fits:bar.height>0 && Math.abs(bar.top-box('.sitebar').bottom)<=1 &&
                  player.top>=bar.bottom && player.bottom<=innerHeight+1 &&
                  player.left>=0 && player.right<=innerWidth && document.querySelector('.na-wrap').scrollTop===0};
            }""")
            assert info["fits"] and info["square"] and info["centered"] and not info["clipped"], (src,width,info)
            if width==1024 and src==TRANSITION:
                await capture(p,"phased-1024")
            print("PASS",src,width,height,"階段列下方場地置中、播放鍵與拉桿完整可見",info["side"])
        assert not errors and not await writes(p),errors
        await p.context.close()


async def layout(b):
    # 使用作者身分，把校對按鈕也算進標題寬度。量實際 SVG，避免只測到外框。
    p, _, errors = await article(b, [
        dict(t="h", id="section", text="轉場"),
        dict(t="drill", id="trial", src=TRANSITION, start=6, cap="觀察預兆，確認站位。"),
        dict(t="p", id="after", text="練習後可重新抽點名。")
    ])
    for width, height, minimum in [(1920,1080,700), (1366,768,520), (390,844,0)]:
        await p.set_viewport_size(dict(width=width,height=height))
        await p.wait_for_selector(".na-inline .na-play")
        await p.click(".g-drill-hint button")
        for modal in (False, True):
            if modal:
                await p.click(".na-full")
                await p.wait_for_selector("dialog[open] .na-call")
            await visible(p, width==390)
            info = await p.evaluate("""()=>{
              const root=document.querySelector('.na-app'), $=s=>root.querySelector(s);
              const box=s=>$(s).getBoundingClientRect();
              const field=box('.na-board svg'), title=box('.na-title'), player=root.getBoundingClientRect();
              const row=selectors=>[...root.querySelectorAll(selectors)].map(e=>e.getBoundingClientRect()).filter(r=>r.width);
              const single=rs=>Math.max(...rs.map(r=>r.top)) < Math.min(...rs.map(r=>r.bottom));
              const header=row('.na-title small,.na-title h2,.na-title select,.na-title .hint,[data-a=proofread],.na-exit');
              return {
                side:field.width, square:field.width===field.height, width:player.width,
                fits:root.scrollWidth<=root.clientWidth && player.height<=innerHeight,
                singleTitle:single(header) && title.height<=50 && $('.na-title').scrollWidth<=$('.na-title').clientWidth,
                singleTime:box('.na-time').height<=parseFloat(getComputedStyle($('.na-time')).lineHeight)+1,
                singleBar:single(row('.na-control>*')), seek:box('.na-seek').width,
                right:box('.na-timeline').left>=field.right && box('.na-timeline').bottom<=box('.na-panel').top,
                columns:new Set(row('.na-row').map(r=>r.left)).size,
                subtitles:box('.na-call').top<field.bottom && box('.na-call').left>=field.left &&
                  box('.na-call').right<=field.right && box('.na-timeline').top>=field.bottom
              }
            }""")
            assert info["fits"] and info["square"] and info["singleTime"], info
            assert info["columns"] == 1 and info["seek"]>=200, info
            await check_party(p, width==390, DATA["roles"])
            assert await p.inner_text(".na-time")=="00:06"
            if minimum:
                assert info["side"]>=max(minimum,.6*info["width"]), info
                assert info["singleTitle"] and info["singleBar"] and info["right"], info
                assert await p.is_visible(".na-keys") == modal
                if not modal:
                    assert await p.is_visible('.na-title [data-a="proofread"]')
                    assert await p.is_visible(".na-title .hint")
                    assert "Space" in await p.get_attribute(".na-play","title")
            else:
                assert abs(info["side"]-info["width"])<=1 and info["subtitles"], info
            if not modal:
                await capture(p, f"layout-{width}")
            else:
                await p.click(".na-exit")
                await p.wait_for_selector(".na-inline .na-play")
            print("PASS", width, "全螢幕" if modal else "內嵌", "場地", info["side"], "拉桿", info["seek"])
    await p.click(".na-fold-time")
    assert not await p.is_visible(".na-stops") and await p.is_visible(".na-board .na-call")
    await p.click(".na-fold-time")
    assert await p.is_visible(".na-stops")
    await p.click(".na-fold-party")
    assert not await p.is_visible(".na-rows")
    await p.reload()
    await p.wait_for_selector(".na-fold-party")
    assert await p.get_attribute(".na-fold-party","aria-expanded")=="false" and not await p.is_visible(".na-rows")
    await p.click(".na-fold-party")
    assert await p.is_visible(".na-rows")
    assert not errors and not await writes(p),errors
    await p.context.close()
    print("PASS 時間軸可收合，小隊收合狀態跨重新整理保留")


async def main():
    subprocess.run(["node","--input-type=module"],input=CHECK,text=True,cwd=REPO,check=True)
    async with async_playwright() as pw:
        b=await browser(pw)
        try:
            await phased_layout(b)
            await layout(b)
            await party_and_timeline(b)
            await transition(b)
            await custom(b)
            await marks(b)
        finally:
            await b.close()


if __name__=="__main__":
    asyncio.run(main())
