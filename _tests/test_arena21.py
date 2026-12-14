"""飛地動態站位、編輯及減傷軸聯動。僅使用測試資料。"""
from lib import *

SEED="""async updated=>{
 const m=await import("./arena-data.js?v=1"),f=await import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js');
 const plan=m.blankArena(), step=structuredClone(plan.steps[0]);
 step.objects.find(o=>o.name==="MT").x=180;
 step.layers.push({type:updated?"donut":"circle",a:"MT",size:80,mode:"hit",strike15:65,color:"#bf93ff"});
 step.status=[{role:"MT",label:"雷翼",begin:0,duration:8},{role:"MT",label:"冰",begin:0,duration:1}];
 plan.steps.push(step);
 const set=(c,k,v)=>f.setDoc(f.doc(f.getFirestore(),"statics","s1",c,k),v,{merge:true});
 await set("mit","d1",{rows:{r4:{xp:[{label:"方案",url:await m.encodeArena(plan)}]}}});
 if(!updated)await set("guides","gd",{did:"d1",title:"測試",by:"u2",order:0,stage:"",createdAt:1,updatedAt:1,blocks:[{id:"link",t:"xpref",row:"r4",v:0}]});
}"""
async def main():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,_=await open_page(b,"guide.html?mock=owner&team=s1&duty=d1&g=gd",1480,930)
    p.set_default_timeout(5500)
    try:
      await p.evaluate(SEED,False)
      x=p.locator('[data-xpr="link"]')
      await x.locator('[data-xi="1"]').click()
      async def seek(q):
        return await x.evaluate("""(el,q)=>{
          const clock=el.querySelector("[data-clock]"),svg=el.querySelector(".xpv-stage svg");
          clock.value=q;clock.dispatchEvent(new Event("input",{bubbles:true}));
          const c=svg.querySelector('canvas'), data=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
          return [svg.dataset.hits,svg.querySelector('.tok[data-k="MT"]').getAttribute('transform'),data.filter((v,i)=>i%4===3&&v).length];
        }""",q)
      early=await seek(300)
      ok(await p.locator(".g-party i").count()==2,"點名時小隊顯示雙狀態")
      arrived=await seek(600)
      hit=await seek(800)
      ok(early[1]!=arrived[1]==hit[1] and early[2]==arrived[2]<hit[2] and "circle" in hit[0],"角色先到位，再產生實際圓形判定")
      ok(await p.locator(".g-party i").count()==1,"狀態到期後自動移除")
      await p.screenshot(path=OUT+"/arena-reader.png")
      await p.evaluate(SEED,True)
      await p.wait_for_timeout(500)
      await x.locator('[data-xi="1"]').click()
      ok("donut" in (await seek(850))[0] and await p.evaluate('window.__writes.filter(w=>w.path==="statics/s1/guides/gd").length===1'),"減傷軸替換機制後攻略同步，文章無額外寫入")
      await p.click('[data-a="edit"]')
      await p.click('[data-a="add"][data-t="xpnew"]')
      await p.click('#modal [data-a="xptab"][data-t="new"]')
      await p.click('#modal [data-a="xpblank"]')
      ed=p.locator("#modal .xpv-edit")
      await ed.locator('[data-group="effects"] summary').click()
      await ed.locator("[data-effect]").fill("短雷")
      await ed.locator('[data-tool="status"]').click()
      await ed.locator('[data-prop="floor"]').select_option(label="絕巴哈 P2")
      ok(await ed.locator('.flr image[href="arena/ucob-p2.svg"]').count()==1,"可切換站內地板")
      kinds=await ed.locator("[data-kind] option").evaluate_all("os=>os.map(o=>o.value)")
      for kind in kinds:
        await ed.locator("[data-kind]").select_option(kind)
        await ed.locator('[data-tool="add"]').click()
        if kind=="stack":
          await p.screenshot(path=OUT+"/arena-editor.png")
          await p.set_viewport_size(dict(width=390,height=844))
          await p.screenshot(path=OUT+"/arena-mobile.png")
          ok(await ed.evaluate("el=>el.scrollWidth<=el.clientWidth+1"),"手機編輯區不超寬")
          await p.set_viewport_size(dict(width=1480,height=930))
      await ed.locator('[data-xe="save"]').click()
      await p.click('[data-a="done"]')
      await p.wait_for_timeout(800)
      saved=await p.evaluate("""async()=>{
        const m=await import('./arena-data.js?v=1');
        const bs=window.__writes.filter(w=>w.path==="statics/s1/guides/gd").at(-1).data.blocks;
        const code=bs.find(b=>b.t==="xp").xs[0].url;
        const step=(await m.decodeArena(code)).steps[0];
        return [code.startsWith("fd21:"),step.layers.length,step.status[0].label,bs.find(b=>b.t==="xpref").row];
      }""")
      ok(saved==[True,len(kinds)+1,"短雷","r4"],"獨立圖原生儲存、各種機制與狀態可還原，減傷軸引用保留")
    finally:
      ok(not errs,"無 JS 錯誤 "+str(errs[:2]))
      await b.close()
      print(RES)
asyncio.run(main())
