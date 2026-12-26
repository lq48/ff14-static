// Keep the original single-key storage values valid in both rooms.
const handleSprintKey=(()=>{
 const labels={Shift:'Shift',Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',
  Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',CapsLock:'Caps',
  NumpadAdd:'Num+',NumpadSubtract:'Num-',NumpadMultiply:'Num*',NumpadDivide:'Num/',NumpadDecimal:'Num.'}
 const reserved=/^Key[WASDFR]$|^Space$/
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
 let pending=null,editing
 const legend=$('legend'),template=legend.innerHTML
 const actions=[
  {id:'sprint',name:'疾跑',fallback:'Shift',trigger:()=>sprint()},
  $('lb') ? {id:'lb',name:'坦 LB3',fallback:'KeyL',trigger:()=>useLB()}
          : {id:'swap',name:'換坦',fallback:'KeyQ',trigger:()=>swap()}
 ]
 function read(a){
  try{
   const value=localStorage.getItem(a.storage)
   if(valid(value))return value
  }catch{}
  return a.fallback
 }
 for(const a of actions){
  a.storage='feidi.practice.'+a.id+'.v1'
  a.code=read(a)
  const action=a.button=$(a.id)
  if(!action)continue
  const row=document.createElement('div')
  row.id=a.id+'Row'
  row.style.cssText='display:flex;gap:6px;align-items:stretch'
  action.before(row);row.append(action)
  action.style.cssText='flex:1;min-width:0;flex-wrap:wrap;padding-inline:8px;gap:3px'
  const edit=a.edit=document.createElement('button')
  edit.type='button';edit.textContent='改鍵';edit.title='設定'+a.name+'快捷鍵'
  edit.setAttribute('aria-label',edit.title)
  edit.style.cssText='padding:4px 9px;font-size:13px;white-space:nowrap'
  row.append(edit)
  edit.onclick=()=>openEditor(a)
 }
 const [runKey,tankKey]=actions
 const active=()=>actions.filter(a=>a.button&&(a===runKey||me===0||(a.id==='swap'&&me===1)))
 function trigger(code){
  const action=active().find(a=>a.code===code)
  if(!action)return false
  pending=null
  action.trigger()
  return true
 }
 const dialog=document.createElement('dialog')
 dialog.id='sprintKeys'
 dialog.setAttribute('aria-labelledby','keyHeading')
 dialog.innerHTML=`<style>
 #swapRow[hidden]{display:none!important}
 #sprintKeys{width:min(355px,90vw);padding:22px;border:1px solid #425976;border-radius:14px;background:#101d30;color:#eaf3ff;box-shadow:0 12px 50px #0008}
 #sprintKeys::backdrop{background:#030a16aa}
 #sprintKeys h2{font-size:18px;color:#ffda91;margin:0 0 8px}
 #sprintKeys p{font-size:14px;margin:5px 0;color:#c6d6ea}
 #sprintKeys output{display:block;border:1px dashed #61baa9;border-radius:8px;color:#94f9da;text-align:center;margin:16px 0;padding:12px;font-size:15px}
 #sprintKeys div{display:flex;justify-content:space-between;gap:8px}
 </style><h2 id="keyHeading">設定疾跑快捷鍵</h2>
 <p>直接按鍵盤或滑鼠側鍵，也可以先按住 Shift、Ctrl 或兩者再按。</p>
 <p>單獨按下並放開 Shift，可設成 Shift。</p>
 <output aria-live="polite"></output>
 <div><button type="button">恢復 Shift</button><button type="button">取消（Esc）</button></div>`
 document.body.append(dialog)
 const status=dialog.querySelector('output'),[resetKey,cancel]=dialog.querySelectorAll('button')
 function render(){
  pending=null
  if(tankKey.id==='lb'&&tankKey.code===runKey.code)
   tankKey.code=runKey.code==='KeyL'?'KeyQ':'KeyL'
  const label=labels[runKey.code],tank=labels[tankKey.code]
  runKey.button.querySelector('kbd').textContent=label
  runKey.button.title='按 '+label+' 啟動，持續 10 秒，冷卻 60 秒'
  if(tankKey.button){
   tankKey.button.dataset.key=tank
   tankKey.button.title=tankKey.id==='lb'?'MT 按 '+tank+' 施放坦 LB3':'尖喙讀條中按 '+tank+' 換坦'
  }
  legend.innerHTML=template.replace('Shift 疾跑',label+' 疾跑')
  revision++
 }
 function save(code){
  const other=actions.find(a=>a!==editing)
  if(code===other.code){
   status.textContent=labels[code]+' 已用於'+other.name+'，請換一個鍵'
   return
  }
  editing.code=code
  try{localStorage.setItem(editing.storage,code)}catch{}
  render();dialog.close()
 }
 function openEditor(a){
  if(run)$('go').click()
  keys.clear()
  pending=null;shiftAlone=false;editing=a
  $('keyHeading').textContent=a.edit.title
  resetKey.textContent='恢復 '+labels[a.fallback]
  status.textContent='目前為 '+labels[a.code]+'，請按新鍵'
  dialog.showModal()
 }
 resetKey.onclick=()=>save(editing.fallback)
 cancel.onclick=()=>dialog.close()
 dialog.onclose=()=>editing.edit.blur()
 window.addEventListener('storage',e=>{
  if(actions.some(a=>e.key===a.storage)){
   for(const a of actions)a.code=read(a)
   render()
  }
 })
 window.addEventListener('blur',()=>{shiftAlone=false;pending=null})
 window.addEventListener('keyup',e=>{
  if(!dialog.open&&pending&&e.key==='Shift'){
   const held=pending
   pending=null
   if(held.code==='Shift'&&active().includes(held))held.trigger()
   return
  }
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
   if(!dialog.open&&!active().some(a=>/Mouse[45]$/.test(a.code)))return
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
   else trigger(code)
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
  if(e.altKey||e.metaKey||e.isComposing)return false
  const action=active().find(a=>a.code===code)
  if(!action)return false
  e.preventDefault()
  if(!e.repeat){
   // Distinguish a Shift tap from Shift used to start the other shortcut.
   if(code==='Shift'&&active().some(a=>a.code.includes('Shift+')))pending=action
   else trigger(code)
  }
  return true
 }
})()
