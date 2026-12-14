// 一個版本下的不同解法。條件與答題紀錄分開，讀者的練習不寫回攻略。
import {slotOf} from "./arena-data.js?v=2";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const name=(scene,i)=>scene.scenario?.label?.trim()||"情境 "+(i+1);
const cue=scene=>scene.scenario?.cue?.trim()||"";
const choose=items=>items[Math.floor(Math.random()*items.length)];
const button=(k,text,extra="")=>`<button type="button" data-case="${k}" ${extra}>${esc(text)}</button>`;
function distinct(book){
 const seen=new Map();
 for(const [i,s] of book.entries()){
   const q=cue(s);
   if(q&&seen.has(q)&&seen.get(q)!==name(s,i))return false;
   if(q)seen.set(q,name(s,i))
 }
 return true
}
function testable(book){
 const ready=book.map((s,i)=>i).filter(i=>cue(book[i]));
 return distinct(book)&&new Set(ready.map(i=>name(book[i],i))).size>1?ready:[]
}
function swap(sc,a,b){
 const change=k=>k===a?b:k===b?a:k;
 for(const s of sc.steps){
   for(const player of s.objects){
     if(player.type!=="party")continue;
     const slot=slotOf(player.name);
     if(slot===a||slot===b)player.name=change(slot)
   }
   for(const o of s.layers){
     if(o.a)o.a=change(o.a);
     if(o.b)o.b=change(o.b)
   }
   for(const status of s.status)status.role=change(status.role);
   for(const dict of [s.start,s.paths,s.motion]){
     if(!dict)continue;
     const left=dict[a],right=dict[b];
     delete dict[a];delete dict[b];
     if(right)dict[a]=right;
     if(left)dict[b]=left
   }
 }
}
export function branchEditor(el,st,{select,snap}){
 const panel=el.querySelector(".v24-editor"),{book,branch:i,sc}=st;
 const roles=[...new Set(sc.steps.flatMap(s=>s.objects.filter(o=>o.type==="party").map(o=>slotOf(o.name)).filter(Boolean)))];
 const roleOpts=roles.map(x=>`<option>${x}</option>`).join("");
 panel.innerHTML=`<div class="v24-switch"><select data-case-select aria-label="編輯分支">${book.map((s,j)=>`<option value="${j}" ${i===j?"selected":""}>${j+1} · ${esc(name(s,j))}</option>`).join("")}</select>
   ${button("clone","＋ 複製分支",book.length>=32?"disabled":"")}</div>
   <details ${st.caseOpen?"open":""}><summary>情境與出題 <small>${book.length} 個分支</small></summary>
    <label>分支名稱（作答選項）<input data-case-field="label" maxlength="32" value="${esc(sc.scenario?.label)}" placeholder="例如 分攤後靠近"></label>
    <label>出題線索<input data-case-field="cue" maxlength="140" value="${esc(cue(sc))}" placeholder="例如 台詞或點名條件"></label>
    <small data-ready></small>
    ${roles.length>1?`<div class="v24-swap"><select data-left aria-label="交換隊員一">${roleOpts}</select><span>⇄</span><select data-right aria-label="交換隊員二">${roleOpts}</select>${button("swap","互換走位")}</div>
    <small>只交換這個分支內所有步驟的站位、動線、目標和狀態。請另行核對文字、頭標內容與攻略註記。</small>`:""}
    <div class="v24-end">${button("test","試抽一題")}${book.length>1?button("delete","刪除分支"):""}</div><div data-demo></div>
   </details>`;
 const one=s=>panel.querySelector(s);
 const details=one("details");
 details.ontoggle=()=>{if(details.isConnected)st.caseOpen=details.open};
 const ready=()=>{
   const count=testable(book).length;
   one("[data-ready]").textContent=count?`可抽 ${count} 個情境，沒有線索的分支只供手動選讀。`:!distinct(book)?"同一線索有不同答案，請修改線索。":"至少兩個分支填入不同線索與答案，即可隨機出題。";
   one('[data-case="test"]').disabled=!count
 };
 ready();
 if(one("[data-right]"))one("[data-right]").selectedIndex=1;
 one("[data-case-select]").onchange=e=>{if(!st.saving)select(+e.target.value,st.i)};
 panel.oninput=e=>{
   const field=e.target.dataset.caseField;if(!field||st.saving)return;
   if(!e.target.dataset.before){snap();e.target.dataset.before="1"}
   sc.scenario??={};sc.scenario[field]=e.target.value;
   one("[data-case-select]").options[i].textContent=(i+1)+" · "+name(sc,i);
   el.querySelector('[data-xe="undo"]').disabled=false;
   ready();one("[data-demo]").replaceChildren()
 };
 panel.onclick=e=>{
   const b=e.target.closest("[data-case]");if(!b||st.saving)return;
   const k=b.dataset.case;
   if(k==="clone"&&book.length<32){
     snap(true);
     const cp=structuredClone(sc);
     let n=book.length+1;while(book.some((s,j)=>name(s,j)==="情境 "+n))n++;
     cp.scenario={label:"情境 "+n,cue:""};book.push(cp);
     st.caseOpen=true;select(book.length-1,st.i);
     const input=el.querySelector("[data-case-field=label]");input.focus({preventScroll:true});input.select()
   }else if(k==="delete"&&book.length>1){
     if(!b.dataset.confirm){
       b.dataset.confirm="1";b.textContent="再按一次刪除";
       setTimeout(()=>{b.textContent="刪除分支";delete b.dataset.confirm},3000);return
     }
     snap(true);book.splice(i,1);select(Math.min(i,book.length-1),0)
   }else if(k==="swap"){
     const a=one("[data-left]").value,c=one("[data-right]").value;
     if(a===c)return;
     snap();swap(sc,a,c);st.caseOpen=true;select(i,st.i);
     el.querySelector("[data-demo]").textContent=`已互換 ${a} 和 ${c}，可按復原。`
   }else if(k==="test"){
     const j=choose(testable(book));if(j==null)return;
     one("[data-demo]").textContent=cue(book[j])+" → "+name(book[j],j)
   }
 }
}

