// 只有資料指定的場地才替換預設底圖。每個播放器使用自己的 SVG 定義。
export function drillFloor(name, prefix) {
  if (name==="ucob-p4") {
    const clip = prefix+"p4-floor";
    return `<g data-floor="ucob-p4">
      <defs><clipPath id="${clip}"><circle r="300"/></clipPath></defs>
      <image href="./arena/ucob-p4.png?v=1" x="-339" y="-329" width="663" height="652" clip-path="url(#${clip})"/>
      <circle r="300" fill="none" stroke="#ba9260" stroke-width="2"/>
    </g>`;
  }
  // 原圖 843 × 800，圓心 (418,403)，可走半徑 375。與 P1 共用半徑 300 的座標。
  if (name==="ucob-p3") {
    const clip = prefix+"p3-floor";
    return `<g data-floor="ucob-p3">
      <defs><clipPath id="${clip}"><circle r="300"/></clipPath></defs>
      <circle r="300" fill="#282829"/>
      <image href="./arena/ucob-p3.webp?v=1" x="-334.4" y="-322.4" width="674.4" height="640" clip-path="url(#${clip})"/>
      <circle r="300" fill="none" stroke="#b3bfbc" stroke-width="1.5"/>
    </g>`;
  }
  if (name==="ucob-p1") return bahamutRim(prefix+"p1-", true);
  return name==="ucob-p2" ? bahamutRim(prefix+"p2-") : "";
}

function bahamutRim(id, first=false) {
  const wing = `<path d="M4 0 Q19 -7 26 -27 L24 -19 Q44 -17 56 -5 Q40 -9 36 3 Q24 -6 18 8 L10 4Z"
    fill="url(#${id}wing)" stroke="#8997ac" stroke-width=".9"/>
    <path d="M5 1L24 -19 36 2 M24 -19L18 7 M24 -19L48 -10" fill="none" stroke="#b7c6d8" stroke-opacity=".66"/>
    <path d="M2 2L13 9 10 15 16 9 8 1Z" fill="#83879a"/>`;
  const dragons = [-46,8,78,139,223].map(angle =>
    `<use href="#${id}dragon" transform="rotate(${angle}) translate(0 -304)"/>`).join("");
  return `<g data-floor="ucob-p${first?1:2}">
    <defs>
      <radialGradient id="${id}basalt">
        <stop stop-color="#241f21"/><stop offset=".7" stop-color="#30282b"/>
        <stop offset=".96" stop-color="#352739"/><stop offset="1" stop-color="#544568"/>
      </radialGradient>
      <radialGradient id="${id}veil">
        <stop offset=".89" stop-color="#aea3ff" stop-opacity="0"/>
        <stop offset=".906" stop-color="#e3eaff"/><stop offset=".919" stop-color="${first?"#ff627b":"#909dff"}" stop-opacity=".8"/>
        <stop offset=".96" stop-color="${first?"#cb3347":"#626be2"}" stop-opacity=".34"/><stop offset="1" stop-color="#6157dc" stop-opacity="0"/>
      </radialGradient>
      <filter id="${id}stone" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency=".062 .084" numOctaves="4" seed="18"/>
        <feColorMatrix values=".46 .35 .26 0 0  .43 .34 .25 0 0  .45 .34 .31 0 0  0 0 0 0 1"/>
        <feComposite in2="SourceGraphic" operator="in"/>
      </filter>
      <linearGradient id="${id}wing" x2="0" y2="1"><stop stop-color="#c5d2de"/><stop offset=".34" stop-color="#5f697d"/><stop offset="1" stop-color="#181923"/></linearGradient>
      <g id="${id}dragon">
        <path d="M0 -7 Q-16 -29 -1 -37 Q-14 -28 6 -10" stroke="#87869b" fill="#343849"/>
        ${wing}<g transform="scale(-1 1)">${wing}</g>
        <path d="M0 -18L7 -7 5 7 10 2 5 16 2 22H-2L-5 16 -10 2 -5 7 -7 -7Z" fill="#363849" stroke="#9499ac"/>
        <path d="M0 -13L3 1 0 15 -3 1Z" fill="#7a819a"/>
        <path d="M-5 12l3 2m7 -2l-3 2" stroke="#ffb1a2" stroke-width="1.6"/>
      </g>
    </defs>
    <circle r="300" fill="url(#${id}basalt)"/>
    <circle r="300" fill="white" filter="url(#${id}stone)" opacity=".31" style="mix-blend-mode:overlay"/>
    <circle r="331" fill="url(#${id}veil)"/>
    <circle r="300" fill="none" stroke="#ecf6ff" stroke-width="2.6"/>
    ${first?"":dragons}
  </g>`;
}
