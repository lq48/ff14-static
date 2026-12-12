"""技能庫加上等級分頁（mit-lib-tc.json v1 → v2）
用法：cd _tests/data && python build_lib_tiers.py   （讀 ../../mit-lib-tc.json 和 lv70-skills.tsv，寫回 ../../mit-lib-tc.json）

資料來源
- Lv100 數值：原本的 mit-lib-tc.json（繁中工具箱，絕伊甸 Lv100）
- Lv70 數值、繁中譯名：mit.xivtc.com 絕巴哈技能表（lv70-skills.tsv；護盾量是那邊用 Lv70 屬性估的）
- 習得等級、升級等級、Lv71～100 特性：xivapi v2（Action、Trait 表，下方 LEARN／UPGRADE／TRAIT）

做法
- Lv70 就有的技能：第一頁＝習得等級起的 Lv70 數值；Lv100 數值放在它原本標的生效等級（from）；兩頁一樣就合成一頁
- Lv70 還沒學到的：唯一一頁從習得等級開始（比較低等級的副本不會出現）
- 被升級取代的前身（預警→極致防禦…）：補一個新技能，until＝升級等級
- Lv70 和 Lv100 不一樣、但 71～100 級沒有特性能解釋的：保留原本數值，列在最後讓人確認"""
import json, csv, re, copy, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
LIB = os.path.join(ROOT, "mit-lib-tc.json")
lib = json.load(open(LIB, encoding="utf-8"))
assert lib.get("v", 1) == 1 or lib.get("v") == 2
L70 = {}
for r in csv.DictReader(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "lv70-skills.tsv"), encoding="utf-8"), delimiter="\t"):
    L70[(r["job"], r["tc"])] = r

# Lv70 還沒學到的技能（xivapi Action.ClassJobLevel）
LEARN = {"極致防禦": 92, "聖盾陣": 82, "原初的勇猛": 76, "原初的血氣": 82, "戮罪": 92, "獻奉": 82, "暗影衛": 92,
         "剛玉之心": 82, "大星雲": 92, "節制": 80, "神愛撫": 100, "水流幕": 86, "禮儀之鈴": 90, "醫養": 96, "狂喜之心": 76,
         "中間學派": 80, "太陽星座": 100, "陽星合相": 96, "天宮圖": 76, "大宇宙": 90, "擢升": 86, "天星交錯": 74,
         "疾風怒濤之計": 90, "意氣軒昂之策": 96, "異想的祥光": 76, "熾天召喚": 80, "慰藉": 80, "熾天附體": 100,
         "降臨之章": 100, "顯靈之章": 100, "生命回生法": 86, "秘策": 74, "整體論": 76, "均衡預後II": 96, "泛輸血": 80,
         "魂靈風息": 90, "智慧之愛": 100, "根素": 74, "抗死": 86, "油性坦培拉塗層": 88, "即興表演結束": 80, "日光普照": 100,
         "坦培拉塗層": 10}
# 升級：升級後的技能 → (前身, 升級等級, 前身分類)
UPGRADE = {"極致防禦": ("預警", 92), "聖盾陣": ("盾陣", 82), "戮罪": ("復仇", 92), "原初的血氣": ("原初的直覺", 82),
           "暗影衛": ("暗影牆", 92), "剛玉之心": ("石之心", 82), "大星雲": ("星雲", 92), "醫養": ("醫濟", 96),
           "陽星合相": ("陽星相位", 96), "意氣軒昂之策": ("士氣高揚之策", 96), "均衡預後II": ("均衡預後", 96)}
# 前身的效果類型（Lv70 表只有數字）
PRED = {"預警": ("m", "自身減傷", "self"), "盾陣": ("m", "自身減傷", "self"), "復仇": ("m", "自身減傷", "self"),
        "原初的直覺": ("m", "自身減傷", "self"), "暗影牆": ("m", "自身減傷", "self"), "石之心": ("m", "指定減傷", "target"),
        "星雲": ("m", "自身減傷", "self"), "醫濟": ("g", "團體治療", "party"), "陽星相位": ("g", "團體治療", "party"),
        "士氣高揚之策": ("m", "團體護盾", "party"), "均衡預後": ("m", "團體護盾", "party")}
