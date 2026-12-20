from lib import *
import re,json,subprocess
# 減傷軸「群減模式」：減（全隊減傷）／盾（全隊護盾）／敵（對王 debuff）／輔（例外清單），其餘變淡
SRC=open(REPO+"/mit.html",encoding="utf-8").read()

# ---- 1. 分類規則：用正式技能資料（mit-lib-tc.json）在 node 裡跑 aoeKind ----
def grab(a,b):
    i=SRC.index(a);j=SRC.index(b,i);return SRC[i:j]
code=grab("function tiersOf(sk)","function sv(sk)")+grab("const AOE_AUX=","function aoeTitle(")
JS=code+"""
const lib=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));const out={};
for(const lv of [70,100]){LV=()=>lv;const o=out[lv]={};
  for(const [j,sks] of Object.entries(lib.jobs))for(const sk of sks){if(!tierAt(sk,lv))continue;o[j+"/"+sk.name]=aoeKind(sk);}}
console.log(JSON.stringify(out));"""
JS="let LV=()=>100;\n"+JS
r=subprocess.run(["node","-e",JS,REPO+"/mit-lib-tc.json"],capture_output=True,text=True)
ok(r.returncode==0,"node 執行分類 "+r.stderr[:200])
K=json.loads(r.stdout or "{}");L=K.get("100",{})
kind=lambda n:{(v or {}).get("k") for k,v in L.items() if k.split("/")[1]==n}
ok({k.split("/")[1] for k,v in L.items() if v and v["k"]=="enemy"}=={"雪仇","昏亂","牽制","武裝解除"},"目標減傷剛好是雪仇、昏亂、牽制、武裝解除")
ok(L["SGE/整體論"]["k"]=="mit" and L["SGE/整體論"]["sh"],"整體論：減傷為主，另標盾")
ok(L["DRK/暗黑佈道"]["ty"]==["物5%","魔10%"] and L["MNK/牽制"]["ty"]==["物10%","魔5%"] and L["BLM/昏亂"]["ty"]==["物5%","魔10%"],"物理／魔法數值分開列")
ok(L["SCH/異想的幻光"]["ty"]==["魔5%"] and L["RDM/抗死"]["ty"]==["魔10%"],"只減魔法的只列魔")
ok(L["PLD/雪仇"]["ty"]==["10%"] and L["BRD/行吟"]["ty"]==["15%"] and L["SGE/整體論"]["ty"]==["10%"],"全部傷害的直接寫減傷 %")
ok(L["PLD/聖光幕簾"]["ty"]==["10%"] and L["SCH/意氣軒昂之策"]["ty"]==["9.5k"],"護盾寫盾量（% 或 k）")
ok(L["SCH/展開戰術"]["ty"]==[],"輔不寫數字")
ok(kind("展開戰術")=={"aux"} and kind("秘策")=={"aux"} and kind("中間學派")=={"aux"},"展開戰術、秘策、中間學派歸「輔」")
ok(kind("擺脫")=={"shield"} and kind("降臨之章")=={"shield"} and kind("油性坦培拉塗層")=={"shield"},"全隊護盾歸「盾」")
ok(kind("武裝戍衛")=={"mit"} and kind("策動")=={"mit"} and kind("全大赦")=={"mit"},"全隊減傷歸「減」")
ok(kind("神祝禱")=={None} and kind("鼓舞激勵之策")=={None} and kind("鐵壁")=={None},"單體、自身技能不算群減")
ok(all(v is None or v["k"] in ("mit","shield","enemy","aux") for v in L.values()),"分類值都合法")
ok(any(v and v["k"]=="enemy" for k,v in K.get("70",{}).items()),"Lv70（絕巴哈）也能分類")

# ---- 2. 畫面：開關、變淡、記住設定 ----
URL="mit.html?mock=owner&team=s1&duty=d1"
async def m():
  async with async_playwright() as pw:
    b=await browser(pw)
    ctx,p,errs,calls=await open_page(b,URL,1440,900,init="localStorage.setItem('mitView','grid');");await p.wait_for_timeout(900)
    t=p.locator('[data-a="aoe"]');ok(await t.count()==1,"「只看」那排有群減模式開關")
    ok(await p.locator("#gw .adim").count()==0,"預設關閉，不會變淡")
    await t.click();await p.wait_for_timeout(300)
    ok(await p.get_attribute('[data-a="aoe"]',"aria-pressed")=="true","開關狀態 aria-pressed")
    ok(await p.locator('#gw th.sh.ak-aux').count()>=1,"展開戰術表頭標「輔」")
    ok(await p.locator('#gw th.sh.adim',has=p.locator('[title="聖盾陣"]')).count()==1,"聖盾陣（自身減傷）變淡")
    ok(await p.locator('#gw th.sh.ak .ab',has_text="輔").count()>=1,"表頭有文字小標")
    ok(await p.evaluate("localStorage.getItem('mitAoe')")=="1","開關記在這台裝置")
    await p.screenshot(path=OUT+"/A-aoe-1440.png")
    await p.reload();await p.wait_for_timeout(1200)
    ok(await p.locator('#gw .adim').count()>0,"重新整理後維持群減模式")
    await p.click('[data-a="vmode"][data-v="list"]');await p.wait_for_timeout(300)
    await p.click('[data-a="filt"][data-s="all"]');await p.wait_for_timeout(300)
    ok(await p.locator('.lsk li.adim').count()>0 and await p.locator('.lsk li.ak-aux').count()>0,"我的減傷（清單）也會套用")
    await p.click('[data-a="aoe"]');await p.wait_for_timeout(300)
    ok(await p.locator('.adim,.ak').count()==0,"關掉後恢復原樣")
    ok(errs==[],"沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    ctx,p,errs,calls=await open_page(b,URL,390,850,init="localStorage.setItem('mitAoe','1');");await p.wait_for_timeout(900)
    ok(await p.evaluate("document.documentElement.scrollWidth-innerWidth")<=0,"[390] 無水平溢位")
    ok(errs==[],"[390] 沒有 JS 錯誤 "+str(errs[:1]));await ctx.close()
    await b.close();print(RES)
asyncio.run(m())
