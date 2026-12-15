// 站位編輯器的動線模式。畫布使用 SVG 座標，資料中的正 Y 指向北方。
const flip=([x,y])=>[x,-y];
const dist=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1]);
const format=p=>p.map(Math.round).join(" , ");
const tap=(key,text,more="")=>`<button type="button" data-route="${key}" ${more}>${text}</button>`;
const TAU=Math.PI*2;
const at=(list,i)=>i===0?"起點":i===list.length-1?"終點":"轉折 "+i;

// 反解播放時鐘的 smoothstep，依累積路程找出真正經過每個節點的時間。
function stops(points,win){
 const ds=[0];
 for(let i=1;i<points.length;i++)ds.push(ds[i-1]+dist(points[i-1],points[i]));
 const total=ds.at(-1),[a,b]=win;
 return ds.map((d,i)=>{
   const f=total?d/total:i/(ds.length-1);
   const t=.5-Math.sin(Math.asin(1-2*f)/3);
   return (a+t*(b-a))/100;
 });
}

// 一圈最多 16 段，以相同的角度間距插點。不同半徑時逐段靠近終點。
function orbit(a,b,dir,limit){
 const r=Math.hypot(...a),end=Math.hypot(...b);
 const theta=Math.atan2(a[1],a[0]),delta=Math.atan2(b[1],b[0])-theta;
 let arc=(dir*delta+TAU)%TAU;
 if(arc<1e-6)arc=TAU;
 const n=Math.max(2,Math.ceil(arc*16/TAU-1e-7));
 return Array.from({length:n-1},(_,j)=>{
   const u=(j+1)/n,angle=theta+dir*arc*u,len=r+(end-r)*u;
   return flip(limit(len*Math.cos(angle),len*Math.sin(angle)));
 });
}

