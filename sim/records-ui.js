function el(tag,text) {
  const node=document.createElement(tag)
  if(text!=null) node.textContent=text
  return node
}
export function select(label,items) {
  const node=el('select')
  node.setAttribute('aria-label',label)
  for(const [id,name] of items) node.add(new Option(name,id))
  return node
}
function periodStart(period) {
  if(!period) return 0
  // Calendar days in Taiwan, independent of the viewer's timezone.
  const offset=8*3600000, date=new Date(Date.now()+offset)
  date.setUTCHours(0,0,0,0)
  date.setUTCDate(date.getUTCDate()-(period==='week'?(date.getUTCDay()+6)%7:6))
  return date.getTime()-offset
}
const stamp=new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',dateStyle:'short',timeStyle:'short',hour12:false})
function time(s) { return Math.floor(s/3600)+'時 '+Math.floor(s/60)%60+'分 '+s%60+'秒' }
function ratio(r) { return r.full ? r.passed+'/'+r.full+' · '+Math.round(100*r.passed/r.full)+'%' : '—' }
function counter(){return {count:0,passed:0,full:0,seconds:0,last:0}}
function add(obj,row){
  obj.count++
  obj.seconds+=row.seconds
  obj.last=Math.max(obj.last,row.started.toMillis())
  if(!row.partial) {
    obj.full++
    if(row.result==='passed') obj.passed++
  }
}
export function report(catalog,rows,names) {
  const list=new Map([...names.keys()].map(id=>[id,{...counter(),drills:new Map()}]))
  for(const row of rows) {
    if(!list.has(row.uid)) list.set(row.uid,{...counter(),drills:new Map()})
    const player=list.get(row.uid)
    if(!player.drills.has(row.drill)) player.drills.set(row.drill,counter())
    add(player,row)
    add(player.drills.get(row.drill),row)
  }
  const wrap=el('div')
  wrap.className='pr-scroll'
  if(!list.size) {wrap.append(el('p','這段期間尚無練習紀錄。'));return wrap}
  const table=el('table'),head=table.createTHead().insertRow()
  const columns=new Map([...catalog].map(([id,p])=>[id,p.title.replace('的三重奏','').replace('奈爾・','')]))
  for(const r of rows) if(!columns.has(r.drill))columns.set(r.drill,r.drill)
  for(const label of ['玩家',...columns.values(),'總次數','全程成功率','練習時間','最近練習']) head.append(el('th',label))
  const body=table.createTBody()
  for(const [id,p] of [...list].sort((a,b)=>b[1].count-a[1].count)){
    const tr=body.insertRow()
    tr.append(el('th',names.get(id)||'未命名'))
    for(const drill of columns.keys()) {
      const cell=tr.insertCell(), d=p.drills.get(drill)
      cell.textContent=d?d.count:'—'
      if(d) cell.append(el('small',ratio(d)))
    }
    for(const value of [p.count,ratio(p),time(p.seconds),p.last?stamp.format(p.last):'—']) tr.insertCell().textContent=value
  }
  wrap.append(table)
  return wrap
}
export function dashboard(box,teams,catalog,fetchRows) {
  const open=el('button','練習紀錄'), modal=el('dialog')
  modal.className='pr-dialog'
  const team=select('查看團隊',teams)
  const range=select('統計期間',[['week','本週'],['seven','近七天'],['','全部時間']])
  const close=el('button','關閉'),refresh=el('button','更新'),header=el('div'),content=el('div')
  header.append(el('h2','團隊練習紀錄'),team,range,refresh,close)
  modal.append(header,content,el('p','各欄上方為次數，下方為全程成功次數／全程開始次數與成功率。分段練習只計次數與時間。時間以台灣為準，資料由玩家端回報。'))
  box.append(open,modal)
  let version=0
  async function render(){
    const seq=++version
    content.textContent='讀取中…'
    try {
      const {rows,names}=await fetchRows(team.value,periodStart(range.value))
      if(seq===version && modal.open) content.replaceChildren(report(catalog,rows,names))
    } catch {
      if(seq===version)content.textContent='讀取失敗，請確認團長權限或稍後再試。'
    }
  }
  modal.onclose=()=>{version++;content.replaceChildren()}
  open.onclick=()=>{modal.showModal();render()}
  close.onclick=()=>modal.close()
  team.onchange=range.onchange=refresh.onclick=render
}

