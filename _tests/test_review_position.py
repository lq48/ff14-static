"""Synthetic encounter list only. Do not commit a real recording or team URL."""
from lib import *

async def main():
    async with async_playwright() as pw:
        b = await browser(pw)
        ctx, p, errors, _ = await open_page(b, "review.html?team=s1&mock=owner")
        res = await p.evaluate("""async () => {
          const M=await import('./review-position.js?v=1');
          const t=1800000000000;
          const fight=f=>({f,r:0,s:t+f*120000,d:90000,e:f===29?0:1073,ds:[]});
          const list=Array.from({length:34},(_,i)=>fight(i+1));
          const core=await import('./review-core.js?v=8');
          const valid=core.validFights({fights:list.map(p=>({...p,encounterID:p.e,startTime:p.s,endTime:p.s+p.d}))});
          const ana={pulls:valid,reps:[{c:'synthetic'}]};
          const records=list.map(p=>({ix:{epoch:p.s+300,duration:p.d-200},r:{
            duration:p.d,units:[],status:[],zones:[],actions:[],deaths:[],marker:p.f}}));
          const pack=await M.prepare(ana,records.reverse());
          const {entries,start}=pack.meta;
          const index=await M.decode(pack.rows.slice(start));
          const e=entries[28],r=await M.decode(pack.rows.slice(e.start,e.start+e.count));
          const gap=await M.prepare(ana,records.filter(x=>x.r.marker!==30));
          const clash=M.matchPulls(ana,[...records,records[0]]);
          const changed={...ana,pulls:ana.pulls.slice(1)};
          let failed=false;
          try{await M.readLog(new File(['test'],'invalid.log'),()=>{})}
          catch(e){failed=e.message.includes('團練站位')}
          return [pack.skipped,index.length,e.no,e.key,r.marker,index.at(-1).no,gap.missing,
            gap.meta.entries[28].no,clash.at(-1).ambiguous,M.compatible(pack.meta,ana),
            M.compatible(pack.meta,changed),failed];
        }""")
        ok(res[:6]==[1,33,29,"synthetic_30",30,33],"FFLogs 剔除第 29 場雜魚，重播順序與戰鬥 ID 各自保留")
        ok(res[6:8]==[[29],30],"缺少站位時保留 FFLogs 編號，不借用下一場")
        ok(res[8:11]==[True,True,False],"不猜測多重配對，重新分析後檢查報告、順序和時間")
        ok(res[11] and not errors,"解析器載入成功且拒絕錯誤格式")
        await b.close()
    print(RES)
    sys.exit(1 if RES["fail"] else 0)
asyncio.run(main())
