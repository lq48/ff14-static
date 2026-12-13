"""絕巴哈 P2（奈爾·神·達納斯）地板，風格比照 tea_p3.py，自己畫的簡化圖
600×600，圓心 (300,300)，場地半徑 300
- 地面：深灰褐色的碎石地（用 SVG 雜訊濾鏡做質感，不用圖檔），中間稍亮、邊緣稍暗
- 只放自己畫的圖，不放遊戲截圖"""
import os
svg = '''<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
<!-- 絕巴哈姆特（The Unending Coil of Bahamut Ultimate）P2 地板，自己畫的簡化圖。光之戰士飛地，MIT。 -->
<defs>
<filter id="rock" x="0" y="0" width="100%" height="100%">
<feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="4" seed="11" result="n"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 .13  0 0 0 0 .12  0 0 0 0 .11  0 0 0 -1.1 .75"/>
</filter>
<filter id="grit" x="0" y="0" width="100%" height="100%">
<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3" result="n"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 .62  0 0 0 0 .58  0 0 0 0 .52  0 0 0 3 -1.75"/>
</filter>
<radialGradient id="shade"><stop offset="0" stop-color="#4a443c" stop-opacity=".55"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
<clipPath id="c"><circle cx="300" cy="300" r="300"/></clipPath>
</defs>
<g clip-path="url(#c)">
<rect width="600" height="600" fill="#2e2b27"/>
<rect width="600" height="600" filter="url(#rock)"/>
<rect width="600" height="600" filter="url(#grit)" opacity=".55"/>
<rect width="600" height="600" fill="url(#shade)"/>
</g>
<circle cx="300" cy="300" r="298" fill="none" stroke="#1c1a17" stroke-width="4" stroke-opacity=".8"/>
</svg>
'''
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "ucob-p2.svg"), "w", encoding="utf-8").write(svg)
print("ok")
