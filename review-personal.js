// A single event can be a death, a mechanic and a damage check. Keep the
// denominators separate. All times below use the position replay clock.
import { MIT_STATUS } from './review-mit.js?v=6'

function checks(i, p1, p2, add) {
  const has = a => a.includes(i)
  for (const v of p1.wind) {
    const w = v.triggers.find(x => x.who === i) || v.triggers.find(x => has(x.splash))
    if (!w && !has(v.h)) continue
    const direct = w?.who === i
    const note = !w ? '受擊，來源待查' : !direct ? '受到波及' :
      w.owner < 0 ? '直接觸發，落點歸屬待查' : w.owner === i ? '疑似踩到自己的旋風' : '疑似踩到隊友的旋風'
    add('旋風', v, note, direct ? 'check' : w ? 'splash' : 'unknown', {w, t:w?.hit ?? v.t})
  }
  for (const v of p1.fire) {
    if (has(v.out)) continue
    const title = v.early ? '開場火球' : 'P1-3 火球'
    const note = v.h.length + ' 人分攤 · '
    if (has(v.optional)) add(title, v, note + (has(v.h) ? '可免分，有進' : '可免分，未進'))
    else if (!v.roster) add(title, v, note + '分工待確認', 'unknown')
    else if (has(v.extra)) add(title, v, note + '名單外有進', 'check')
    else if (has(v.miss)) {
      const safe = !v.early && v.met
      add(title, v, note + (safe ? '未進，已達五人' : '存活未進'), safe ? 'record' : 'check')
    } else add(title, v, note + (has(v.h) ? '有進' : '依分工未進'))
  }
  for (const v of p1.lava) {
    if (v.i === i) add('液體地獄', v, '推估帶火 · ' + (v.ok ? '未見多人命中' : '同一灘命中多人'), v.ok ? 'record' : 'check')
    else if (has(v.h)) add('液體地獄', v, v.i < 0 ? '多人受擊，帶火者待查' : '受到波及', v.i < 0 ? 'unknown' : 'splash',
      {t:v.g.find(a => a[3].length > 1 && has(a[3]))[0]})
  }
  for (const v of p1.orb) {
    if (!has(v.names) && !has(v.h)) continue
    const hit = v.traps.find(a => has(a.h))
    const notes = [has(v.early) && '旋風判定時已入圈', has(v.no) && '未見拘束器',
      has(v.extra) && '非點名受擊', v.complete && has(v.absent) && '被點名未接到',
      v.traps.some(a => has(a.sens)) && '魔力過敏仍在'].filter(Boolean)
    add('黑球', v, notes.join('、') || (hit ? '接到黑球' : '判定未完成'),
      notes.length ? 'check' : hit ? 'record' : 'unknown', {t:has(v.early) ? v.tw : hit?.t ?? v.t})
  }
  for (const v of p1.cleave) if (has(v.nonTank))
    add('垂直下落', v, '非坦受擊', 'splash')
  if (!p2) return
  for (const v of p2.bolt) {
    if (v.i === i) add('雷光鏈', v, '推估為雷源 · ' + (v.h.length ? '波及 ' + v.h.length + ' 人' : '未波及隊友'), v.h.length ? 'check' : 'record')
    else if (has(v.h)) add('雷光鏈', v, '受到波及' + (v.i < 0 ? '，雷源待查' : ''), 'splash')
  }
  for (const v of p2.fire) {
    if (has(v.out)) continue
    const note = !v.known ? '名單待確認' : has(v.twice) ? '二、三火都吃到' :
      has(v.miss) ? '存活未吃到' : has(v.extra) ? '額外受擊' :
      v.n === 2 && v.i === i && v.extra.length ? '二火點名，另有隊友受擊' : ''
    add('火球・8 / 1 / 7 / 8', v, v.h.length + ' 人 · ' + (note || (has(v.h) ? '有吃到' : '依分工未吃')),
      !v.known ? 'unknown' : has(v.twice) || has(v.miss) ? 'check' : has(v.extra) ? 'splash' : note ? 'check' : 'record')
  }
  for (const v of p2.doom) if (v.i === i) {
    const desc = {ok:'依序解除', swap:'圈序不符', expire:'到期倒地', dead:'解除前倒地', unknown:'解除待查'}
    add('死宣', v, v.sec + ' 秒 · ' + desc[v.status], ['swap','expire'].includes(v.status) ? 'check' : v.status === 'ok' ? 'record' : 'unknown')
  }
  for (const v of p2.light) if (v.target === i) {
    const off = v.delta > 2.5 && !(v.n === 3 && v.j === 0)
    add('白圈', v, '第 ' + (v.j+1) + ' 圈 · ' + (v.delta == null ? '場標待查' : '距 ' + v.mark + ' 標 ' + v.delta.toFixed(1) + ' 米'), off ? 'check' : 'record')
  }
}

