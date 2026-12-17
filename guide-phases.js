function drillOnly(blocks,start){
  let i=start;
  while(blocks[i]?.t==="drill")i++;
  return i>start && (!blocks[i] || blocks[i].t==="h");
}

// 階段跨越一般標題。前置知識依 h3 / h4 層級結束，子標題仍可從目錄進入。
function outline(blocks) {
  const phases=[], links=[], owners=new Map(), parents=new Map(), drillsOnly=new Set();
  // 連續的前置知識先暫存，等下一個一般段落或階段決定推薦位置。閱讀進度仍依原文。
  let phase, stack=[], pending=[];
  for(const [i,b] of blocks.entries()){
    if(b.t==="h"){
      stack=stack.filter(k=>b.sub && !k.sub);
      if(b.phase){
        phase={...b,number:phases.length+1,prereqs:pending};
        pending=[];
        phases.push(phase);
        links.push(phase);
      }else if(b.kb){
        links.push(b);
        pending.push(b);
      }else if(phase && !stack.length){
        phase.prereqs.push(...pending);
        pending=[];
        if(drillOnly(blocks,i+1))drillsOnly.add(b.id);
      }
    }
    // 目錄分組與「建議先讀」分開。知識標題和內文都由該篇知識持有。
    const owner=b.t==="h" && b.kb ? b : stack.at(-1)||phase;
    if(owner)owners.set(b.id,owner);
    if(stack.length)parents.set(b.id,stack.slice());
    if(b.t==="h" && b.kb)stack.push(b);
  }
  phase?.prereqs.push(...pending);
  return {phases,links,owners,parents,drillsOnly};
}

