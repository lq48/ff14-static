// 機制圖層編輯。座標與播放器共用，操作點只存在於編輯視窗。
const rad=Math.PI/180, clip=(x,a,b)=>Math.max(a,Math.min(b,x));
const round=(x,a,b)=>clip(Math.round(x),a,b);
const fmt=n=>Number(n.toFixed(2));
const safe=s=>String(s??"").replace(/[<>&"']/g,x=>"&#"+x.charCodeAt(0)+";");
const icon={
 circle:'<circle cx="12" cy="12" r="9"/>',
 donut:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>',
 cone:'<path d="M12 21 2 6Q12-1 22 6Z"/>',
 rect:'<rect x="7" y="2" width="10" height="20" rx="1"/>',
 stack:'<path d="M2 2l6 6m-5 0h5V3m14-1-6 6m5 0h-5V3M2 22l6-6m-5 0h5v5m14 1-6-6m5 0h-5v5"/>',
 buster:'<path d="M4 7V4l8-2 8 2v7c0 6-8 11-8 11s-8-5-8-11Z M12 6v6m0 3v1"/>'
};
export const palette=`<div class="arena-layer-palette">${Object.keys(icon).map((t,i)=>`<button type="button" data-quick="${t}" title="新增${["圓形","月環","扇形","直條","分攤","死刑"][i]}"><svg width="21" height="21" viewBox="0 0 24 24" stroke-width="1.8" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">${icon[t]}</svg>${["圓形","月環","扇形","直條","分攤","死刑"][i]}</button>`).join("")}</div>`;
const names={move:"移動",angle:"旋轉",arc:"開角",size:"大小",inside:"內徑",width:"寬度",reach:"延伸",move0:"起步",move1:"到位",begin:"出現",strike15:"判定",until:"結束"};
const origin=(o,st)=>o.a&&!o.linear?st.pos.get(o.a):[o.x||0,-(o.y||0)];
const arrival=(o,s)=>o?.mode==="hit"&&o.a?s.motion?.[o.a]?.[1]??53:0;
function timing(o,s){
 const begin=o.begin??0,until=o.until??100;
 return [begin,Math.max(arrival(o,s),clip(o.strike15??o.hitAt??58,begin,until)),until]
}
export function followArrival(o,step){
 if(!o?.a||o.mode!=="hit")return;
 const t=arrival(o,step);
 if((o.until??100)<t)o.until=t;
 if((o.strike15??o.hitAt??58)<t)o.strike15=o.hitAt=t;
}
export function adjustTime(step,role,o,key,val){
 const v=round(val,0,100);
 if(key==="move0"||key==="move1"){
   step.motion??={};const m=step.motion[role]??=[5,53];
   if(key==="move0")m[0]=Math.min(v,m[1]-1);else m[1]=Math.max(v,m[0]+1);
   if(key==="move1")for(const l of step.layers)if(l.a===role)followArrival(l,step);
   return m[+key.at(-1)]
 }
 const [a,h,b]=timing(o,step);
 if(key==="begin")o.begin=Math.min(v,b);
 if(key==="until")o.until=Math.max(v,a,arrival(o,step));
 const t=clip(key==="strike15"?v:h,Math.max(o.begin??0,arrival(o,step)),o.until??100);
 o.hitAt=o.strike15=t;
 return o[key]
}
function geometry(o,st){
 const a=origin(o,st);if(!a)return;
 const [x,y]=a.map(Number),r=Number(o.size??80),w=Number(o.width??80),arc=Number(o.arc??90);
 if(![x,y,r,w,arc].every(Number.isFinite))return;
 const to=o.linear?st.pos.get(o.a):o.b?st.pos.get(o.b):null;
 const angle=to?Math.atan2(to[1]-y,to[0]-x)/rad:(o.angle||0)-90;
 const length=to?Math.hypot(to[1]-y,to[0]-x)+(o.linear?Number(o.reach??180):0):r;
 const handles=[],add=(key,x,y)=>handles.push({key,x,y});
 const t=o.linear?"rect":o.type;
 let path="";
 if(["circle","stack","donut","foe","tower","buster","burst"].includes(t)){
   if(t==="buster"&&!o.splash)return;
   const circle=n=>`M${n} 0a${n} ${n} 0 1 1 ${-2*n} 0a${n} ${n} 0 1 1 ${2*n} 0Z`;
   path=circle(r);add("size",0,r);
   if(t==="donut"){const d=Math.min(o.inside??r/2,r);path+=circle(d);add("inside",0,-d)}
 }else if(t==="cone"){
   const d=Math.max(.01,Math.min(359.99,arc))*rad/2,u=r*Math.cos(d),v=r*Math.sin(d);
   path=`M0 0L${u} ${-v}A${r} ${r} 0 ${arc>180?1:0} 1 ${u} ${v}Z`;
   add("arc",u,v);add("size",r,0)
 }else if(["rect","line","arrow"].includes(t)){
   const d=Math.max(1,w/2);
   path=`M0 ${-d}H${length}V${d}H0Z`;
   if(!o.b)add(o.linear?"reach":"size",length,0);
   add("width",length*.52,d)
 }else return;
 if(!o.b&&!o.linear&&["cone","rect","line","arrow","foe"].includes(t))add("angle",r+43,0);
 if(!o.a||o.linear)add("move",0,0);
 return {x,y,angle,handles,path}
}
function changeShape(o,d,x,y,shift){
 const dx=x-d.x,dy=y-d.y,theta=d.angle*rad;
 const dist=Math.hypot(dx,dy),u=dx*Math.cos(theta)+dy*Math.sin(theta),v=dy*Math.cos(theta)-dx*Math.sin(theta);
 switch(d.key){
   case "move":o.x=round(x,-900,900);o.y=round(-y,-900,900);return `X ${o.x}   Y ${o.y}`;
   case "size":o.size=round(dist,5,1800);if(o.type==="donut")o.inside=Math.min(o.inside??o.size/2,o.size);break;
   case "inside":o.inside=round(dist,0,o.size);break;
   case "angle":{
     const inc=shift?15:1;
     o.angle=Math.round((Math.atan2(dy,dx)/rad+450)/inc)*inc%360;break
   }
   case "arc":o.arc=round(2*Math.abs(Math.atan2(v,u)/rad),1,360);break;
   case "width":o.width=round(Math.abs(v)*2,1,1200);break;
   case "reach":o.reach=round(u-d.base,0,1800);break;
 }
 return names[d.key]+" "+o[d.key]+(["angle","arc"].includes(d.key)?"°":"")
}
export function studio(el,st,api){
 const step=st.sc.steps[st.i],area=el.querySelector(".xpv-edit"),svg=area.querySelector(".xpv-stage svg");
 const lanes=area.querySelector(".arena-timeline"),note=area.querySelector(".arena-editor-hint"),overlay=svg.querySelector(".arena-layer-controls");
 const knobs=svg.querySelector(".arena-layer-handles");
 const selected=()=>step.layers[api.index()];
 let gesture=null,playhead=1,preview=false;
 const ms=v=>fmt(step.secs*v/100)+"s";
 const values=()=>{
   const o=selected(),[begin,strike15,until]=o?timing(o,step):[0,0,0];
   const [move0,move1]=step.motion?.[st.who]||[5,53];
   return {move0,move1,begin,strike15,until}
 };
 function render(){
   const o=selected(),r=st.who;
   const lane=(title,keys,cls)=>`<div class="arena-timeline-track ${cls}"><span>${safe(title)}</span><div data-rail="${cls}"><div class="arena-timeline-fill"></div>${keys.map(k=>`<button type="button" data-time="${k}" role="slider" aria-label="${names[k]}" aria-valuemin="0" aria-valuemax="100"></button>`).join("")}<i></i></div><output></output></div>`;
   const timed=o&&!["foe","tag","line"].includes(o.type);
   lanes.innerHTML=(r?lane(r+" 動線",["move0","move1"],"motion"):"")+(o?lane(api.name(o),timed?["begin","strike15","until"]:["begin","until"],"effect"):"");
   updateBars();sync(playhead,preview);
 }
 function updateBars(){
   const v=values();
   for(const row of lanes.children){
     const fx=row.classList.contains("effect"),a=fx?v.begin:v.move0,b=fx?v.until:v.move1;
     row.style.setProperty("--left",a+"%");row.style.setProperty("--right",(100-b)+"%");
     row.querySelector("output").textContent=fx&&row.querySelector("[data-time=strike15]")?"判定 "+ms(v.strike15):(fx?"結束 ":"到位 ")+ms(b);
     for(const pin of row.querySelectorAll("[data-time]")){
       const k=pin.dataset.time,n=v[k];
       pin.style.left=n+"%";pin.title=names[k]+" "+ms(n)+" · "+n+"%";
       pin.setAttribute("aria-valuenow",n);pin.setAttribute("aria-valuetext",pin.title)
     }
   }
 }
 function sync(q,playing){
   playhead=q;preview=playing;
   lanes.style.setProperty("--at",q*100+"%");
   if(playing){overlay.replaceChildren();knobs.replaceChildren();return}
   const o=selected(),idx=api.index();
   let hit="",controls="";
   const visible=l=>q*100+1e-5>=(l.begin??0)&&q*100-1e-5<=(l.until??100)&&(l.mode!=="hit"||q*100>=timing(l,step)[1]-.0001)&&(l.mode!=="move"||q<.58);
   for(const [i,l] of step.layers.entries()){
     if(l.hide||!visible(l))continue;
     const g=geometry(l,st);if(!g)continue;
     const trans=`translate(${g.x} ${g.y}) rotate(${g.angle})`;
     hit+=`<path transform="${trans}" data-body="${i}" d="${g.path}" fill-rule="evenodd" class="arena-layer-hitbox ${l.a&&!l.linear?"bound":""}"/>`;
     if(idx!==i||st.guides===false)continue;
     const k=svg.viewBox.baseVal.width/Math.max(270,svg.getBoundingClientRect().width);
     controls=`<g transform="${trans}"><path d="${g.path}" class="arena-layer-outline"/>`;
     for(const h of g.handles){
       const vb=svg.viewBox.baseVal,cos=Math.cos(g.angle*rad),sin=Math.sin(g.angle*rad);
       // 圖形能越界，操作點仍留在可見範圍。
       const bx=clip(g.x+cos*h.x-sin*h.y,vb.x+12*k,vb.x+vb.width-12*k)-g.x;
       const by=clip(g.y+sin*h.x+cos*h.y,vb.y+12*k,vb.y+vb.height-12*k)-g.y;
       const hx=cos*bx+sin*by,hy=-sin*bx+cos*by;
       if(h.key==="angle")controls+=`<path d="M${h.x-43} 0H${h.x}" class="arena-layer-outline"/>`;
       const mark=h.key==="angle"?"↻":h.key==="move"?"✥":h.key==="arc"?"∠":"";
       controls+=`<g data-handle="${h.key}" transform="translate(${hx} ${hy}) rotate(${-g.angle}) scale(${k})"><title>${names[h.key]}</title><circle r="13" fill="transparent"/><circle class="arena-layer-handle" r="${mark?9:6}"/>${mark?`<text y="4.6" text-anchor="middle">${mark}</text>`:""}</g>`
     }
     controls+="</g>"
   }
   overlay.innerHTML=st.guides===false?"":hit;
   knobs.innerHTML=controls;
   if(!gesture)note.textContent=st.guides===false?"已隱藏操作點":o&&!visible(o)?"此刻未顯示，點時間軸查看":o?api.name(o)+(o.a?" · "+o.a:"")+(controls?"　拖曳白點調整":""):"選擇機制以開始"
 }
 function seek(value){api.pause();api.seek(clip(value,0,1))}
 function adjust(key,n){
   const v=adjustTime(step,st.who,selected(),key,n);
   // 拖曳時間點時，預覽同步停在該刻。
   api.redraw(v/100);updateBars();
   note.textContent=names[key]+" "+ms(v)+" · "+v+"%"
 }
 function percent(e,rail){
   const rect=rail.getBoundingClientRect();return clip((e.clientX-rect.left)*100/rect.width,0,100)
 }
 function down(e){
   if(st.saving||e.button!==0||!e.isPrimary||gesture)return;
   const rail=e.target.closest("[data-rail]"),pin=e.target.closest("[data-time]");
   const handle=e.target.closest("[data-handle]"),body=e.target.closest("[data-body]");
   if(!rail&&!handle&&!body)return;
   e.preventDefault();e.stopPropagation();api.pause();
   if(rail){
     const key=pin?.dataset.time;
     gesture={rail,key,base:key?values()[key]:0,start:percent(e,rail)};
     seek((key?gesture.base:gesture.start)/100)
   }else{
     if(body&&+body.dataset.body!==api.index())api.select(+body.dataset.body);
     const o=selected(),g=o&&geometry(o,st);if(!g)return;
     const key=handle?.dataset.handle||"move";
     if(key==="move"&&o.a&&!o.linear)return;
     const [x,y]=api.point(svg,e);
     const target=o.linear&&st.pos.get(o.a);
     const pin=g.handles.find(h=>h.key===key),a=g.angle*rad;
     const offset=pin&&key!=="move"&&key!=="angle"&&key!=="arc"?[g.x+Math.cos(a)*pin.x-Math.sin(a)*pin.y-x,g.y+Math.sin(a)*pin.x+Math.cos(a)*pin.y-y]:[0,0];
     gesture={...g,key,offset,base:target?Math.hypot(target[0]-g.x,target[1]-g.y):0,dx:x-g.x,dy:y-g.y}
   }
   Object.assign(gesture,{id:e.pointerId,px:e.clientX,py:e.clientY});
   area.setPointerCapture(e.pointerId)
 }
 function move(e){
   const d=gesture;if(!d||e.pointerId!==d.id)return;
   if(!d.key){seek(percent(e,d.rail)/100);return}
   if(!d.moved){
     if(Math.hypot(e.clientX-d.px,e.clientY-d.py)<2)return;
     d.moved=true;api.snap();st.adjusting=true
   }
   if(d.rail){adjust(d.key,d.base+percent(e,d.rail)-d.start);return}
   const [x,y]=api.point(svg,e),off=d.key==="move";
   note.textContent=changeShape(selected(),d,x-(off?d.dx:0)+d.offset[0],y-(off?d.dy:0)+d.offset[1],e.shiftKey);
   api.redraw(playhead)
 }
 function up(e){
   if(gesture?.id!==e.pointerId)return;
   const changed=gesture.moved;gesture=null;st.adjusting=false;
   if(changed){api.refresh();api.redraw(playhead);render()}
 }
 area.addEventListener("pointerdown",down);
 area.addEventListener("pointermove",move);
 for(const event of ["pointerup","pointercancel","lostpointercapture"])area.addEventListener(event,up);
 lanes.onkeydown=e=>{
   const key=e.target.dataset.time;if(!key||st.saving)return;
   const sign=({ArrowLeft:-1,ArrowDown:-1,ArrowUp:1,ArrowRight:1})[e.key];if(!sign)return;
   e.preventDefault();e.stopPropagation();api.snap();adjust(key,values()[key]+sign*(e.shiftKey?5:1));api.refresh()
 };
 function showOriginal(o){
   if(!o){sync(playhead,preview);return}
   const g=geometry(o,st);if(!g)return;
   knobs.innerHTML=`<path class="arena-source-outline" transform="translate(${g.x} ${g.y}) rotate(${g.angle})" d="${g.path}" fill-rule="evenodd"/>`;
   note.textContent="原圖 · "+api.name(o)+"　轉換後可拖曳"
 }
 return {render,sync,showOriginal}
}
