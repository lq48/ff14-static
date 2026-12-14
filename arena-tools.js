import {routes} from "./arena-routes.js?v=1";
import {studio,adjustTime,followArrival,palette} from "./arena-studio.js?v=1";
// V22 站位編輯。不在這裡持有團隊、文章或資料庫權限。
const esc=s=>String(s??"").replace(/[<>&"']/g,x=>"&#"+x.charCodeAt(0)+";");
const names={circle:"圓形",donut:"月環",cone:"扇形",rect:"直條",buster:"死刑",stack:"圓形分攤",ray:"直線分攤",burst:"分散",line:"連線",arrow:"擊退",tower:"踩塔",tag:"頭標",pips:"麻將",foe:"敵人身位"};
const label=o=>o.linear?"直線分攤":o.pips?"麻將":Object.hasOwn(names,o.type)?names[o.type]:"圖層";
const opts=(list,sel)=>list.map(x=>`<option value="${esc(x)}" ${sel===x?"selected":""}>${esc(x||"場地")}</option>`).join("");
const button=(key,text)=>`<button type="button" data-tool="${key}">${text}</button>`;
const number=(k,title,v,min,max,inc=1)=>`<label>${title}<input type="number" data-prop="${k}" value="${esc(v)}" min="${min}" max="${esc(max)}" step="${inc}"></label>`;
const floors=[
 ["","八方格線"],["/arena/e11.svg","絕伊甸 P1"],
 ...[["ucob-p2","絕巴哈 P2"],["fru-p2","絕伊甸 P2"],["tea-p3","絕亞 P3"]].map(([k,n])=>["https://lq48.github.io/ff14-static/arena/"+k+".svg",n])
];
function preset(t,r,roles){
 const type=t==="pips"?"tag":t==="ray"?"stack":t;
 const color=({foe:"#ff6555",buster:"#ff5258",stack:"#f9cb58",burst:"#bd89ff",tag:"#85ead3",tower:"#61debc",line:"#8cdcf6"})[type]||"#ff9759";
 const target=["buster","burst","stack","tag","line"].includes(type);
 const o={type,color,a:target?r:"",x:0,y:0,size:({foe:55,tag:20,line:170,rect:320,cone:225,arrow:152})[type]||92,
    angle:0,width:type==="line"?5:type==="arrow"?19:96,inside:52,arc:75,alpha:37,begin:0,until:100,
    mode:target||type==="tower"||type==="foe"?"always":"hit",strike15:65,hitAt:65,need:type==="tower"?2:4};
 if(type==="tag"){o.sig="1";o.pips=t==="pips"}
 if(type==="line")o.b=roles.find(k=>k!==r)||"";
 if(t==="ray"){o.linear=true;o.y=210;o.reach=180}
 if(type==="foe")o.positional=true;
 return o;
}
export function tools22(el,st,roles,api){
 const {snap,redraw}=api;
 const host=el.querySelector(".a-tools"),step=st.sc.steps[st.i],layers=step.layers;
 if(!roles.includes(st.who))st.who=roles[0]||"";
 let which=Number.isInteger(st.layer)?Math.min(st.layer,layers.length-1):layers.length-1;
 const select=(k,t,v,list)=>`<label>${t}<select data-prop="${k}">${opts(list,v)}</select></label>`;
 const check=(k,t,on)=>`<label class="a-check"><input type="checkbox" data-prop="${k}" ${on?"checked":""}>${t}</label>`;
 function paint(){
   const r=st.who,win=step.motion?.[r]||[5,53],path=step.paths?.[r]||[],o=layers[which];
   let h=`<div class="v22-target a-fields">${number("secs","步驟秒數",step.secs,.5,30,.1)}${select("who","編輯對象",r,roles)}</div>`;
   const bg=st.sc.arena?.backgroundImage||"";
   h+=`<label>場地底圖（全部步驟）<select data-prop="floor">${floors.some(([f])=>f===bg)?"":'<option value="" disabled selected>原有底圖</option>'}${floors.map(([f,n])=>`<option value="${f}" ${f===bg?"selected":""}>${n}</option>`).join("")}</select></label>`;
   const section=(k,t,inner)=>`<details data-group="${k}" ${st[k]?"open":""}><summary>${t}</summary>${inner}</details>`;
   if(r)h+=section("route","角色動線 · "+esc(r),`<div class="a-fields">${number("move0","起動 %",win[0],0,99)}${number("move1","到位 %",win[1],1,100)}</div>
    <p class="hint">依序加入轉折點，X 向東、Y 向北。終點可直接拖曳角色。</p>
    ${path.map(([x,y],i)=>`<div class="a-fields">${number("way"+i+"x","X"+(i+1),x,-300,300)}${number("way"+i+"y","Y"+(i+1),y,-300,300)}</div>`).join("")}
    <div class="row">${button("way","＋ 轉折點")}${path.length?button("unway","移除末點"):""}</div>`);
   if(r)h+=section("effects","小隊狀態 · "+step.status.length,`<div class="a-fields"><label>狀態名稱<input maxlength="12" data-effect placeholder="例如 雷翼"></label>${number("duration","持續秒數",8,0,999,.1)}${number("when","生效 %",0,0,100)}${button("status","套用到 "+esc(r))}</div><small>持續時間可跨步驟，設為 0 秒可提前解除同名狀態。</small>${step.status.map((v,i)=>`<div class="a-chip">${esc(v.role)} · ${esc(v.label)}　${esc(v.duration)}s @ ${esc(v.begin||0)}% ${button("rm"+i,"移除")}</div>`).join("")}`);
   h+=`<div class="v22-layers"><div class="a-title">機制圖層 <small>${layers.length}</small></div>${palette}<div class="a-add"><select data-kind aria-label="機制類型">${Object.entries(names).map(([k,n])=>`<option value="${k}" ${st.kind===k?"selected":""}>${n}</option>`).join("")}</select>${button("add","＋ 新增")}</div></div>`;
   const originals=api.original();
   if(originals.length)h+=`<div class="v22-original"><small>原圖範圍 · 僅轉換本步所選圖形</small><div class="a-add"><select aria-label="原圖範圍" data-original>${originals.map(({layer:l},i)=>`<option value="${i}">${i+1} · ${label(l)}　${Math.round(l.x)}, ${Math.round(l.y)} ${esc(l.a)}</option>`).join("")}</select>${button("convert","轉為圖層")}</div></div>`;
   if(o){
     const target=["buster","stack","tag","burst"].includes(o.type),fixed=["tower","foe"].includes(o.type);
     h+=`<div class="v22-props"><div class="a-add"><select data-prop="layer" aria-label="選擇圖層">${layers.map((v,i)=>`<option value="${i}" ${i===which?"selected":""}>${i+1} · ${label(v)} ${esc(v.a)}</option>`).join("")}</select>${button("copy","複製")}${button("remove","移除")}</div><div class="a-fields">`;
     if(!fixed)h+=select("a","綁定目標",o.a,target?roles:["",...roles]);
     if(o.type==="line")h+=select("b","連到",o.b,["",...roles]);
     if(o.type!=="foe")h+=`<label>預兆顏色<input type="color" value="${esc(o.color)}" data-prop="color"></label>`;
     if(!o.a||o.linear)h+=number("x","起點 X",o.x,-900,900)+number("y","起點 Y",o.y,-900,900);
     if(o.type==="buster")h+=check("splash","範圍死刑",o.splash);
     if(o.type==="foe"||o.linear)h+=check("positional","有身位",o.positional!==false);
     if(o.type!=="tag"&&!(o.type==="line"&&o.b)&&!o.linear)h+=number("size","半徑 / 長",o.size,5,1800);
     if(!o.b&&["cone","rect","line","foe","arrow"].includes(o.type))h+=number("angle","方向 °",o.angle,-360,360);
     if(["rect","line","arrow"].includes(o.type)||o.linear)h+=number("width","寬度",o.width,1,1200);
     if(o.type==="cone")h+=number("arc","開角 °",o.arc,1,360);
     if(o.type==="donut")h+=number("inside","內半徑",o.inside,0,o.size);
     if(o.linear)h+=number("reach","目標後延伸",o.reach??180,0,1800);
     if(o.type==="tower"||o.type==="stack")h+=number("need","所需人數",o.need,1,8);
     if(o.type==="tag")h+=o.pips?number("sig","麻將編號",o.sig,1,8):`<label>符號<input data-prop="sig" maxlength="3" value="${esc(o.sig)}"></label>`;
     if(!target&&!fixed&&o.type!=="line")h+=`<label>出現時機<select data-prop="mode">${Object.entries({hit:"判定時",early:"預兆再判定",always:"全程",move:"移動期間"}).map(([k,v])=>`<option value="${k}" ${k===o.mode?"selected":""}>${v}</option>`).join("")}</select></label>`;
     h+=number("begin","出現 %",o.begin??0,0,100);
     if(!["foe","tag","line"].includes(o.type))h+=number("strike15","判定 %",o.strike15??o.hitAt??58,0,100);
     h+=number("until","結束 %",o.until??100,0,100);
     h+='</div></div>';
   }
   const pos=host.closest(".xpv-side").scrollTop;
   const prevOriginal=host.querySelector("[data-original]")?.value;
   const writing=Array.from(host.querySelectorAll("[data-effect],[data-prop=when],[data-prop=duration]")).map(x=>x.value);
   host.innerHTML=h;
   const orig=host.querySelector("[data-original]");
   if(orig){
     const highlight=()=>{api.pause();canvas.showOriginal(originals[Number(orig.value)].layer)};
     orig.onfocus=highlight;orig.onchange=highlight;orig.onblur=()=>canvas.showOriginal(null);
   }
   if(prevOriginal&&originals[prevOriginal])host.querySelector("[data-original]").value=prevOriginal;
   host.querySelectorAll("[data-effect],[data-prop=when],[data-prop=duration]").forEach((e,i)=>{if(writing[i]!=null)e.value=writing[i]});
   host.closest(".xpv-side").scrollTop=pos;
   host.querySelectorAll("details").forEach(d=>d.ontoggle=()=>{if(d.isConnected)st[d.dataset.group]=d.open});
 }
 function focusTime(){
   const o=layers[which];
   return o?Math.min(o.until??100,o.mode==="move"?30:Math.max(o.begin??0,o.strike15??o.hitAt??65,o.a&&o.mode==="hit"?step.motion?.[o.a]?.[1]??53:0)+7)/100:1
 }
 function followTarget(){
   const role=layers[which]?.a;
   if(role&&roles.includes(role))st.who=role;
 }
 function selectLayer(i){
   which=i;st.layer=i;followTarget();paint();canvas.render()
 }
 function refresh(){
   el.querySelector('[data-xe="undo"]').disabled=!st.undo.length;paint();routeUI.render()
 }
 function changed(refreshFields=true,time=api.now()){
   st.layer=which;
   const undo=el.querySelector('[data-xe="undo"]');if(undo)undo.disabled=false;
   if(refreshFields)paint();
   redraw(time);canvas.render();
 }
 host.onchange=e=>{
   const t=e.target,k=t.dataset.prop;if(!k||st.saving)return;
   if(k==="who"){if(t.value!==st.who){st.who=t.value;paint();canvas.render()}return}
   if(k==="layer"){api.pause();selectLayer(+t.value);api.seek(focusTime());return}
   if(["when","duration"].includes(k))return;
   if(t.type==="number"&&(!t.value||!t.checkValidity())){paint();return}
   const v=t.type==="number"?+t.value:t.type==="checkbox"?t.checked:t.value;
   snap();
   if(k==="floor"){st.sc.arena??={};st.sc.arena.backgroundImage=v;el.querySelector(".flr").dataset.refresh="1"}
   else if(k==="secs")step.secs=v;
   else if(["begin","until","strike15","move0","move1"].includes(k)){
     const time=adjustTime(step,st.who,layers[which],k,v);changed(true,time/100);return;
   }else if(k.startsWith("way")){
     const pair=step.paths[st.who][+k.slice(3,-1)];
     pair[k.endsWith("x")?0:1]=v;const len=Math.hypot(...pair);
     if(len>300)pair.forEach((n,i)=>pair[i]=Math.round(n*299/len));
   }else{
     const o=layers[which];o[k]=k==="sig"?String(v):v;
     if(k==="a")followTarget();
     if(k==="a"||k==="mode")followArrival(o,step);
     if(k==="size"&&o.type==="donut")o.inside=Math.min(o.inside,o.size);
   }
   changed(["a","b","size","mode"].includes(k)||k.startsWith("way"),["a","mode"].includes(k)?focusTime():api.now());
 };
 host.onclick=e=>{
   const b=e.target.closest("button");if(!b||st.saving)return;
   const k=b.dataset.quick?"add":b.dataset.tool;if(!k)return;
   if(k==="convert"){
     const src=api.original()[Number(host.querySelector("[data-original]").value)];
     if(!src||layers.length>=160)return;
     snap();
     step.objects=step.objects.filter(o=>o!==src.object);
     which=layers.push({begin:0,until:100,strike15:58,hitAt:58,...src.layer})-1;
   }else if(k==="add"){
     if(layers.length>=160)return;
     st.kind=b.dataset.quick||host.querySelector("[data-kind]").value;
     const fx=preset(st.kind,st.who,roles);if(!st.who&&["tag","stack","buster","burst"].includes(fx.type))return;
     snap();which=layers.push(fx)-1;
   }else if(k==="copy"){
     if(layers.length>=160)return;
     snap();const copy=structuredClone(layers[which]);
     if(!copy.a)copy.x=Math.min(900,(copy.x||0)+32);
     which=layers.push(copy)-1;
   }else if(k==="remove"){snap();layers.splice(which,1);which=Math.min(which,layers.length-1)}
   else if(k==="way"||k==="unway"){
     snap();step.paths??={};const path=step.paths[st.who]??=[];
     if(k==="way"&&path.length<16)path.push([0,0]);else if(k==="unway")path.pop();
   }else if(k==="status"){
     const label=host.querySelector("[data-effect]").value.trim();if(!label||step.status.length>=128)return;
     const read=k=>+host.querySelector('[data-prop="'+k+'"]').value;
     if(![...host.querySelectorAll("[data-prop=duration],[data-prop=when]")].every(e=>e.value&&e.reportValidity()))return;
     host.querySelector("[data-effect]").value="";snap();step.status.push({role:st.who,label,begin:read("when"),duration:read("duration")});
   }else if(k.startsWith("rm")){snap();step.status.splice(+k.slice(2),1)}
   if(["add","copy","remove","convert"].includes(k))followTarget();
   changed(true,["add","copy","remove","convert"].includes(k)?focusTime():1);
 };
 const base=studio(el,st,{...api,refresh,index:()=>which,select:selectLayer,name:label});
 const routeUI=routes(el,st,roles,{...api,paint,changed,render:()=>canvas.render()});
 const canvas={
   render(){base.render();routeUI.render()},
   sync(time,playing){base.sync(time,playing);routeUI.sync(time,playing)},
   showOriginal:base.showOriginal
 };
 paint();return canvas;
}
