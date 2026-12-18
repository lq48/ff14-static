// 場地座標向北為正，SVG 向下為正。連線的隊員端點每次取當下的畫面位置。
const xy = (value, pos) => Array.isArray(value) ? [value[0],-value[1]] : pos[value];
const seq = (n,f) => Array.from({length:n},(_,i)=>f(i)).join("");

function shape(e, pos, flash) {
  const color = e.color ?? "#ffb456";
  const alpha = (e.alpha ?? 40) / 100;
  const style = flash!==undefined
    ? `data-hit-flash="${e.type}" stroke="white" stroke-width="3.5" fill="${color}" fill-opacity=".8" opacity="${flash}" style="filter:brightness(1.35)"`
    : `data-shape="${e.type}" stroke="${color}" stroke-width="${e.hit?2.8:2}" fill="${color}" fill-opacity="${e.hit?alpha*.5:alpha}"`;
  if (e.type === "circle" || e.type === "donut") {
    const [x,y] = xy(e.at,pos);
    if (e.type==="circle") return `<circle ${style} cx="${x}" cy="${y}" r="${e.size}"/>`;
    const ring=r=>`M-${r} 0a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 -${2*r} 0Z`;
    return `<path ${style} transform="translate(${x} ${y})" fill-rule="evenodd" d="${ring(e.size)+ring(e.inside)}"/>`;
  }
  if (e.type === "rect") {
    const [x,y] = xy(e.at,pos);
    return `<rect ${style} transform="translate(${x} ${y}) rotate(${e.rot})" x="${-e.w/2}" y="${-e.h/2}" width="${e.w}" height="${e.h}"/>`;
  }
  if (e.type === "fan") {
    const [x,y] = xy(e.at,pos), r = e.size;
    if (e.angle === 360) return `<circle ${style} cx="${x}" cy="${y}" r="${r}"/>`;
    const half = e.angle*Math.PI/360, a = r*Math.sin(half), b = -r*Math.cos(half);
    return `<path ${style} transform="translate(${x} ${y}) rotate(${e.dir})" d="M0 0L${-a} ${b}A${r} ${r} 0 ${e.angle>180?1:0} 1 ${a} ${b}Z"/>`;
  }
  const [x,y] = xy(e.from,pos), [u,v] = xy(e.to,pos);
  if (e.type === "tether")
    return `<line data-shape="tether" x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${color}" opacity="${(e.alpha??100)/100}" stroke-width="${e.width??5}"/>`;
  const len = Math.hypot(u-x,v-y), dir = Math.atan2(v-y,u-x)*180/Math.PI;
  const r = e.width/2, neck = Math.max(len*.5,len-e.width);
  return `<path ${style} transform="translate(${x} ${y}) rotate(${dir})" d="M0 ${-r/2}H${neck}V${-r}L${len} 0L${neck} ${r}V${r/2}H0Z"/>`;
}

