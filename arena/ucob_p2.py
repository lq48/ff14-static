"""絕巴哈 P2（奈爾·神·達納斯）地板：依遊戲截圖（側面俯瞰）想像的俯視簡化圖，風格比照 tea_p3.py
600×600，圓心 (300,300)，場地半徑 300
- 地面：紅褐色岩地，畫幾圈深色的同心紋路和放射狀裂紋，只當質感，不搶場標
- 外圈：紫色的能量結界（遊戲裡是一圈發光的紫色屏障）
只放自己畫的線條圖，不放遊戲截圖"""
import math, os, random
C = 300
def pt(r, deg):  # deg：0＝北，順時針
    a = math.radians(deg); return C + r * math.sin(a), C - r * math.cos(a)
g = []
g.append(f'<circle cx="{C}" cy="{C}" r="300" fill="#4d2f2a"/>')
g.append(f'<circle cx="{C}" cy="{C}" r="300" fill="url(#shade)"/>')
for r, w in ((236, 3), (168, 2), (96, 2)):
    g.append(f'<circle cx="{C}" cy="{C}" r="{r}" fill="none" stroke="#3b2320" stroke-width="{w}" stroke-opacity=".7"/>')
random.seed(7)
for i in range(16):  # 放射狀裂紋：每條三段折線
    d = i * 22.5 + random.uniform(-6, 6); r0 = random.uniform(110, 170)
    pts = [pt(r0, d)]
    for k in range(3):
        r0 += random.uniform(28, 44); pts.append(pt(r0, d + random.uniform(-5, 5)))
    g.append('<polyline points="' + " ".join(f"{x:.1f},{y:.1f}" for x, y in pts) + '" fill="none" stroke="#3b2320" stroke-width="2" stroke-opacity=".55" stroke-linecap="round"/>')
g.append(f'<circle cx="{C}" cy="{C}" r="291" fill="none" stroke="#6d4fb8" stroke-width="12" stroke-opacity=".85"/>')
g.append(f'<circle cx="{C}" cy="{C}" r="283" fill="none" stroke="#b79cf2" stroke-width="2" stroke-opacity=".7"/>')
g.append(f'<circle cx="{C}" cy="{C}" r="297" fill="none" stroke="#d9c8ff" stroke-width="1.5" stroke-opacity=".5"/>')
svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">\n'
       '<!-- 絕巴哈姆特（The Unending Coil of Bahamut Ultimate）P2 地板，依遊戲截圖想像的俯視簡化圖。光之戰士飛地，MIT。 -->\n'
       '<defs><radialGradient id="shade"><stop offset="0" stop-color="#6a4038" stop-opacity=".55"/><stop offset=".75" stop-color="#4d2f2a" stop-opacity="0"/><stop offset="1" stop-color="#2a1715" stop-opacity=".6"/></radialGradient></defs>\n'
       '<g>' + "".join(g) + '</g>\n</svg>\n')
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "ucob-p2.svg"), "w", encoding="utf-8").write(svg)
print("ok", len(svg))