function protection(o, i, cut, api, add) {
  const healer = o.strip.roles[i] === 'H'
  for (const v of o.audit.damage) {
    if (v.time > cut) continue
    const p = v.info.find(q => q.i === i)
    const tank = v.id === 9897
    if ((!p || p.immune) && (!healer || tank)) continue
    const missing = v.cover.filter(c => c.missing.some(m => m.i === i))
    const gap = tank && !api.auHas(p)
    const text = []
    if (tank) text.push(gap ? '未見個減或自盾' : '有個減或自盾')
    if (p && !p.immune) {
      if (p.max) text.push('判定 HP ' + Math.round(p.hp/p.max*100) + '%')
      text.push([...new Set(api.auGuard(p,v))].map(api.sName).join('、') || '未見防護')
      if (missing.length) text.push('我未見 ' + missing.map(c => api.sName(c.sid)).join('、'))
    }
    if (healer && !tank) {
      const group = v.info.filter(q => !q.immune)
      if (!group.length) continue
      text.push('受擊者有盾 ' + group.filter(q => q.shields.length).length + '/' + group.length)
      text.push(...v.cover.map(c => api.sName(c.sid) + ' ' + (c.n-c.missing.length) + '/' + c.n))
    }
    add(api.auditNames[v.id], {t:v.time}, text.join(' · '), gap || missing.length ? 'gap' : 'record', {v})
  }
}

// Pull totals have no timestamps. Only use mitigation actually recorded on an
// FFLogs damage occurrence, with an unambiguous source and an aligned clock.
function outgoing(o, job, cut, api, add) {
  const {ana} = api, p = ana.pulls[o.no-1]
  if (!p.pp || !ana.sid || !api.jobUnique(o, job)) return
  const ids = p.pp.filter(k => ana.pl[k]?.j === job)
  if (ids.length !== 1) return
  for (const a of p.oc || []) {
    const t = a.t + api.links.get(o.i).offset
    if (t < 0 || t > Math.min(cut,o.duration)) continue
    const names = new Set()
    for (const tok of String(a.mt || '').split(' ').filter(Boolean)) {
      const [who, si] = tok.split('.').map(Number)
      const name = MIT_STATUS[ana.sid[si]]?.n || ana.st?.[si]
      if (who === ids[0] && name) names.add(name)
    }
    if (names.size) add('我的減傷生效', {t}, [...names].join('、') + ' · ' + (ana.ab[a.a] || '傷害判定'))
  }
}