// 只有資料明確指定的動畫才會繪製，時間與目標由解析後的資料提供。
export function paintOverlays(svg, overlays, widgets, t, pos, esc) {
 const prefix=svg.dataset.prefix??"";
 let lines="",light="",sparks="",marks="";
 const hits=[];
 for(const e of overlays){
   if(t<e.time)continue;
   if(e.name==="headmark"){
     if(t<e.until){
       // 使用展開人群之後的顯示座標，畫在隊員和場標上方，不參與傷害判定。
       const [x,y]=pos[e.role];
       // 從人群正下方跑出時，讓箭頭平滑偏向左上，避免蓋住後方的隊員。
       const gap=Math.min(...Object.values(pos).map(([a,b])=>Math.hypot(a-x,b-y+46)));
       const lean=-54*Math.max(0,1-gap/46);
       marks+=`<g data-headmark="${esc(e.role)}" transform="translate(${x} ${y})" stroke-linejoin="round">
        <g transform="rotate(${lean})">
        <path d="M-18 -56L0 -48 18 -56 0 -26Z" fill="${e.color??"#47ff84"}" stroke="#082e23" stroke-width="5"/>
        <path d="M-18 -56L0 -48 18 -56 0 -26Z" fill="none" stroke="#e3fff0" stroke-width="2"/>
        <path d="M0 -69L8 -61 0 -53 -8 -61Z" fill="${e.color??"#47ff84"}" stroke="#082e23" stroke-width="3"/>
        </g></g>`;
     }
     continue;
   }
   if(e.hit){
     // 依戰鬥秒數算透明度，停在判定時保持亮起，倒帶或拖曳也能重現。
     const at=e.hit==="start"?e.time:e.time+e.duration;
     if(t<at)lines+=shape(e,pos);
     else if(t<at+.3){
       hits.push(e.type);
       lines+=shape(e,pos,1-(t-at)/.3);
     }
     continue;
   }
   if(t>=e.time+e.duration)continue;
   if(e.visual?.name==="fire"){
     const [x,y]=pos[e.to], [a,b]=xy(e.from,pos);
     const d=`M${a} ${b}L${x} ${y}`;
     lines+=`<path d="${d}" stroke="#ff6835" stroke-width="7" opacity=".8"/><path d="${d}" stroke="#ffedab" stroke-width="3" stroke-dasharray="13 7" stroke-dashoffset="${-t*60}"/><circle cx="${a}" cy="${b}" r="11" fill="#ff923f" stroke="#fffaab" stroke-width="3"/><text x="${a-17}" y="${b-23}" fill="#ffd298" font-size="18">${esc(e.visual.label)} · ${esc(e.to)}</text><circle cx="${x}" cy="${y}" r="23" stroke="#ffb35e" stroke-width="3" fill="none"/>`
   }else if(e.name==="wing"){
     const [x,y]=xy(e.at,pos), d=t-e.time;
     light+=`<g transform="translate(${x} ${y})">`;
     if(d<.57)light+=`<path d="M-13 -208H13L6 0H-6Z" fill="url(#${prefix}na-beam)" opacity="${1-d/.57}"/><circle r="${35+d*75}" fill="url(#${prefix}na-sun)" opacity="${1-d/.57}"/>`;
     if(d<3)light+=`<circle r="${53-d*14}" fill="none" stroke="#fffce4" stroke-width="2" stroke-dasharray="5 5"/><circle r="53" stroke="#fffee9" fill="#fffade1e" stroke-width="3"/>`;
     else if(d<3.43)light+=`<circle r="${60+(d-3)*90}" fill="url(#${prefix}na-sun)"/>`;
     else light+=`<circle r="34" fill="url(#${prefix}na-sun)"/><circle r="21" stroke="white" stroke-width="3" fill="none"/><path d="M0 -15 4 -4 15 0 4 4 0 15 -4 4 -15 0 -4 -4Z" fill="#c39839"/>`;
     light+="</g>"
   }else if(e.name==="spark"){
     const [x,y]=pos[e.role], at=e.time;
     sparks+=`<g transform="translate(${x} ${y})" opacity="${1-(t-at)/.6}" fill="none" stroke="#fbe8ff" stroke-width="3">${seq(6,j=>`<path transform="rotate(${60*j+t*26})" d="M0 -23L-7 -45 4 -42 0 -68"/>`)}</g>`
   }else if(e.name==="burst"){
     const [x,y]=xy(e.at,pos), d=(t-e.time)/e.duration;
     light+=`<g transform="translate(${x} ${y})" opacity="${1-d}"><circle r="${60+23*d}" fill="none" stroke="#ffe798" stroke-width="6"/>${seq(12,j=>`<path transform="rotate(${j*30})" d="M0 -42L3 -63 0 ${-80-30*d} -3 -63Z" fill="#ffc35a"/>`)}</g>`
   }else lines+=shape(e,pos);
 }
 for(const w of widgets){
   if(w.type!=="strike" || t<w.time || t>=w.time+w.duration)continue;
   const [x,y]=pos[w.role],d=(t-w.time)%.8;
   if(d<.45)sparks+=`<g transform="translate(${x} ${y})" opacity="${1-d/.46}"><path d="M-28 -18L12 26M-18 -25L22 21M-8 -29L30 13" stroke="#ffc4ab" stroke-width="5"/><circle r="25" stroke="#ff5641" stroke-width="4" fill="none"/></g>`
 }
 // clockFrame 每次重繪會重設 Canvas 命中清單，再加入此刻的 SVG 判定。
 if(hits.length)svg.dataset.hits=[svg.dataset.hits,...hits].filter(Boolean).join(" ");
 svg.querySelector(".na-line").innerHTML=lines;
 svg.querySelector(".na-rays").innerHTML=light;
 svg.querySelector(".na-impacts").innerHTML=sparks+marks;
}
