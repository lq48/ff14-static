// Keep the original single-key storage values valid in both rooms.
const handleSprintKey=(()=>{
 const storageKey='feidi.practice.sprint.v1'
 const labels={Shift:'Shift',Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',
  Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',CapsLock:'Caps',
  NumpadAdd:'Num+',NumpadSubtract:'Num-',NumpadMultiply:'Num*',NumpadDivide:'Num/',NumpadDecimal:'Num.'}
 const reserved=/^Key[WASDFRQ]$|^Space$/
 for(const k of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')if(!reserved.test('Key'+k))labels['Key'+k]=k
 for(let n=0;n<=9;n++){labels['Digit'+n]=String(n);labels['Numpad'+n]='Num'+n}
 labels.Mouse4='滑鼠 4';labels.Mouse5='滑鼠 5'
 for(const [code,label] of Object.entries(labels)){
  if(code==='Shift')continue
  for(const prefix of ['Shift+','Ctrl+','Ctrl+Shift+'])labels[prefix+code]=prefix+label
 }
 const valid=code=>Object.hasOwn(labels,code)
 const chord=(e,code)=>(e.ctrlKey?'Ctrl+':'')+(e.shiftKey?'Shift+':'')+code
 let shiftAlone=false
 let binding='Shift'
 try{const saved=localStorage.getItem(storageKey);if(valid(saved))binding=saved}catch{}
 const action=$('sprint'),legend=$('legend'),row=document.createElement('div')
 row.style.cssText='display:flex;gap:6px;align-items:stretch'
 action.before(row);row.append(action)
 action.style.cssText='flex:1;min-width:0;flex-wrap:wrap;padding-inline:8px;gap:3px'
 const edit=document.createElement('button')
 edit.type='button';edit.textContent='改鍵';edit.title='設定疾跑快捷鍵'
 edit.setAttribute('aria-label','設定疾跑快捷鍵')
 edit.style.cssText='padding:4px 9px;font-size:13px;white-space:nowrap'
 row.append(edit)
 const template=legend.innerHTML
 const dialog=document.createElement('dialog')
 dialog.id='sprintKeys'
 dialog.setAttribute('aria-labelledby','keyHeading')
 dialog.innerHTML=`<style>
 #sprintKeys{width:min(355px,90vw);padding:22px;border:1px solid #425976;border-radius:14px;background:#101d30;color:#eaf3ff;box-shadow:0 12px 50px #0008}
 #sprintKeys::backdrop{background:#030a16aa}
 #sprintKeys h2{font-size:18px;color:#ffda91;margin:0 0 8px}
 #sprintKeys p{font-size:14px;margin:5px 0;color:#c6d6ea}
 #sprintKeys output{display:block;border:1px dashed #61baa9;border-radius:8px;color:#94f9da;text-align:center;margin:16px 0;padding:12px;font-size:15px}
 #sprintKeys div{display:flex;justify-content:space-between;gap:8px}
 </style><h2 id="keyHeading">設定疾跑快捷鍵</h2>
 <p>直接按鍵盤或滑鼠側鍵，也可以先按住 Shift、Ctrl 或兩者再按。兩個練習場共用設定。</p>
 <p>單獨按下並放開 Shift，可設成 Shift。</p>
 <output aria-live="polite"></output>
 <div><button type="button">恢復 Shift</button><button type="button">取消（Esc）</button></div>`
 document.body.append(dialog)
 const status=dialog.querySelector('output'),[resetKey,cancel]=dialog.querySelectorAll('button')
 function render(){
  const label=labels[binding]
  action.querySelector('kbd').textContent=label
  action.title='按 '+label+' 啟動，持續 10 秒，冷卻 60 秒'
  legend.innerHTML=template.replace('Shift 疾跑',label+' 疾跑')
 }
 function save(code){
  binding=code
  try{localStorage.setItem(storageKey,code)}catch{}
  render();dialog.close()
 }
 edit.onclick=()=>{
  if(run)$('go').click()
  keys.clear()
  shiftAlone=false
  status.textContent='目前為 '+labels[binding]+'，請按新鍵'
  dialog.showModal()
 }
 resetKey.onclick=()=>save('Shift')
 cancel.onclick=()=>dialog.close()
 dialog.onclose=()=>edit.blur()
 window.addEventListener('storage',e=>{
  if(e.key===storageKey){binding=valid(e.newValue)?e.newValue:'Shift';render()}
 })
 window.addEventListener('blur',()=>{shiftAlone=false})
 window.addEventListener('keyup',e=>{
  if(!dialog.open||!['Shift','Control'].includes(e.key))return
  if(e.key==='Shift'&&shiftAlone&&!e.ctrlKey)save('Shift')
  else if(!e.shiftKey&&!e.ctrlKey)status.textContent='請按新鍵或組合鍵'
  shiftAlone=false
 })
 // Mouse events still fire when a camera button is held. Let pointerdown
 // produce mousedown, but keep the HUD from capturing side buttons.
 const side=e=>e.button===3||e.button===4
 window.addEventListener('pointerdown',e=>{
  if(side(e))e.stopPropagation()
  else shiftAlone=false
 },true)
 for(const type of ['mousedown','mouseup','auxclick']){
  window.addEventListener(type,e=>{
   if(!side(e))return
   const button='Mouse'+(e.button+1)
   if(!dialog.open&&!/Mouse[45]$/.test(binding))return
   e.preventDefault()
   e.stopPropagation()
   if(type!=='mousedown')return
   shiftAlone=false
   if(e.altKey||e.metaKey){
    if(dialog.open)status.textContent='修飾鍵請用 Shift 或 Ctrl'
    return
   }
   const code=chord(e,button)
   if(dialog.open)save(code)
   else if(code===binding)sprint()
  },true)
 }
 render()
 return e=>{
  const code=e.key==='Shift'&&!e.ctrlKey?'Shift':chord(e,e.code)
  if(dialog.open){
   if(!e.repeat)shiftAlone=false
   if(e.key==='Tab'||e.key==='Enter')return true
   e.preventDefault()
   if(e.repeat)return true
   if(e.key==='Escape')dialog.close()
   else if(e.altKey||e.metaKey||e.isComposing)status.textContent='修飾鍵請用 Shift 或 Ctrl'
   else if(e.key==='Shift'||e.key==='Control'){
    shiftAlone=e.key==='Shift'&&!e.ctrlKey
    status.textContent=chord(e,'…')+'　請按鍵盤或滑鼠側鍵'
   }
   else if(reserved.test(e.code))status.textContent='這個鍵已有操作，請換一個鍵'
   else if(valid(code))save(code)
   else status.textContent='請換用字母、數字、符號或滑鼠側鍵'
   return true
  }
  if(e.altKey||e.metaKey||e.isComposing||code!==binding)return false
  e.preventDefault()
  if(!e.repeat)sprint()
  return true
 }
})()
