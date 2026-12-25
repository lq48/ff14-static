// No network dependency in the game loop. Keep the simulation available offline.
const practiceRecords = (() => {
  const box = document.createElement('div')
  box.className = 'practice-records'
  const info = document.createElement('span')
  info.textContent = '確認登入中… 練習紀錄僅供所屬團長查看'
  box.append(info)
  let sink, current, pending = []
  function mount(target) { target.append(box) }
  function connect(next) {
    sink = next
    for (const entry of pending) attach(entry)
    pending = []
  }
  function attach(entry) {
    if (!sink) return
    entry.save = sink(entry.partial)
    if (entry.result) entry.save(entry.seconds,entry.result)
  }
  function close(result) {
    const entry = current
    current = null
    if (!entry) return
    entry.result = result
    entry.save?.(entry.seconds,result)
  }
  function checkpoint() {
    if(current?.save) current.save(current.seconds,'started')
  }
  function install() {
    const advance = tick, restart = reset
    reset = function(...args) {
      close('stopped')
      return restart(...args)
    }
    tick = function(dt) {
      // Reset can replay earlier events to reconstruct a checkpoint.
      const manual = run && !auto && !death && t < practice.end
      const before = t
      advance(dt)
      if(!manual || (t <= before && !death)) return
      if(!current) {
        current = {partial:before > practice.start + .0001, seconds:0, saved:0}
        if(sink === undefined) pending.push(current)
        else attach(current)
      }
      current.seconds += Math.max(0,t-before) / (+ui('speed').value || 1)
      if(death || errors.length) close('failed')
      else if(t >= practice.end) close('passed')
      else if(current.seconds-current.saved >= 15) {
        current.saved = current.seconds
        checkpoint()
      }
    }
    addEventListener('blur',checkpoint)
    addEventListener('pagehide',e=>e.persisted?checkpoint():close('stopped'))
    ui('go').addEventListener('click',()=>{if(!run) checkpoint()})
  }
  function init() {
    if(location.hostname!=='lq48.github.io' || location.protocol!=='https:'){
      connect(null)
      info.textContent='本機練習不會上傳紀錄'
      return
    }
    import('./records-db.js?v=1').then(m=>m.start({box,info,connect,practiceCatalog,drillID,practice}))
      .catch(()=>{connect(null);info.textContent='練習紀錄未連線，可繼續練習'})
  }
  return {mount,install,init}
})()