export function personalReport(runs, job, api) {
  const deaths = [], mechanics = [], guards = []
  let count = 0, excluded = 0
  for (const o of runs) {
    const i = o.jobs.indexOf(job)
    if (i < 0) continue
    count++
    const cut = api.limitFor(o)
    const addTo = list => (title, v, note, state='record', extra={}) => {
      const t = extra.t ?? v.t
      const phase = o.p2 && t >= o.p2 ? 'P2' : 'P1'
      list.push({o,job,t,title,phase,note,state,n:v.n,...extra})
    }
    o.loss.forEach((d,k) => {
      if (d.who !== i) return
      if (d.t > cut) { excluded++; return }
      const name = api.ffName(o,d)
      const known = name && !/^(未命名技能|致死技未標示|未標示|倒地$)/.test(name)
      const hint = api.skill[d.aid]
      addTo(deaths)(known ? name : '致死技待確認', d, known ? 'FFLogs 致死紀錄' : hint ? '先前受擊 · '+hint : '缺少明確致死紀錄',
        k === 0 ? 'first' : 'death', {d,first:k===0})
    })
    const p1 = api.p1Score(o,cut,api.role(o,'H'),api.role(o,'D'))
    checks(i,p1,api.scoreNael(o.preview,cut),addTo(mechanics))
    protection(o,i,cut,api,addTo(guards))
    outgoing(o,job,cut,api,addTo(guards))
  }
  // Annotate the killing blow only with matching evidence from that hit.
  for (const e of deaths) {
    const hit = e.d.hit
    if (hit == null || hit > e.t || e.t-hit > 1800) continue
    const m = mechanics.find(a=>a.o===e.o && a.t===hit && (
      a.title==='旋風' && e.title==='旋風' ||
      a.title.includes('火球') && e.title==='火球' ||
      a.title==='雷光鏈' && e.title==='雷光鏈'))
    if (m) e.note += ' · '+m.note
    const g = guards.find(a=>a.o===e.o && a.t===hit && a.v?.id===e.d.aid && a.state==='gap')
    if (g) e.note += ' · '+g.note
  }
  const rank = {first:5, check:4, death:3, gap:2, splash:1}
  const picks = []
  for (const e of [...deaths,...mechanics,...guards].filter(e=>rank[e.state]).sort((a,b)=>rank[b.state]-rank[a.state] || a.o.no-b.o.no || a.t-b.t)) {
    if (picks.some(q=>q.o===e.o && Math.abs(q.t-e.t)<5000)) continue
    if (picks.some(q=>q.phase===e.phase && q.title===e.title && q.state===e.state)) continue
    picks.push(e)
    if (picks.length===4) break
  }
  return {count,excluded,deaths,mechanics,guards,picks}
}

const labels = {first:'首死', death:'倒地', check:'建議確認', splash:'受到波及', gap:'防護待查', unknown:'待查'}
const attention = e => ['check','splash','gap','first'].includes(e.state)
const element = (type, cls, text) => {
  const el = document.createElement(type)
  el.className = cls
  if (text != null) el.textContent = text
  return el
}