# Lv71～100 之間、在 Lv100 生效等級之前就改變的（中間頁）
MID = {"盾陣": [(74, {"dur": 6})], "先天稟賦": [(78, {"ch": 2})],
       "行吟": [(88, {"cd": 90})], "策動": [(88, {"cd": 90})], "防守之桑巴": [(88, {"cd": 90})]}
# Lv71～100 有特性會改變數值的技能（等級）：這些和 Lv70 不同是正常的
TRAIT = {"雪仇": 98, "牽制": 98, "昏亂": 98, "盾陣": 74, "干預": 82, "極光": 84, "神祝禱": 88, "神名": 98,
         "先天稟賦": 78, "展開戰術": 88, "活化": 88, "自生II": 98, "行吟": 88, "策動": 88, "防守之桑巴": 88,
         "庇護所": 78, "野戰治療陣": 78, "堅角清汁": 78, "擺脫": 76, "戰慄": 78, "泰然自若": 84, "聖光幕簾": 88,
         "鼓舞激勵之策": 85, "均衡診斷": 85}
W = {"PLD": 0}
ICON = lambda i: f"https://v2.xivapi.com/api/asset?path=ui/icon/{i[:3]}000/{i}_hr1.tex&format=png"


def num(x):
    try:
        v = float(x)
        return int(v) if v == int(v) else v
    except (TypeError, ValueError):
        return 0


def pct(x):
    v = round(float(x or 0) * 100, 1)
    return str(int(v)) if v == int(v) else str(v)


def lv70_tier(row, base):
    """Lv70 那一頁：cd／持續／次數用 Lv70 表；效果沿用 Lv100 的結構，減傷％、護盾量換成 Lv70 的"""
    t = {"lv": int(row["lv"]), "cd": num(row["cd"]), "dur": num(row["dur"])}
    if t["cd"] == 2.5 and (base or {}).get("cd") in (2, 3):  # 技能庫的 GCD 記 2（治療）或 3（護盾）秒，跟著原本的寫法
        t["cd"] = base["cd"]
    if int(row["ch"] or 1) > 1:
        t["ch"] = int(row["ch"])
    fx = copy.deepcopy((base or {}).get("fx", []))
    ph, mg = row["phys"], row["magic"]
    mits = [f for f in fx if f["k"] == "mit"]
    if mits and (float(ph or 0) or float(mg or 0)):
        if len(mits) == 1 and ph == mg:
            mits[0]["v"] = pct(ph)
        else:  # 物理／魔法不同（暗黑佈道、牽制…）：依原本兩條的順序對應
            for f in mits:
                if f.get("t") == "phys":
                    f["v"] = pct(ph)
                elif f.get("t") == "magic":
                    f["v"] = pct(mg)
            if all(f.get("t", "all") == "all" for f in mits) and len(mits) == 2:  # 原本沒標物理魔法：數值組合一樣就不動
                if sorted(float(f["v"]) for f in mits) != sorted([float(ph) * 100, float(mg) * 100]):
                    lo, hi = sorted([float(ph), float(mg)])
                    mits[0]["v"], mits[1]["v"] = pct(lo), pct(hi)
    for f in fx:
        if f["k"] == "shield":
            if row["shpct"]:
                f["v"] = pct(row["shpct"]) + "%"
            elif row["shhp"]:
                f["v"] = row["shhp"]
                f["c2"] = "約，Lv70 屬性估算"
    t["fx"] = fx
    return t


def same(a, b):
    k = lambda t: (t.get("cd"), t.get("dur"), t.get("ch", 1), json.dumps(t.get("fx", []), sort_keys=True, ensure_ascii=False))
    return k(a) == k(b)


