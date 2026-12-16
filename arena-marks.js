// 場標以原點為中心，外徑 34。座標、編輯用的命中區與識別碼留給呼叫端。
const colors = ["#ff646e", "#ffdf59", "#58bbff", "#cc88ff"];
export function waymarkSVG(name, fallback) {
  const index = "ABCD1234".indexOf(name);
  const standard = name.length === 1 && index >= 0;
  const color = standard ? colors[index % 4] : fallback;
  const label = name.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const frame = index < 4 ? '<circle r="16"/>' : '<rect x="-16" y="-16" width="32" height="32" rx="1"/>';
  return `<g class="waymark" pointer-events="none" color="${color}" style="filter:drop-shadow(0 0 3px currentColor)">
    ${standard?`<g stroke="currentColor" stroke-width="2" fill="#12111b" fill-opacity=".64">${frame}</g>`:""}
    <g font-family="system-ui,sans-serif" font-size="26" font-weight="750" text-anchor="middle">
      <text class="gl" y="9" fill="none" stroke="currentColor" stroke-width="4" stroke-opacity=".42">${label}</text>
      <text y="9" fill="currentColor" stroke="#fff" stroke-width=".65" stroke-opacity=".82">${label}</text>
    </g>
  </g>`;
}
