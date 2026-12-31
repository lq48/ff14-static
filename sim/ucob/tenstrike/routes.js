// This board is also available on phones without WebGL. Use only the fixed
// roster and the validated plan, never URL parameters as markup.
function mountTenstrikeRoutes(dialog, {launch,onChange=()=>{}}){
 const {names,ids,pads,sides,retreats,plans,routePoint}=tenstrikeModel
 const $=id=>dialog.querySelector('#'+id),unit=300/21,pi=Math.PI
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
 dialog.innerHTML=`
 <style>
 #tsOpen{background:#163346;border-color:#3c7187;color:#a3edff;font-weight:bold}
 #tsRoutes{background:#0c1626;color:#edf3ff;border:1px solid #344760;border-radius:18px;padding:0;width:min(1020px,97vw);max-width:none;max-height:96dvh;overscroll-behavior:contain}
 #tsRoutes::backdrop{background:#020712da}
 #tsRoutes .tsHead{display:flex;align-items:center;justify-content:space-between;padding:12px 20px;border-bottom:1px solid #273a52;gap:10px}
 #tsRoutes h2{font-size:19px;letter-spacing:1px}
 #tsRoutes .tsGrid{display:grid;grid-template-columns:minmax(0,1fr) 310px}
 #tsRoutes .tsLeft{background:radial-gradient(ellipse at 50% 45%,#192e49,#091321 76%);min-width:0;padding:6px 12px 14px}
 #tsRoutes svg{display:block;width:100%;height:clamp(358px,65dvh,605px);user-select:none}
 #tsRoutes .tsPick,#tsRoutes .tsBelow{display:grid;gap:10px}
 #tsRoutes .tsRail{border-left:1px solid #283a50;padding:17px;display:flex;flex-direction:column;gap:13px}
 #tsRoutes .tsG{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}
 #tsRoutes button{font-size:14px;padding:9px 10px;white-space:nowrap}
 #tsRoutes button:disabled{opacity:.45;cursor:default}
 #tsRoutes button[aria-pressed=true]{background:#20344a;color:#ffda91;border-color:#dfb66b}
 #tsRoutes #tsMarks button[aria-pressed=true]{background:#432c5c;border-color:#d49bff;color:#f1d6ff}
 #tsRoutes .tsRow{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
 #tsRoutes #tsRoles{display:grid;gap:6px}
 #tsRoutes #tsRoles button{display:flex;align-items:center;justify-content:space-between;border-left:3px solid var(--row);padding:6px 10px}
 #tsRoutes #tsRoles button span{color:var(--row);font-weight:bold}
 #tsRoutes #tsRoles button[aria-pressed=true]{background:#26394d;box-shadow:inset 0 0 0 1px var(--row)}
 #tsRoutes .tsCaption{font-size:13px;line-height:1.6;color:#b3c7de}
 #tsRoutes #tsPlay{min-width:70px;background:#ffda91;color:#101828;font-weight:bold}
 #tsRoutes #tsSeek{width:100%;display:block;margin:6px 0 12px}
 #tsRoutes #tsTime{font:600 15px monospace;color:#ffda91}
 #tsRoutes .tsLaunch{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:6px;margin-top:auto}
 #tsRoutes #tsApply{background:#174239;border-color:#3a8f80;color:#a5ffe3;font-weight:bold;padding:10px}
 #tsRoutes .tsPhases{display:flex;gap:5px;flex-wrap:wrap;align-items:center}
 #tsRoutes #tsAll{padding:4px 10px;font-size:12px}
 #tsRoutes #tsLegend{display:flex;justify-content:center;gap:6px 18px;font-size:13px;flex-wrap:wrap}
 @media(max-width:800px){
 #tsRoutes .tsGrid{grid-template-columns:minmax(0,1fr)}
 #tsRoutes .tsHead{padding:9px 12px}#tsRoutes h2{font-size:16px}
 #tsRoutes svg{height:min(94vw,55dvh)}
 #tsRoutes .tsRail{display:contents}
 #tsRoutes .tsPick{grid-row:1;padding:12px 12px 4px}
 #tsRoutes .tsBelow{padding:12px}
 #tsRoutes #tsRoles button{flex-wrap:wrap;gap:3px}
 #tsRoutes #tsRoles{grid-template-columns:1fr 1fr}
 #tsRoutes #tsRoles button{padding:6px;font-size:13px}
 #tsRoutes .tsPhases button{font-size:13px;padding:6px 8px}
 #tsRoutes .tsLeft{padding:4px 8px 10px}
 }

 #tsRoutes .tsPick .tsG button{font-weight:700;min-height:38px}
 #tsRoutes button:focus-visible,#tsRoutes select:focus-visible,#tsRoutes input:focus-visible{outline:2px solid #ffda91;outline-offset:2px}
 #tsRoutes #tsRoles button span{min-width:24px}
 #tsRoutes .tsBelow{flex:1;grid-template-rows:auto auto 1fr auto;align-content:start}
 #tsRoutes #tsTip{min-height:3em}
 #tsRoutes #tsPhase{font-size:15px}
 #tsRoutes .tsHead{gap:6px;flex-wrap:wrap}
 #tsRoutes .tsHead a{color:#88e3f1;text-decoration:underline;font-size:14px}
 #tsRoutes .tsNew{display:flex;align-items:center;gap:16px}
 @media(max-width:800px){
 #tsRoutes #tsRoles button{display:grid;grid-template-columns:1fr;justify-items:start;gap:0;padding:4px 8px}
 #tsRoutes .tsBelow{grid-template-rows:auto auto auto auto}
 #tsRoutes .tsPhases{justify-content:center}
 #tsRoutes .tsPick .tsCaption{font-size:12px}
 #tsRoutes .tsPick{gap:7px}
 }
 @media(max-width:340px){
 #tsRoutes .tsPick,#tsRoutes .tsBelow{min-width:0;padding-inline:8px}
 #tsRoutes .tsPick .tsG button{padding-inline:3px}
 #tsRoutes #tsRoles{grid-template-columns:minmax(0,1fr)}
 #tsRoutes #tsRoles button{display:flex;gap:4px;white-space:normal;padding:7px 8px}
 }
 </style>
  <div class="tsHead"><h2 id="tsRouteTitle">連擊　八人移動路線</h2><div class="tsNew"><a href="tenstrike.html" id="tsGuide" target="_blank" rel="noopener">補位圖解 ↗</a><button id="tsClose">關閉 ✕</button></div></div>
 <div class="tsGrid">
 <div class="tsLeft">
 <div class="tsRow"><b id="tsPhase"></b><span id="tsTime"></span></div>
 <svg viewBox="-344 -344 688 688" role="img" aria-label="北方朝上，三個拘束器與八人移動路線"></svg>
 <div id="tsLegend"><span style="color:#e0a0ff">◆ 第一球</span><span style="color:#64e0ff">■ 第二球</span><span style="color:#ffd38c">● 外側分散</span></div>
 <input type="range" id="tsSeek" aria-label="連擊路線時間" min="8.3" max="18.3" step=".01">
 <div class="tsPhases"><button id="tsPlay">播放</button><button data-at="8.3">V 字</button><button data-at="13.8">第一球</button><button data-at="14.31">換位</button><button data-at="18.3">第二球</button><select id="tsSpeed" aria-label="路線播放速度"><option value=".25">0.25 ×</option><option selected value=".5">0.5 ×</option><option value="1">1 ×</option></select></div>
 </div>
 <div class="tsRail">
 <div class="tsPick"><div class="tsRow"><strong>指定紫標</strong><small id="tsCount" aria-live="polite"></small></div>
 <div class="tsG" id="tsMarks"></div>
 <div class="tsCaption">上排為左組，下排為右組，各自由北到南。點第 4 人會換掉最早選的人。</div></div>
 <div class="tsBelow"><div class="tsRow"><strong>追蹤職位</strong><button id="tsAll">全部</button></div>
 <div id="tsRoles"></div>
 <div id="tsTip" class="tsCaption"></div>
 <div class="tsLaunch"><button id="tsDemo">3D 示範這組</button><button id="tsApply">用這組練習</button></div></div>
 </div></div>`
 const board=dialog.querySelector('svg')
 const stages=[...dialog.querySelectorAll('[data-at]')]
 const marks=[],roster=[],palette=['#e0a0ff','#64e0ff','#ffd38c'],padNames=['① 左上','② 右上','③ 正南']
 let choice=[],plan,focus=-1,stamp=0,now=8.3,playing=false,frame=0
 const fixed=(n)=>n.toFixed(1)
 const xy=([x,y])=>[x,-y]
 function pt(p){return xy(p).join(',')}
 function arrow(p,q,color,cut,width,dash){
  const len=dist(p,q)
  if(len<=cut+6)return ''
  const [x,y]=xy(p),[a,b]=xy(q)
  const end=len-cut
  return '<g transform="translate('+x+' '+y+') rotate('+Math.atan2(b-y,a-x)*180/pi+')" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M0 0H'+end+'" stroke="#061024" stroke-width="'+(width+3)+'" opacity=".75"/><path d="M0 0H'+end+'" stroke="'+color+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'"/><path d="M'+(end-10)+' -6L'+end+' 0l-10 6" stroke="'+color+'" stroke-width="3"/></g>'
 }
 function drawBoard(){
  const secondLeg=now>14.3,stage=now<=8.3?0:now<12.29?1:!secondLeg?2:now<17.6?3:4
  $('tsTime').textContent=fixed(now)+' 秒'
  $('tsSeek').value=now
  $('tsPhase').textContent=['V 字起站','分散就位','第一球 · 等待爆炸','紫標直退，補位側進','第二球 · 外側保持分散'][stage]
  $('tsTip').textContent=secondLeg?'紫標沿球路直退，補位從側面進圈。兩位外側玩家留在原地，等隕石流結束。':'虛線大圈為 8 米爆炸範圍。等第一球炸完再進圈，避免擋在球路上。'
  stages.forEach((b,i)=>b.setAttribute('aria-pressed',String([0,0,1,2,3][stage]===i)))
  let layer='<circle r="300" fill="#0e2037" stroke="#6f8eae" stroke-width="2"/><circle r="293" fill="none" stroke="#324b68"/>'
  for(let j=0;j<24;j++)layer+='<path transform="rotate('+j*15+')" d="M0 -299v'+(j%3?6:13)+'" stroke="#809bb6" stroke-width="2"/>'
  layer+='<path d="M0 -289V289M-289 0H289" stroke="#314661" stroke-dasharray="4 7"/><g text-anchor="middle" dominant-baseline="central" font-weight="bold" font-family="Microsoft JhengHei, sans-serif">'
  layer+='<text y="-321" fill="#ffda91" font-size="23">A 北</text>'
  if(!plan){board.innerHTML=layer+'<text fill="#ffda91" font-size="24">請選滿三位紫標</text></g>';return}
  const width=board.clientWidth,small=width<450,sz=small?24:19
  pads.forEach((p,k)=>{
   const [x,y]=xy(p),u=xy(retreats[k])
   layer+='<path d="M0 0L'+u+'" stroke="#6c8cac" stroke-dasharray="5 6" stroke-width="2"/><g transform="translate('+x+' '+y+')"><circle r="'+unit*8+'" fill="#d192fb0c" stroke="#bf88d39c" stroke-dasharray="7 6" stroke-width="1.7"/><circle r="'+unit*2+'" fill="#164863" stroke="#55dcff" stroke-width="2.5"/><circle r="'+(unit*2-5)+'" fill="none" stroke="#5caccb"/><text fill="#ade9ff" font-size="26" x="'+[-46,46,0][k]+'" y="'+(k===2?-56:-8)+'">'+['①','②','③'][k]+'</text></g>'
  })
  layer+='<circle r="23" fill="#192f47" stroke="#4b6c90"/><text fill="#aac1d7" font-size="17">雙塔</text>'
  const players=ids.map(i=>{
   const path=plan.paths[i],a=path[secondLeg?3:1][1],b=path[secondLeg?4:2][1],pos=routePoint(path,now)
   const type=plan.primary.includes(i)?0:plan.reserve.includes(i)?1:2
   return {i,a,b,pos,type,color:palette[type]}
  }).sort((a,b)=>Number(a.i===focus)-Number(b.i===focus))
  for(const {i,a,b,pos,color,type} of players){
   layer+='<g opacity="'+(focus===-1||i===focus?1:.13)+'">'
   if(dist(a,b)>0){
    layer+='<circle cx="'+a[0]+'" cy="'+(-a[1])+'" r="5" fill="'+color+'"/>'
    const cut=dist(pos,b)<35||secondLeg&&type===1?30:9
    layer+=arrow(a,b,color,cut,i===focus?5:3,'7 7')
    if(dist(a,pos)>4)layer+='<path d="M'+pt(a)+'L'+pt(pos)+'" stroke="'+color+'" stroke-width="'+(i===focus?5:3)+'" fill="none"/>'
   }
   layer+='</g>'
  }
  const f=secondLeg?(now-15.5)/2.8:(now-11.4)/2.9
  if(f>=0&&f<1)for(const p of pads)layer+='<circle cx="'+p[0]*f+'" cy="'+(-p[1]*f)+'" r="10" fill="#080818" stroke="#e7ceff" stroke-width="3"/>'
  for(const {i,pos,color,type} of players){
   const w=small?49:43,h=small?35:30
   layer+='<g transform="translate('+pt(pos)+')" opacity="'+(focus<0||focus===i?1:.47)+'">'
   if(type===0)layer+='<circle r="'+(small?24:21)+'" fill="#392349" stroke="'+color+'" stroke-width="2.4"/><path d="M0 -38l6 7-6 7-6-7Z" fill="'+color+'"/>'
   else layer+='<rect x="'+(-w/2)+'" y="'+(-h/2)+'" width="'+w+'" height="'+h+'" rx="'+(type===1?6:16)+'" fill="'+(type===1?'#0b3243':'#36291e')+'" stroke="'+color+'" stroke-width="2.5" stroke-dasharray="'+(type===1?'none':'5 3')+'"/>'
   layer+='<text font-size="'+sz+'" fill="'+color+'">'+names[i]+'</text></g>'
  }
  board.innerHTML=layer+'</g>'
 }
 function pause(){cancelAnimationFrame(frame);playing=false;$('tsPlay').textContent=now>=18.3?'重播':'播放'}
 function seek(value){now=value;pause();drawBoard()}
 function animate(ms){
  if(!playing)return
  now=Math.min(18.3,now+Math.min(100,ms-stamp)/1000*+$('tsSpeed').value)
  stamp=ms;drawBoard()
  if(now>=18.3)pause()
  else frame=requestAnimationFrame(animate)
 }
 function highlight(i){
  focus=i
  roster.forEach((b,j)=>b.setAttribute('aria-pressed',String(focus===j)))
  $('tsAll').setAttribute('aria-pressed',String(i<0))
  drawBoard()
  const selected=focus<0?'H1':names[focus]
  const qs=plan?new URLSearchParams({purple:plan.primary.map(i=>names[i]).join(',')}):null
  if(qs&&focus>=0)qs.set('role',selected)
  $('tsGuide').href='tenstrike.html'+(qs?'?'+qs:'')
  onChange(plan,focus)
 }
 function refresh(){
  pause()
  plan=plans.find(p=>choice.length===3&&choice.every(i=>p.hit.includes(i)))
  const left=choice.filter(i=>sides[0].includes(i)).length
  $('tsCount').textContent='左 '+left+'　右 '+(choice.length-left)
  marks.forEach((b,i)=>b.setAttribute('aria-pressed',String(choice.includes(i))))
  for(const b of [...stages,$('tsPlay'),$('tsSeek'),$('tsApply'),$('tsDemo')])b.disabled=!plan
  $('tsRoles').replaceChildren()
  $('tsRoles').hidden=!plan
  if(plan)for(const [type,arr] of [plan.primary,plan.reserve,plan.outside].entries())arr.forEach((i,k)=>{
   const b=roster[i],side=plan.paths[i][2][1][0]<0?'左':'右'
   const wait=k<2?(k===0?'左上':'右上'):side+'下'
   const task=type===0?padNames[k]+' → 直退':type===1?wait+'待命 → '+padNames[k]:side+'外側'+(k?'偏南':'中段')+' · 不接球'
   b.innerHTML='<span>'+names[i]+'</span>'+task
   b.style.setProperty('--row',palette[type]);$('tsRoles').append(b)
  })
  highlight(focus)
 }
 sides.flat().forEach(i=>{
  const b=marks[i]=document.createElement('button')
  b.textContent=names[i];b.onclick=()=>{
   choice=choice.includes(i)?choice.filter(x=>x!==i):[...choice.slice(-2),i]
   refresh()
  }
  $('tsMarks').append(b)
  const r=roster[i]=document.createElement('button')
  r.onclick=()=>highlight(focus===i?-1:i)
 })
 $('tsPlay').onclick=()=>{
  if(playing)return pause()
  if(now>=18.3)now=8.3
  playing=true;stamp=performance.now();$('tsPlay').textContent='暫停';frame=requestAnimationFrame(animate)
 }
 $('tsSeek').oninput=e=>seek(+e.target.value)
 stages.forEach(b=>b.onclick=()=>seek(+b.dataset.at))
 $('tsAll').onclick=()=>highlight(-1)

 $('tsApply').onclick=()=>{pause();if(plan)launch(plan,focus,false)}
 $('tsDemo').onclick=()=>{pause();if(plan)launch(plan,focus,true)}
 if(dialog.tagName==='DIALOG'){
  dialog.onkeydown=e=>e.stopPropagation()
  dialog.onclose=pause
  $('tsClose').onclick=()=>dialog.close()
 }else dialog.querySelector('.tsNew').hidden=true
 return {pause,show(initial,role=-1){
  choice=initial.primary.slice()
  focus=role
  now=8.3
  refresh()
 }}
}