// Keep the selected tab, filter and expanded rows when returning from replay.
function groupName(e) {
  return e.title.startsWith(e.phase+'-') ? e.title : e.phase+' · '+e.title
}
export function createPersonal(root, api) {
  const $ = selector => root.querySelector(selector)
  let report, person, tab, filter, sort
  const expanded = new Set()
  const tabs = {deaths:'倒地分析',mechanics:'機制檢查',guards:'減傷紀錄'}
  function row(e, pick=false) {
    const el = element('div','pr-event '+e.state)
    const info = element('div','pr-info')
    const at = element('div','pr-at')
    at.append(element('time','',api.tag(e.o.i)+'  '+api.fm(e.t)),element('b','',labels[e.state] || ''))
    info.append(at)
    if (pick) info.append(element('strong','',groupName(e)))
    info.append(element('span','',(e.n ? '第 '+e.n+' 次 · ' : '')+e.note))
    const buttons = element('div','pr-buttons')
    buttons.append(api.btn(e.d ? '回看前 10 秒' : '回看',()=>api.jumpCase(e)))
    if (api.sync(e)) buttons.append(api.btn('同步看',()=>api.playVideo(e),'ytLaunch'))
    if (e.v) buttons.append(api.btn('減傷明細',()=>api.openAudit(e.v.id===9897?'tank':'aoe',e.v,e.o.i)))
    if (api.alternative(e)) buttons.append(api.btn('對照成功場',()=>api.jumpCase(e,true)))
    el.append(info,buttons)
    return el
  }
  function render() {
    const death = tab === 'deaths'
    const all = report[tab]
    const rows = filter ? all.filter(attention) : all
    const groups = new Map()
    for (const e of rows) {
      const key = groupName(e)
      if (!groups.has(key)) groups.set(key,[])
      groups.get(key).push(e)
    }
    const list = $('#prList')
    list.replaceChildren()
    const items = [...groups].map(([key,events])=>({key,events,n:events.length,marked:events.filter(attention).length}))
    items.sort((a,b)=>(sort ? b.marked-a.marked : 0) || b.n-a.n || a.key.localeCompare(b.key,'zh-Hant'))
    for (const {key,events,n,marked} of items) {
      const block = element('details','pr-group'), id = tab+key
      const head = element('summary','')
      const label = element('span','',key)
      const ratio = element('i','')
      ratio.style.width = (100*n/rows.length)+'%'
      if (death) label.append(ratio)
      head.append(label,element('small','',marked ? (death?'首死 ':'關注 ')+marked : ''),element('b','',n+' 次'))
      const body = element('div','pr-body')
      block.append(head,body)
      const fill = () => {
        if (block.open && !body.childElementCount)
          body.append(...events.sort((a,b)=>a.o.no-b.o.no || a.t-b.t).map(e=>row(e)))
      }
      block.ontoggle = () => {
        if (!block.isConnected) return
        if (block.open) expanded.add(id)
        else expanded.delete(id)
        fill()
      }
      block.open = expanded.has(id)
      fill()
      list.append(block)
    }
    if (!rows.length) list.append(element('p','pr-empty',filter ? '沒有符合篩選條件的紀錄。' : death ? '這段期間沒有倒地紀錄。' : '目前沒有可確認的判定。'))
    $('#prNote').textContent = death ? '首死依每場第一筆倒地計算。致死技取自 FFLogs，先前受擊僅供查證。' :
      tab==='mechanics' ? '關注包含建議確認及受到波及。旋風只列觸發或受擊，白圈只列能確認的點名。開場火球分工可在 P1 自動檢查調整。' :
      '關注包含死刑未見個減或自盾、本人缺少部分團減或盾。護盾可能已耗盡。自己的減傷只列能確認來源的 FFLogs 受擊判定。'
    $('#prFilterLabel').textContent = death ? '只看首死' : '只看關注'
    $('#prFilter').checked = filter
    $('#prSort').options[1].textContent = death ? '首死優先' : '關注優先'
    $('#prSort').selectedIndex = sort
    for (const b of $('#prTabs').children) b.setAttribute('aria-pressed',b.dataset.tab===tab)
  }
  for (const [key,text] of Object.entries(tabs)) {
    const b = api.btn(text,()=>{tab=key;filter=false;render()})
    b.dataset.tab=key
    $('#prTabs').append(b)
  }
  $('#prFilter').onchange = e=>{filter=e.target.checked;render()}
  $('#prSort').onchange = e=>{sort=e.target.selectedIndex;render()}
  return (runs,job,source) => {
    if (person!==job) {
      person=job;tab='deaths';filter=false;sort=0;expanded.clear()
    }
    root.hidden = job==='全隊'
    if (root.hidden) return
    report = personalReport(runs,job,source)
    const {count,excluded,deaths,mechanics,picks} = report
    $('#prStats').replaceChildren(...[
      ['出戰',count+' 場'],['倒地',deaths.length+' 次'],['首死',deaths.filter(e=>e.first).length+' 次'],
      ['機制待確認',mechanics.filter(e=>e.state==='check').length+' 筆'],['受到波及',mechanics.filter(e=>e.state==='splash').length+' 筆']
    ].map(([label,value])=>{
      const stat=element('div','',label)
      stat.append(element('strong','',value))
      return stat
    }))
    $('#prCut').textContent = excluded ? '已排除 '+excluded+' 次倒地' : '倒地與波及分開計算'
    $('#prPicks').replaceChildren(...picks.map(e=>row(e,true)))
    if (!picks.length) $('#prPicks').append(element('p','pr-empty','目前沒有優先回看的片段。'))
    render()
  }
}
