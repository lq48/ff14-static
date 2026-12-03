"""絕亞歷山大 P3（至尊亞歷山大）地板：照遊戲截圖量的比例描成簡化線條圖，風格比照 fru_p2.py
600×600，圓心 (300,300)，場地半徑 300；顏色用 xivplan 的主題變數，深淺主題都會換色
量測（截圖場地半徑 373px，換算 ×0.804）：
- 8 個紅點：正方位＋斜角，半徑 340px→273
- 外圈齒狀邊：內緣 0.84、外緣 0.95
- 左上大輪：中心 (-108,-48)、半徑 84，十字輻條
- 右上齒輪：中心 (61,-106)、半徑 50
- 右下齒輪：中心 (141,103)、外圈 74、8 根輻條、內齒輪 40
- 場中軸心：半徑 30；繞場中右下的弧帶：半徑 92，約 20°～250°
- 南邊小軸心：中心 (0,166)、半徑 14，下方半圓 56
只畫用來辨位的大形狀，彎曲的走道省略"""
import math, os
C = 300
def pt(cx, cy, r, deg):  # deg：0＝北，順時針
    a = math.radians(deg); return cx + r * math.sin(a), cy - r * math.cos(a)
def circ(cx, cy, r, cls, w=None, fill="none"):
    return f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" class="{cls}" fill="{fill}"' + (f' stroke-width="{w}"' if w else "") + "/>"
def line(x1, y1, x2, y2, cls, w):
    return f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" class="{cls}" stroke-width="{w}" stroke-linecap="round"/>'
def arc(cx, cy, r, a0, a1, cls, w):
    x0, y0 = pt(cx, cy, r, a0); x1, y1 = pt(cx, cy, r, a1); big = 1 if (a1 - a0) % 360 > 180 else 0
    return f'<path d="M{x0:.1f} {y0:.1f}A{r:.1f} {r:.1f} 0 {big} 1 {x1:.1f} {y1:.1f}" class="{cls}" fill="none" stroke-width="{w}" stroke-linecap="round"/>'
def gear(cx, cy, r, n, cls):  # 齒輪：圓＋外面一圈小齒
    s = [circ(cx, cy, r, cls, 3)]
    for i in range(n):
        x1, y1 = pt(cx, cy, r, i * 360 / n); x2, y2 = pt(cx, cy, r + 6, i * 360 / n); s.append(line(x1, y1, x2, y2, cls, 4))
    return "".join(s)
g = []
# 外圈齒狀邊（內緣、外緣兩圈，中間一格一格的齒）
g.append(circ(C, C, 252, "darkStroke", 4)); g.append(circ(C, C, 285, "darkStroke", 3))
for i in range(32):
    d = i * 360 / 32 + 360 / 64
    x1, y1 = pt(C, C, 252, d); x2, y2 = pt(C, C, 266, d); g.append(line(x1, y1, x2, y2, "darkStroke", 7))
# 左上大輪
cx, cy = C - 108, C - 48
g.append(circ(cx, cy, 84, "lineStroke", 6)); g.append(circ(cx, cy, 72, "darkStroke", 2))
for d in (0, 90):
    x1, y1 = pt(cx, cy, 72, d); x2, y2 = pt(cx, cy, 72, d + 180); g.append(line(x1, y1, x2, y2, "lineStroke", 4))
g.append(circ(cx, cy, 18, "lineStroke", 4))
for d in range(0, 360, 45):
    x, y = pt(cx, cy, 78, d); g.append(circ(x, y, 4, "lineStroke", None, "var(--xiv-colorArenaLight,#4c4034)"))
# 右上齒輪
g.append(gear(C + 61, C - 106, 44, 24, "lineStroke")); g.append(circ(C + 61, C - 106, 26, "darkStroke", 3)); g.append(circ(C + 61, C - 106, 10, "lineStroke", 3))
# 右下齒輪＋外圈輻條
cx, cy = C + 141, C + 103
g.append(circ(cx, cy, 74, "lineStroke", 5))
for d in range(0, 360, 45):
    x1, y1 = pt(cx, cy, 44, d + 22.5); x2, y2 = pt(cx, cy, 74, d + 22.5); g.append(line(x1, y1, x2, y2, "lineStroke", 3))
g.append(gear(cx, cy, 36, 22, "lineStroke")); g.append(circ(cx, cy, 10, "lineStroke", 3))
# 場中軸心＋右下弧帶
g.append(arc(C, C, 92, 20, 250, "lineStroke", 14)); g.append(arc(C, C, 92, 20, 250, "darkStroke", 2))
g.append(circ(C, C, 30, "lineStroke", 6)); g.append(circ(C, C, 16, "darkStroke", 3)); g.append(circ(C, C, 6, "lineStroke", 3))
# 南邊小軸心＋下方半圓
g.append(circ(C, C + 166, 14, "lineStroke", 4)); g.append(arc(C, C + 166, 56, 90, 270, "lineStroke", 6)); g.append(arc(C, C + 166, 44, 90, 270, "darkStroke", 2))
# 8 個紅點（顏色壓暗，只當辨位用，不要比場標搶眼）
for d in range(0, 360, 45):
    x, y = pt(C, C, 273, d); g.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="12" fill="#5a2c26" stroke="var(--xiv-colorArenaLight,#4c4034)" stroke-width="3"/>')
svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">\n'
       '<!-- 絕亞歷山大（The Epic of Alexander Ultimate）P3 地板，依遊戲截圖描繪的簡化示意線條圖。光之戰士飛地，MIT。 -->\n'
       '<style>.darkStroke{stroke:var(--xiv-colorArenaDark,#352b21)}.dark{fill:var(--xiv-colorArenaDark,#352b21)}\n'
       '.lineStroke{stroke:var(--xiv-colorArenaLight,#4c4034)}.lineFill{fill:var(--xiv-colorArenaLight,#4c4034)}</style>\n'
       '<g>' + "".join(g) + '</g>\n</svg>\n')
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "tea-p3.svg"), "w", encoding="utf-8").write(svg)
print("ok", len(svg))
