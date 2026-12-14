// 不連線 AI。匯入與比對的結果只交給編輯草稿，不能從此處寫入 Firestore。
const brief=`請用繁體中文整理我提供的 FF14 攻略，保留角色、地標、時間、條件、例外與機制順序。疑義請另列，勿猜測。回傳一份 Markdown 檔。先交代難點，再按實戰順序寫出觀察、判斷與走位。格式如下

# 章名
章節導讀

## 大機制
事前約定

### 步驟名稱
觀察重點

- [情況 A] 處理方式
- [情況 B] 處理方式

> 注意事項

可以使用 Markdown 表格，獨立一行的 YouTube 或 Bilibili 影片連結。`;
function parse(raw,api){
  const blocks=[],lines=raw.trim().replace(/\r/g,"").split("\n");
  let buf=[],title="";
  const push=(t,data)=>blocks.push({id:api.uid(),t,...data});
  function flush(){
    if(!buf.length)return;
    if(buf.every(x=>/^[-*] /.test(x))&&!buf.some(x=>/^- \[/.test(x))){
      const items=buf.map(x=>x.slice(2));
      if(items.some(x=>x.length>400)||items.length>50)throw Error("條列最多 50 項，每項 400 字，請拆開。");
      push("ul",{items});
    }else{
      const text=buf.join("\n");
      if(text.length>4000)throw Error("段落超過 4000 字，請用空行分隔。");
      push("p",{text});
    }
    buf=[];
  }
  for(const line of lines){
    const s=line.trim(),h=s.match(/^(#{1,6})\s+(.+)/);
    if(h){
      flush();
      if(h[1]==="#"&&!blocks.length&&!title){title=h[2];continue}
      if(h[2].length>120)throw Error("小標題最多 120 字");
      push("h",{text:h[2],sub:h[1].length>=3});continue;
    }
    if(!s){flush();continue}
    const link=s.match(/^\[([^\]]*)\]\((https?:\/\/[^)]+)\)$/);
    const v=api.parseVideo(link?link[2]:s);
    if(v){flush();push("video",{...v,cap:link?.[1]?.slice(0,120)||""});continue}
    if(/^!\[/.test(s))throw Error("圖片請用編輯器的圖片工具上傳。請先移除圖片語法。");
    const kind=l=>/^- \[/.test(l)?1:/^> /.test(l)?2:l.startsWith("|")?3:/^[-*] /.test(l)?4:0;
    if(buf.length&&kind(buf[0])!==kind(s))flush();
    buf.push(s);
  }
  flush();
  if(title.length>80)throw Error("篇名最多 80 字");
  return {title,blocks};
}
function fields(d){
  const list=[];
  const add=(obj,prop,id,label,max)=>{
    const before=obj[prop];
    if(typeof before==="string"&&before.trim())list.push({id,label,before,max,set:x=>obj[prop]=x});
  };
  add(d,"title","title","篇名",80);
  d.blocks.forEach((b,i)=>{
    const tag=(i+1)+" · ";
    if(["p","h"].includes(b.t))add(b,"text",b.id+".text",tag+(b.t==="p"?"段落":"標題"),b.t==="h"?120:4000);
    else if(b.t==="ul")b.items.forEach((x,n)=>add(b.items,n,b.id+".item."+n,tag+"條列 "+(n+1),400));
    else add(b,"cap",b.id+".cap",tag+"說明",120);
  });
  return list;
}
export function openCopyDesk(api,mode,c,apply,id){
  const {esc}=api,dlg=document.createElement("dialog"),d=c.draft;
  const find=s=>dlg.querySelector(s),all=s=>[...dlg.querySelectorAll(s)];
  const title={draft:"帶入草稿",send:"交給 AI 潤稿",review:"比對回稿",status:"小隊狀態"}[mode];
  dlg.className="g-dialog";dlg.setAttribute("aria-label",title);
  dlg.innerHTML=`<header><h2>${title}</h2><button class="btn" aria-label="關閉">✕</button></header><section></section><footer><span role="status"></span><button class="btn primary" id="g-apply">套用至草稿</button></footer>`;
  document.body.append(dlg);dlg.onclose=()=>dlg.remove();find("header button").onclick=()=>dlg.close();
  const body=find("section"),note=find("footer span"),ok=find("#g-apply");
  const hint=t=>note.textContent=t;
  const update=fn=>{
    if(api.ctx().draft!==d||!api.ctx().canWrite)return hint("文章或權限已變更，請重新開啟。");
    dlg.close();apply(fn);
  };
  const copy=async txt=>{
    try{await navigator.clipboard.writeText(txt);hint("已複製")}
    catch{const area=document.createElement("textarea");body.append(area);area.value=txt;area.select();hint("請按 Ctrl / ⌘ + C 複製")}
  };
  dlg.showModal();
  if(mode==="status"){
    const b=d.blocks.find(x=>x.id===id);if(!b)return dlg.close();
    const versions=b.t==="xp"?api.xpEntries(b):api.rowXp(b.row);
    const marks=structuredClone(b.marks||[]);
    body.innerHTML=`<p>狀態只在指定的站位版本與步驟出現，同一人可加入多個。小隊排序由各團員自行調整。</p><div class="g-row"><label>版本<select class="f" id="g-ver">${versions.map((v,i)=>`<option value="${i}">${esc(v.label||"站位圖")}</option>`).join("")}</select></label><label>第幾步<input class="f" type="number" min="1" max="999" id="g-step" value="${(c.xpState[id]?.i||0)+1}"></label><label>隊員<select class="f" id="g-who">${c.roles.map(x=>`<option>${x}</option>`).join("")}</select></label><label>狀態<input class="f" id="g-debuff" maxlength="12" placeholder="例如 雷翼"></label><button class="btn" id="g-add">＋ 加入</button></div><div id="g-marks"></div>`;
    find("#g-ver").value=c.xpState[id]?.v??b.v??0;
    const paint=()=>{
      find("#g-marks").innerHTML=marks.map((m,i)=>`<p>${esc(versions[m.v]?.label||"版本 "+(m.v+1))}　步驟 ${m.step}　<b>${esc(m.role)}</b>　${esc(m.label)}　<button class="btn" data-rm="${i}">移除</button></p>`).join("");
      all("[data-rm]").forEach(btn=>btn.onclick=()=>{marks.splice(+btn.dataset.rm,1);paint()});
      hint("已加入 "+marks.length+" 筆");
    };
    find("#g-add").onclick=()=>{
      const m={role:find("#g-who").value,step:+find("#g-step").value,label:find("#g-debuff").value.trim(),v:+find("#g-ver").value};
      if(!versions[m.v]||!m.label||!Number.isInteger(m.step)||m.step<1||m.step>999||marks.length>=128)return hint("請核對站位圖、步驟與狀態，最多 128 筆。");
      marks.push(m);find("#g-debuff").value="";paint();
    };
    paint();ok.onclick=()=>update(()=>{b.marks=marks});return;
  }
  const rows=fields(d),chapter=c.g.id;
  if(mode==="send"){
    const data=JSON.stringify({format:"nael-copy-v1",chapter,instruction:"以台灣繁體中文潤飾攻略，保留角色、地標、秒數、條件、例外、語法、連結和判定順序。只回傳同格式 JSON 檔。保留 chapter、id、before，修改放在 after，未改留空。",fields:rows.map(({set,...x})=>({...x,after:""}))},null,2);
    body.innerHTML=`<p>把潤稿檔交給 ChatGPT，收到修改後用「比對回稿」逐筆核對。只含本篇文字及文內連結，不含媒體、站位與私人筆記。</p><button class="btn" id="g-copy">複製潤稿內容</button><div class="g-paper">${rows.map(r=>`<small>${r.label}</small><p>${esc(r.before)}</p>`).join("")}</div>`;
    hint(rows.length+" 個文字欄位");find("#g-copy").onclick=()=>copy(data);ok.textContent="下載潤稿檔";
    ok.onclick=()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type:"application/json"}));a.download="guide-copy.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)};return;
  }
  const add=mode==="draft";
  body.innerHTML=`<div class="g-row"><input type="file" aria-label="讀取檔案" accept="${add?".txt,.md":".json,.txt"}">${add?'<button class="btn" id="g-format">複製交稿要求</button>':""}</div><div class="g-cols"><textarea class="f" aria-label="稿件" placeholder="${add?"貼上純文字或 Markdown，空行分段":"貼入 JSON 回稿"}"></textarea><div class="g-paper"></div></div>`;
  const area=find("textarea"),paper=find(".g-paper");ok.disabled=true;
  if(add)find("#g-format").onclick=()=>copy(brief);
  function show(){
    ok.disabled=true;paper.replaceChildren();paper.scrollTop=0;hint("");
    if(!area.value.trim())return hint(add?"新增到本篇尾端，原段落會保留。":"選擇回稿檔，或貼上完整 JSON。");
    try{
      if(add){
        const p=parse(area.value,api),empty=!d.blocks.length&&(!d.title||d.title==="未命名攻略");
        if(p.title&&!empty)p.blocks.unshift({id:api.uid(),t:"h",text:p.title});
        if(p.blocks.length+d.blocks.length>300)throw Error("加入後會超過 300 段，請分篇。");
        paper.innerHTML=(empty?`<h3>${esc(p.title)}</h3>`:"")+p.blocks.map(b=>`<small>${({p:"段落",ul:"條列",h:"小標題",video:"影片"})[b.t]}</small><p>${esc(b.text||b.items?.join("\n")||b.cap||b.vid)}</p>`).join("");
        ok.textContent="加入文章末尾";ok.disabled=!p.blocks.length;
        hint("新增 "+p.blocks.length+" 段，保留原文。");
        ok.onclick=()=>update(()=>{if(empty&&p.title)d.title=p.title;d.blocks.push(...p.blocks)});return;
      }
      const pack=JSON.parse(area.value.trim().replace(/^```(?:json)?/i,"").replace(/```$/,""));
      if(pack?.format!=="nael-copy-v1"||pack.chapter!==chapter||!Array.isArray(pack.fields))throw Error("請確認是本篇的潤稿檔。");
      const orig=new Map(rows.map(r=>[r.id,r])),seen=new Set(),diff=[];
      for(const f of pack.fields){
        if(!f||typeof f.id!=="string"||typeof f.before!=="string"||typeof f.after!=="string"||seen.has(f.id))throw Error("回稿欄位不完整或重複。");
        seen.add(f.id);const item=orig.get(f.id);
        if(!f.after.trim()||f.before===f.after||item?.before===f.after)continue;
        diff.push({item,after:f.after,lock:!item||item.before!==f.before});
      }
      if(!diff.length)return hint("沒有需要套用的修改");
      paper.innerHTML=diff.map(({item,after,lock},i)=>`<div class="g-diff"><label><input type="checkbox" value="${i}" ${lock?"disabled":"checked"}> ${esc(item?.label||"已移除")} ${lock?"· 原文已變更，已鎖定":""}</label><del>${esc(item?.before)}</del><textarea aria-label="潤稿建議" ${lock?"disabled":""}>${esc(after)}</textarea></div>`).join("");
      const selected=()=>all(".g-diff input:checked").map(box=>({item:diff[+box.value].item,t:box.closest("div").querySelector("textarea").value}));
      const count=()=>{const list=selected(),bad=list.some(x=>!x.t.trim()||x.t.length>x.item.max);ok.disabled=!list.length||bad;hint(bad?"修改超出長度或空白，請調整。":`選取 ${list.length} / ${diff.length} 筆。可直接精修建議。`)};
      paper.oninput=count;count();
      ok.onclick=()=>update(()=>selected().forEach(x=>x.item.set(x.t)));
    }catch(e){hint(e instanceof SyntaxError?"無法解析回稿，請選擇完整的 JSON。":e.message)}
  }
  show();area.oninput=show;
  find("input[type=file]").onchange=async e=>{const file=e.target.files[0];if(!file)return;try{area.value=await file.text();show()}catch{hint("無法讀取檔案")}};
}