unexplained = []
out_jobs = {}
for J, skills in lib["jobs"].items():
    out = []
    for sk in skills:
        sk = copy.deepcopy(sk)
        name = sk["name"]
        old = sorted(sk["tiers"], key=lambda t: t.get("from", 1))[-1]  # Lv100 那一頁
        from_ = int(old.get("from") or 1)
        hi = {k: v for k, v in old.items() if k not in ("lv", "from")}
        if name in UPGRADE:  # 升級後的技能：從升級等級開始，前身補在它前面
            pn, ul = UPGRADE[name]
            pr = L70.get((J, pn))
            if pr:
                cat, grp, w = PRED[pn]
                base = {"fx": [], "cd": hi.get("cd")}
                if float(pr["phys"] or 0):
                    base["fx"].append({"k": "mit", "v": pct(pr["phys"]), "w": w, "t": "all"})
                if pr["shhp"] or pr["shpct"]:
                    base["fx"].append({"k": "shield", "v": "", "w": w})
                t1 = lv70_tier(pr, base)
                ps = {"name": pn, "cat": cat, "grp": grp, "tiers": [t1], "until": ul, "img": ICON(pr["icon"])}
                if w == "target":
                    ps["tgt"] = "ally"
                for lvx, ch in MID.get(pn, []):
                    t2 = copy.deepcopy(t1)
                    t2.update(ch)
                    t2["lv"] = lvx
                    ps["tiers"].append(t2)
                out.append(ps)
            sk["tiers"] = [{"lv": ul, **hi}]
            out.append(sk)
            continue
        row = L70.get((J, name))
        if not row:  # Lv70 還沒學到
            lv = LEARN.get(name)
            if lv is None:
                unexplained.append(f"{J} {name}：Lv70 表沒有、也不在習得等級清單，維持 1 級起")
                lv = 1
            sk["tiers"] = [{"lv": lv, **hi}]
            out.append(sk)
            continue
        t1 = lv70_tier(row, hi)
        tiers = [t1]
        for lvx, ch in MID.get(name, []):
            t2 = copy.deepcopy(t1)
            t2.update(ch)
            t2["lv"] = lvx
            tiers.append(t2)
        top = {"lv": max(from_, int(row["lv"]), TRAIT.get(name, 0) if from_ <= 70 else 0), **hi}
        shield_only = not same(tiers[-1], top) and same({**tiers[-1], "fx": [{k: v for k, v in f.items() if k not in ("v", "c2")} if f["k"] == "shield" else f for f in tiers[-1]["fx"]]},
                                                         {**top, "fx": [{k: v for k, v in f.items() if k not in ("v", "c2")} if f["k"] == "shield" else f for f in top.get("fx", [])]})
        if shield_only and from_ <= 70:
            top["lv"] = 100  # 只有護盾量不同（屬性造成）：中間等級寧可估低，Lv100 才用原本的數值
        if not same(tiers[-1], top):
            if name in TRAIT or from_ > 70 or shield_only:
                if top["lv"] <= tiers[-1]["lv"]:
                    top["lv"] = tiers[-1]["lv"] + 1
                tiers.append(top)
            else:  # 71～100 沒有特性能解釋：保留原本數值
                diffs = [f"{k} {t1.get(k)}→{hi.get(k)}" for k in ("cd", "dur", "ch") if t1.get(k, 1 if k == "ch" else None) != hi.get(k, 1 if k == "ch" else None)]
                if json.dumps(t1["fx"], sort_keys=True, ensure_ascii=False) != json.dumps(hi.get("fx", []), sort_keys=True, ensure_ascii=False):
                    diffs.append("效果 " + json.dumps(t1["fx"], ensure_ascii=False) + " → " + json.dumps(hi.get("fx", []), ensure_ascii=False))
                unexplained.append(f"{J} {name}（{row['lv']} 級學會）Lv70 表和 Lv100 不同，先用原本的：" + "；".join(diffs))
                tiers = [{"lv": int(row["lv"]), **hi}]
        sk["tiers"] = tiers
        out.append(sk)
    out_jobs[J] = out

lib2 = {"type": "mit-lib", "v": 2,
        "src": "Lv100：繁中工具箱「基礎計算資料」（絕伊甸）；Lv70：mit.xivtc.com 絕巴哈技能表；習得等級、特性：xivapi v2；圖示：xivapi v2",
        "jobs": out_jobs}
json.dump(lib2, open(LIB, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
n = sum(len(v) for v in out_jobs.values())
print("技能", n, "多頁", sum(1 for v in out_jobs.values() for s in v if len(s["tiers"]) > 1), "有 until", sum(1 for v in out_jobs.values() for s in v if s.get("until")))
print("\n".join(unexplained))