export function routes(el,st,roles,api){
 const area=el.querySelector(".xpv-edit"),step=st.sc.steps[st.i];
 const svg=area.querySelector(".xpv-stage svg"),ink=svg.querySelector(".arena-route-handles");
 const under=svg.querySelector(".arena-route-lines");
 const side=area.querySelector(".arena-route-panel"),note=area.querySelector(".arena-editor-hint");
 const mode=area.querySelector("[data-route-mode]"),guides=area.querySelector("[data-guides]");
 let pick=-1,drag=null,points=[],shown=[],times=[],focus="",moving=false,near=-1;
 const path=()=>step.paths?.[st.who]||[];
 const win=()=>step.motion?.[st.who]||[5,53];
 const sec=q=>(step.secs*q).toFixed(2)+" s";
 const limit=(x,y)=>api.constrain(Math.round(x),Math.round(y)).map(v=>Math.trunc(v*10)/10);
 const role=()=>st.who;
 const last=()=>points.length-1;
 function gather(){
   const key=role(),ends=api.ends(key);
   points=[step.start?.[key]?flip(step.start[key]):ends.from,...path().map(flip),ends.to];
   times=stops(points,win());
   if(focus!==key||pick<0||pick>last())pick=last();
   focus=key;
 }
 function panel(){
   const r=role(),custom=!!step.start?.[r],b=api.ends(r).linked;
   const blocked=Math.min(Math.hypot(...points[0]),Math.hypot(...points.at(-1)))<3;
   const title=custom?"自訂起點":b?"接續上一步":"起點跟隨終點";
   const roster=roles.map(k=>tap(k,k,`class="arena-route-role-${k[0]}" aria-pressed="${k===r}"`)).join("");
   const rows=points.map((p,i)=>{
     const edge=!i||i===last();
     const btn=tap("jump",`<b>${!i?"起":i===last()?"終":i}</b><span>${at(points,i)}</span><small>${format(flip(p))}</small><time>${sec(times[i])}</time>`,`data-node="${i}" aria-label="預覽${at(points,i)}" aria-pressed="${i===pick}"`);
     return `<div>${btn}${edge?"":tap("remove","×",`data-drop="${i}" aria-label="移除轉折 ${i}"`)}</div>`
   }).join("");
   // 小刻度與播放時鐘、節點列表使用相同的抵達時間。
   const lane=area.querySelector('[data-rail="motion"]');
   if(lane){
     lane.querySelectorAll(".arena-route-tick").forEach(e=>e.remove());
     for(let i=1;i<last();i++)lane.insertAdjacentHTML("beforeend",`<span class="arena-route-tick" style="left:${times[i]*100}%" title="轉折 ${i} · ${sec(times[i])}"></span>`)
   }
   const scroll=side.querySelector(".arena-route-nodes")?.scrollTop||0;
   side.innerHTML=`<div class="a-title">角色動線<small>${r}　·　${path().length} 個轉折</small></div>
    <div class="arena-route-roles">${roster}</div>
    <div class="arena-route-help"><strong>拖曳角色決定終點</strong><br>點空地加轉折，拖線可在途中插點。點下方節點，查看那一刻的站位和判定。</div>
    <div class="arena-route-info"><strong>${title}</strong>${custom?tap("reset",b?"接回上一步":"恢復跟隨"):""}</div>
    <div class="arena-route-nodes">${rows}</div>
    <div class="arena-route-actions">${tap("straight","直線",path().length?"":"disabled")}${tap("cw","↻ 順時針",blocked?"disabled":"")}${tap("ccw","↺ 逆時針",blocked?"disabled":"")}</div>
    <small>${blocked?"起點或終點在場心，移開後就能繞行。":"繞場心重新排列轉折點，起終點同方向時繞一圈。"}</small>`;
   const list=side.querySelector(".arena-route-nodes"),current=list.querySelector('[aria-pressed="true"]');
   list.scrollTop=scroll;
   if(current){
     const top=current.offsetTop;
     if(top<list.scrollTop||top+current.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=top-list.clientHeight/2;
   }
 }
 function highlight(q){
   const i=times.findLastIndex(t=>t<=q+1e-7);
   const p=st.pos.get(role());
   const overlap=p?shown.findIndex(x=>dist(p,x)<26):-1;
   if(near!==overlap){
     near=overlap;
     for(const pin of ink.querySelectorAll("[data-route-pin]"))pin.classList.toggle("on-token",!!p&&dist(p,shown[+pin.dataset.routePin])<26);
   }
   for(const n of side.querySelectorAll("[data-node]"))n.classList.toggle("visited",Number(n.dataset.node)===i);
 }
 function draw(nodes=points){
   if(!nodes.length)return;
   const unit=svg.viewBox.baseVal.width/Math.max(230,svg.getBoundingClientRect().width);
   const d=nodes.map(p=>p.join(" ")).join("L");
   let h="",lines=`<path class="arena-route-halo" d="M${d}"/><path class="arena-route-stroke" d="M${d}"/>`;
   for(let i=1;i<nodes.length;i++){
     const [x,y]=nodes[i-1],[X,Y]=nodes[i],ang=Math.atan2(Y-y,X-x)*180/Math.PI;
     h+=`<path data-segment="${i}" d="M${x} ${y}L${X} ${Y}" stroke="transparent" stroke-width="${18*unit}"/>`;
     if(dist(nodes[i-1],nodes[i])>48*unit)lines+=`<path class="arena-route-arrow" transform="translate(${(x+X)/2} ${(y+Y)/2}) rotate(${ang}) scale(${unit})" d="M-5 -5L3 0L-5 5"/>`;
   }
   // 端點只畫外圈，保持角色圖示可辨。重疊時優先操作選取的點。
   const order=nodes.map((_,i)=>i).sort((a,b)=>(a===pick)-(b===pick));
   for(const i of order){
     const [x,y]=nodes[i],edge=!i||i===nodes.length-1;
     const size=Math.max(23/unit,14);
     h+=`<g data-route-pin="${i}" transform="translate(${x} ${y}) scale(${unit})" class="${i===pick?"chosen":""}"><title>${at(nodes,i)}</title><circle r="${edge?size+3:14}" fill="transparent"/>`;
     if(edge){
       h+=`<circle class="arena-route-endpoint" r="${size}" ${i?"":'stroke-dasharray="4 3"'}/>`;
       if(!i&&dist(nodes[0],nodes.at(-1))>unit*25)h+=`<text y="4">起</text>`;
     }else h+=`<circle class="arena-route-waypoint" r="10"/><text y="4">${i}</text>`;
     h+="</g>"
   }
   under.innerHTML=lines;
   shown=nodes;ink.innerHTML=h;near=-2;
   if(!drag)highlight(api.now())
 }
 function sync(q,playing){
   if(!st.routeMode)return;
   if(playing!==moving){
     moving=playing;area.classList.toggle("arena-route-playing",moving)
   }
   if(!points.length)return;
   highlight(q);
   if(playing){note.textContent=role()+" · 試播中";return}
   if(!drag)note.textContent=role()+" · "+(points.length===2&&dist(points[0],points[1])<2?"拖曳終點或點空地折返":at(points,pick)+"　"+sec(times[pick]))
 }
 function render(){
   if(!roles.length){st.routeMode=false;mode.hidden=true}
   const on=!!st.routeMode;
   area.classList.toggle("arena-route-editing",on);
   mode.setAttribute("aria-pressed",String(on));
   guides.hidden=on;
   mode.querySelector("span").textContent=on?"回到機制":"畫動線";
   mode.title=on?"結束畫動線，切換到機制編輯":"在場地上畫角色動線";
   for(const [k,g] of st.tok)g.classList.toggle("arena-route-focus",on&&k===role());
   if(!on){under.replaceChildren();ink.replaceChildren();area.classList.remove("arena-route-playing");return}
   gather();panel();draw();sync(api.now(),false)
 }
 function commit(fn,select){
   if(st.saving)return;
   api.pause();api.snap();fn();pick=select;
   gather();api.changed(true,times[pick]);
 }
 function jump(i){
   if(!points[i])return;
   pick=i;api.pause();api.seek(times[pick]);draw();
   for(const b of side.querySelectorAll("[data-node]"))b.setAttribute("aria-pressed",String(+b.dataset.node===i));
 }
 function choose(k){
   api.pause();st.who=k;pick=-1;api.paint();api.seek(1);api.render()
 }
 function remove(i){
   if(i>0&&i<last())commit(()=>{step.paths[role()].splice(i-1,1)},i)
 }
 function replace(nodes){
   commit(()=>{
     if(nodes.length){step.paths??={};step.paths[role()]=nodes}
     else if(step.paths)delete step.paths[role()]
   },nodes.length+1)
 }
 function update(i,p,insert=false){
   const r=role();
   commit(()=>{
     if(insert){step.paths??={};(step.paths[r]??=[]).splice(i-1,0,flip(p))}
     else if(!i){step.start??={};step.start[r]=flip(p)}
     else if(i===last()){
       // 第一步沒有前一幕。拖曳終點時保留這次移動前的位置。
       if(!step.start?.[r]&&!api.ends(r).linked){step.start??={};step.start[r]=flip(points[0])}
       api.moveParty(r,...p);
     }else step.paths[r][i-1]=flip(p)
   },i)
 }
 mode.onclick=()=>{
   if(st.saving)return;
   api.pause();st.routeMode=!st.routeMode;pick=-1;
   area.querySelector(".xpv-side").scrollTop=0;api.render()
 };
 side.onclick=e=>{
   const btn=e.target.closest("button");if(!btn||st.saving)return;
   const action=btn.dataset.route;
   if(roles.includes(action))choose(action);
   else if(action==="jump")jump(+btn.dataset.node);
   else if(action==="remove")remove(+btn.dataset.drop);
   else if(action==="straight")replace([]);
   else if(action==="reset")commit(()=>{delete step.start[role()]},0);
   else if(action==="cw"||action==="ccw")replace(orbit(points[0],points.at(-1),action==="cw"?1:-1,limit))
 };
 function down(e){
   if(!st.routeMode||st.saving||drag||e.button!==0||!e.isPrimary)return;
   e.preventDefault();e.stopPropagation();
   const pin=e.target.closest("[data-route-pin]"),seg=e.target.closest("[data-segment]"),tok=e.target.closest(".tok");
   api.pause();
   if(tok&&roles.includes(tok.dataset.k)&&tok.dataset.k!==role()){choose(tok.dataset.k);return}
   if(tok&&tok.dataset.k===role()&&!pin){jump(last());return}
   const insert=!pin;
   if(insert&&path().length>=16){note.textContent="已達 16 個轉折點";return}
   const i=pin?+pin.dataset.routePin:seg?+seg.dataset.segment:last();
   const [x,y]=api.point(svg,e);
   drag={id:e.pointerId,i,insert,x,y,p:insert?limit(x,y):points[i],moved:false};
   svg.setPointerCapture(e.pointerId);
   svg.focus({preventScroll:true})
 }
 function move(e){
   const d=drag;if(!d||e.pointerId!==d.id)return;
   const [x,y]=api.point(svg,e);
   if(!d.moved&&Math.hypot(x-d.x,y-d.y)<3)return;
   d.moved=true;
   d.p=d.insert?limit(x,y):limit(points[d.i][0]+x-d.x,points[d.i][1]+y-d.y);
   const copy=points.slice();copy.splice(d.i,d.insert?0:1,d.p);
   draw(copy);note.textContent=at(copy,d.i)+"　"+format(flip(d.p))
 }
 function end(e){
   if(drag?.id!==e.pointerId)return;
   const d=drag;drag=null;
   if(e.type!=="pointerup"){draw();sync(api.now(),false);return}
   if(d.insert||d.moved)update(d.i,d.p,d.insert);else jump(d.i)
 }
 svg.addEventListener("pointerdown",down,true);
 svg.addEventListener("pointermove",move);
 for(const event of ["pointerup","pointercancel","lostpointercapture"])svg.addEventListener(event,end);
 svg.addEventListener("keydown",e=>{
   if(!st.routeMode||st.saving||drag)return;
   const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
   if(!dir&&!["Delete","Backspace"].includes(e.key))return;
   e.preventDefault();e.stopPropagation();
   if(!dir){remove(pick);return}
   update(pick,limit(...points[pick].map((x,j)=>x+dir[j]*(e.shiftKey?1:5))))
 });
 // 手機轉向或改變視窗寬度時，維持操作點的可點選大小。
 const observer=new ResizeObserver(()=>{
   if(!el.contains(svg)){observer.disconnect();return}
   if(st.routeMode&&points.length&&!drag)draw()
 });
 observer.observe(svg);
 return {render,sync}
}