export function mountPhases(art,blocks,{esc,key,study,go,refresh,select,read,write}){
  if(!blocks.some(b=>b.t==="h" && b.phase))return null;
  const {phases,links,owners,parents,drillsOnly}=outline(blocks),total=phases.length;
  const nodes=new Map([...art.querySelectorAll(".vb")].map(n=>[n.dataset.vb,n]));
  const books=new Map(), tocLinks=new Map(), prefix="guide-kb:"+key+":";
  const title=b=>esc(b.text.trim()||"未命名");
  const star=b=>b.key?' <span class="g-star">★</span>':"";
  const target=b=>'data-phase-target="'+esc(b.id)+'"';
  art.classList.add("g-phased");
  const bar=document.createElement("nav");
  bar.className="g-progress";
  bar.setAttribute("aria-label","攻略階段");
  bar.innerHTML=`<button class="g-progress-toggle" aria-expanded="false" aria-controls="g-phase-list"><span></span></button>
    <div class="g-phase-list" id="g-phase-list">${links.map(b=>b.kb?
      `<button class="g-book" ${target(b)} title="${title(b)}" aria-label="前置知識：${title(b)}">📖<span>${title(b)}</span></button>`:
      `<button class="g-phase" ${target(b)} title="${title(b)}"><span>${title(b)}</span>${star(b)}</button>`).join("")}</div>
    <strong class="g-phase-count"></strong>`;
  art.prepend(bar);
  const toggle=bar.querySelector(".g-progress-toggle"),list=bar.querySelector(".g-phase-list");
  const steps=[...list.querySelectorAll("button")];
  function close(){toggle.setAttribute("aria-expanded","false")}
  toggle.onclick=()=>toggle.setAttribute("aria-expanded",String(toggle.getAttribute("aria-expanded")!=="true"));
  bar.onkeydown=e=>{if(e.key==="Escape"){close();toggle.focus({preventScroll:true})}};
  bar.onfocusout=e=>{if(!bar.contains(e.relatedTarget))close()};
  function follow(e){
    const btn=e.target.closest("[data-phase-target]");
    if(!btn)return;
    close();
    go(btn.dataset.phaseTarget);
  }
  bar.onclick=follow;
  const children=[];
  let reading;
  function foldToc(){
    const active=owners.get(reading);
    for(const {link,owner,id} of children){
      const visible=active===owner && (!owner.kb || study || books.get(owner.id)?.open);
      link.classList.toggle("g-folded",!visible || (drillsOnly.has(id) && tocLinks.has(owner.id)));
    }
    for(const [id,anchors] of tocLinks){
      for(const a of anchors)a.classList.toggle("g-current-group",id===active?.id);
    }
  }
  function sync(id){
    reading=id;
    foldToc();
    const current=owners.get(id),n=current?.number||0;
    bar.querySelector(".g-phase-count").textContent=current?.kb?"前置知識":n+" / "+total;
    toggle.querySelector("span").textContent=current?.kb?"前置知識 · "+current.text:current?
      "階段 "+n+"/"+total+" · "+current.text+(current.key?" ★":""):"導讀 0/"+total;
    bar.style.setProperty("--progress",n/total*100+"%");
    steps.forEach((btn,i)=>{
      btn.classList.toggle("done",links[i].number<n);
      if(links[i]===current)btn.setAttribute("aria-current","step");else btn.removeAttribute("aria-current");
    });
    const active=steps[links.indexOf(current)];
    if(active && list.scrollWidth>list.clientWidth){
      const r=active.getBoundingClientRect(),view=list.getBoundingClientRect();
      if(r.left<view.left||r.right>view.right)list.scrollLeft+=r.left-view.left-(view.width-r.width)/2;
    }
  }
  const marks=new Map();
  for(const b of links){
    marks.set(b.id,b);
    const node=nodes.get(b.id);
    if(!node)continue; // 逐步閱讀只掛載當節
    const heading=node.querySelector(".bh");
    if(b.phase){
      if(!b.span && !b.prereqs.length)continue;
      const note=document.createElement("div");
      note.className="g-phase-note";
      if(b.span){
        const time=document.createElement("span");
        time.textContent=b.span;
        note.append(time);
      }
      if(b.prereqs.length){
        const prereqs=document.createElement("div");
        prereqs.className="g-prereqs";
        prereqs.innerHTML="建議先讀 "+b.prereqs.map(k=>`<button ${target(k)}>📖 ${title(k)}</button>`).join("");
        prereqs.onclick=follow;
        note.append(prereqs);
      }
      heading.after(note);
    }else{
      node.classList.add("g-kb");
      if(study){heading.prepend("📖 前置知識：");continue}
      const button=document.createElement("button");
      button.className="g-kb-toggle";
      button.title=b.text;
      button.innerHTML=`<span>📖 前置知識：${title(b)}</span><small></small>`;
      if(heading.firstChild?.nodeType===Node.TEXT_NODE)heading.firstChild.remove();
      heading.prepend(button);
      books.set(b.id,{button,open:read(prefix+b.id,false)===true});
      button.onclick=()=>{
        const open=!books.get(b.id).open;
        setOpen(b.id,open);
        paint();
        select(open?b.id:null);
      };
    }
  }
  for(const a of document.querySelectorAll(".toc a.sub,.tocm a.sub")){
    const id=a.hash.slice(3),mark=marks.get(id);
    if(mark){
      if(!tocLinks.has(id))tocLinks.set(id,[]);
      tocLinks.get(id).push(a);
      a.classList.add("g-toc-group");
      a.prepend(mark.kb?"📖 ":mark.number+". "+(mark.key?"★ ":""));
      if(mark.kb){
        a.classList.add("g-toc-book");
        a.title=a.textContent;
      }
    }else if(owners.has(id)){
      a.classList.add("g-toc-child");
      children.push({link:a,owner:owners.get(id),id});
    }
  }
  function setOpen(id,open){
    const book=books.get(id);
    if(!book||book.open===open)return;
    book.open=open;
    write(prefix+id,open);
  }
  function paint(){
    for(const {button,open} of books.values()){
      button.setAttribute("aria-expanded",String(open));
      button.querySelector("small").textContent=open?"收合":"展開了解為什麼要這樣站";
    }
    for(const [id,chain] of parents){
      const el=nodes.get(id);
      if(!el)continue;
      el.classList.add("g-kb-body");
      el.hidden=chain.some(k=>!books.get(k.id)?.open);
    }
    // 並排站位圖的外框也隨內容收合。
    for(const group of art.querySelectorAll(".sg")){
      for(const col of group.children)col.hidden=!col.querySelector(".vb:not([hidden])");
      group.hidden=![...group.children].some(col=>!col.hidden);
    }
    foldToc();
    refresh();
  }
  function reveal(id){
    if(study)return;
    for(const k of parents.get(id)||[])setOpen(k.id,true);
    setOpen(id,true);
    if(books.has(id)||parents.has(id))paint();
  }
  if(!study && books.size)paint();
  return {sync,reveal,linksFor:id=>tocLinks.get(owners.get(id)?.id)};
}
