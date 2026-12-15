// 一個版本下的不同解法。條件與答題紀錄分開，讀者的練習不寫回攻略。
export {esc, name, cue, choose, button, distinct, testable};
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
export function branchReader(el,st,api){
 const {book,branch:i}=st;
 const root=el.querySelector(".arena-branch-reader");
 if(!root||book.length<2){root?.remove();return}
 const ready=testable(book),quiz=st.quiz;
 const labels=book.map((s,j)=>name(s,j));
 const ask=quiz?.asking;
 if(ask){
   const xs=[...new Set(ready.map(j=>labels[j]))];
   root.innerHTML=`<div class="arena-branch-question"><div class="arena-branch-switch"><b>隨機預習　·　第 ${quiz.total+1} 題</b>${button("close","結束")}</div><p>${esc(cue(book[quiz.index]))}</p>
    <div class="arena-branch-options">${xs.map(x=>button("answer",x,`data-answer="${esc(x)}"`)).join("")}</div>
    <small>作答後播放走位　·　答對 ${quiz.right} / ${quiz.total}</small></div>`
 }else{
   const control=book.length<=4?`<div class="arena-branch-tabs">${labels.map((x,j)=>button("pick",x,`data-pick="${j}" aria-pressed="${i===j}"`)).join("")}</div>`:
      `<select aria-label="選擇情境">${labels.map((x,j)=>`<option value="${j}" ${i===j?"selected":""}>${esc(x)}</option>`).join("")}</select>`;
   const message=quiz?`<div role="status" class="arena-branch-result ${quiz.correct?"":"miss"}"><strong>${quiz.correct?"答對了":"再看一次"}　·　${quiz.right} / ${quiz.total}</strong><p>${esc(cue(book[i]))} → ${esc(labels[i])}</p></div>`:"";
   root.innerHTML=message+`<div class="arena-branch-switch">${quiz?button("close","回到選讀"):control}${button("random",quiz?"下一題":ready.length?"隨機預習":"隨機演練")}</div>`+
    (!quiz&&cue(book[i])?`<div class="arena-branch-cue">${esc(cue(book[i]))}</div>`:"");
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