export function branchReader(el,st,api){
 const {book,branch:i}=st;
 const root=el.querySelector(".v24-reader");
 if(!root||book.length<2){root?.remove();return}
 const ready=testable(book),quiz=st.quiz;
 const labels=book.map((s,j)=>name(s,j));
 const ask=quiz?.asking;
 if(ask){
   const xs=[...new Set(ready.map(j=>labels[j]))];
   root.innerHTML=`<div class="v24-question"><div class="v24-switch"><b>隨機預習　·　第 ${quiz.total+1} 題</b>${button("close","結束")}</div><p>${esc(cue(book[quiz.index]))}</p>
    <div class="v24-options">${xs.map(x=>button("answer",x,`data-answer="${esc(x)}"`)).join("")}</div>
    <small>作答後播放走位　·　答對 ${quiz.right} / ${quiz.total}</small></div>`
 }else{
   const control=book.length<=4?`<div class="v24-tabs">${labels.map((x,j)=>button("pick",x,`data-pick="${j}" aria-pressed="${i===j}"`)).join("")}</div>`:
      `<select aria-label="選擇情境">${labels.map((x,j)=>`<option value="${j}" ${i===j?"selected":""}>${esc(x)}</option>`).join("")}</select>`;
   const message=quiz?`<div role="status" class="v24-result ${quiz.correct?"":"miss"}"><strong>${quiz.correct?"答對了":"再看一次"}　·　${quiz.right} / ${quiz.total}</strong><p>${esc(cue(book[i]))} → ${esc(labels[i])}</p></div>`:"";
   root.innerHTML=message+`<div class="v24-switch">${quiz?button("close","回到選讀"):control}${button("random",quiz?"下一題":ready.length?"隨機預習":"隨機演練")}</div>`+
    (!quiz&&cue(book[i])?`<div class="v24-cue">${esc(cue(book[i]))}</div>`:"");
   const menu=root.querySelector("select");if(menu)menu.onchange=()=>api.open(+menu.value,false);
 }
 root.onclick=e=>{
   const b=e.target.closest("[data-case]");if(!b)return;
   const key=b.dataset.case;
   if(key==="pick"){api.open(+b.dataset.pick,false);return}
   if(key==="close"){st.quiz=null;api.open(i,false);return}
   if(key==="random"){
     if(!ready.length){api.open(choose(book.map((_,j)=>j).filter(j=>j!==i)),true);return}
     st.quiz={index:choose(ready),asking:true,right:quiz?.right||0,total:quiz?.total||0};
     api.ask();return
   }
   if(key==="answer"&&quiz?.asking){
     quiz.asking=false;quiz.correct=labels[quiz.index]===b.dataset.answer;
     if(quiz.correct)quiz.right++;quiz.total++;
     api.open(quiz.index,true)
   }
 }
}
