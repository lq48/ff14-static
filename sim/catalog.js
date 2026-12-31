// Only these local entries may load scripts. Never use a query parameter as a resource path.
const practiceCatalog = new Map([
  ['ucob-p2-nael', {
    title: '奈爾・台詞一至三', duty: '絕巴哈姆特', phase: 'P2', strategy: 'Minto 三補',
    summary: '讀台詞、看小隊倒數，從雙雷一路練到尖喙換坦。可分段練習二火、死宣與雷點名。',
    art: 'sim/ucob/nael/arena.svg', terrain: 'sim/ucob/nael/basalt.svg', scene: 'sim/ucob/scene.js', script: 'sim/ucob/nael/fight.js',
    roles: ['MT','ST','H1','H2','H3','D1','D2','D3'], composition: '2 T　3 H　3 D',
    start: 30.8, end: 131.3, radius: 21, template: 'naelTemplate',
    setup: ['sim/ucob/nael/timeline.js','sim/ucob/nael/icons.js'],
    controls: ['sim/ucob/nael/view.js','sim/ucob/nael/controls.js']
  }],
  ['ucob-p3-quickmarch', {
    title: '進軍的三重奏', duty: '絕巴哈姆特', phase: 'P3 · 01', strategy: 'Minto 三補',
    summary: '觀察三王起飛，練習八方俯衝、旋風迴轉、雙坦接線與白環分攤。',
    art: 'sim/ucob/floor.png', scene: 'sim/ucob/scene.js', script: 'sim/ucob/quickmarch.js',
    roles: ['MT','ST','H1','H2','H3','D1','D2','D3'], composition: '2 T　3 H　3 D',
    start: 33, end: 59.5, radius: 21
  }],
  ['ucob-p3-blackfire', {
    title: '黑炎的三重奏', duty: '絕巴哈姆特', phase: 'P3 · 02', strategy: 'Minto 三補',
    summary: '面向奈爾排五連火，練習白環分攤、四塔分工與超新星。可指定白環坦、白環補和踩塔 DD。',
    art: 'sim/ucob/floor.png', scene: 'sim/ucob/scene.js', script: 'sim/ucob/blackfire/fight.js',
    roles: ['MT','ST','H1','H2','H3','D1','D2','D3'], composition: '2 T　3 H　3 D',
    start: 0, end: 29.6, radius: 21, template: 'blackfireTemplate',
    controls: ['sim/ucob/blackfire/view.js','sim/ucob/blackfire/controls.js']
  }],
  ['ucob-p3-fellruin', {
    title: '災厄的三重奏', duty: '絕巴哈姆特', phase: 'P3 · 03', strategy: 'Minto 三補',
    summary: '讀奈爾的繁中台詞判斷走位，練習雙坦接線、拘束器分配與隕石流分散。',
    art: 'sim/ucob/floor.png', scene: 'sim/ucob/scene.js', script: 'sim/ucob/fellruin/fight.js',
    roles: ['MT','ST','H1','H2','H3','D1','D2','D3'], composition: '2 T　3 H　3 D',
    start: 0, end: 29.4, radius: 21, template: 'fellruinTemplate',
    controls: ['sim/ucob/fellruin/view.js','sim/ucob/fellruin/controls.js']
  }],
  ['ucob-p3-heavensfall', {
    title: '天地的三重奏', duty: '絕巴哈姆特', phase: 'P3 · 04', strategy: 'Minto 三補',
    summary: '躲旋風、從奈爾數塔，對準擊退方向，穿過黃扇後回中分攤。',
    art: 'sim/ucob/floor.png', scene: 'sim/ucob/scene.js', script: 'sim/ucob/heavensfall/fight.js',
    roles: ['MT','ST','H1','H2','H3','D1','D2','D3'], composition: '2 T　3 H　3 D',
    start: 0, end: 40.4, radius: 21, template: 'heavensfallTemplate',
    controls: ['sim/ucob/heavensfall/view.js','sim/ucob/heavensfall/controls.js']
  }],
  ['ucob-p3-tenstrike', {
    title: '連擊的三重奏', duty: '絕巴哈姆特', phase: 'P3 · 05', strategy: 'Minto 三補',
    summary: '面向 A 排 V 字，判斷紫標、換人接球與隕石流分散，再練兩輪大地搖動。',
    art: 'sim/ucob/floor.png', scene: 'sim/ucob/scene.js', script: 'sim/ucob/tenstrike/fight.js',
    setup: ['sim/ucob/tenstrike/plan.js'],
    roles: ['MT','ST','H1','H2','H3','D1','D2','D3'], composition: '2 T　3 H　3 D',
    start: 0, end: 39.2, radius: 21, template: 'tenstrikeTemplate',
    controls: ['sim/ucob/tenstrike/view.js','sim/ucob/tenstrike/routes.js','sim/ucob/tenstrike/controls.js']
  }],
  ['ucob-p3-grand-octet', {
    title:'群龍的八重奏', duty:'絕巴哈姆特', phase:'P3 · 06', strategy:'Minto 三補 · 坦 LB3',
    summary:'看巴哈與奈爾判斷起跑方向，沿場邊誘導五龍，辨認最後引導者，再練四塔與旋風。',
    art:'sim/ucob/floor.png', scene:'sim/ucob/scene.js', script:'sim/ucob/grand-octet/fight.js',
    roles:['MT','ST','H1','H2','H3','D1','D2','D3'], composition:'2 T　3 H　3 D',
    start:0,end:44.7,radius:21,template:'octetTemplate',
    controls:['sim/ucob/grand-octet/view.js','sim/ucob/grand-octet/controls.js']
  }],
  ['ucob-p4-adds', {
    title:'雙體階段', duty:'絕巴哈姆特', phase:'P4', strategy:'Minto 三補 · H2 地火',
    summary:'MT 暗騎接奈爾、ST 騎士接雙塔，連練兩輪地火、撞球、奈爾台詞、旋風與換坦。',
    art:'arena/ucob-p4.png', scene:'sim/ucob/adds/scene.js', script:'sim/ucob/adds/fight.js',
    roles:['MT','ST','H1','H2','H3','D1','D2','D3'], composition:'2 T　3 H　3 D',
    start:0,end:130.2,radius:21,template:'addsTemplate',
    controls:['sim/ucob/adds/view.js','sim/ucob/adds/controls.js']
  }]
])
const query = new URLSearchParams(location.search)
const drillID = query.get('drill')
const practice = practiceCatalog.get(drillID)
const ui = id => document.getElementById(id)
function showMenu(message) {
  practiceRecords.mount(ui('status').parentElement)
  ui('catalog').before(document.querySelector('.practice-records'))
  ui('player').hidden = true
  ui('lobby').hidden = false
  if(message) ui('status').textContent = message
  for (const [id,item] of practiceCatalog) {
    const card = document.createElement('a')
    card.className = 'entry'
    const img = new Image()
    img.src = item.art
    img.alt = ''
    const panel = document.createElement('section')
    const tag = document.createElement('small')
    tag.className = 'tag'
    tag.textContent = item.duty+'　/　'+item.phase+'　/　'+item.strategy
    const title = document.createElement('h2')
    title.textContent = item.title
    const desc = document.createElement('p')
    desc.textContent = item.summary
    card.href = 'sim.html?drill='+encodeURIComponent(id)
    const arrow = document.createElement('span')
    arrow.className = 'enter'
    arrow.setAttribute('aria-hidden','true')
    arrow.textContent = '→'
    panel.append(tag,title,desc)
    card.append(img,panel,arrow)
    ui('catalog').append(card)
  }
}
function loadScript(path) {
  return new Promise((resolve,reject)=>{
    const script = document.createElement('script')
    const version = drillID === 'ucob-p3-tenstrike' ? 24 : drillID === 'ucob-p3-heavensfall' ? 23 :
      path === 'sim/ucob/nael/view.js' ? 22 : drillID === 'ucob-p4-adds' ? 21 : 20
    script.src = path+'?v='+version
    script.onload = resolve
    script.onerror = reject
    document.head.append(script)
  })
}
function selectRole(index){
  const url = new URL(location.href)
  url.searchParams.set('role',practice.roles[index])
  history.replaceState(null,'',url)
}
async function enterPractice(){
  ui('status').textContent = '正在載入場地與角色…'
  const skin=document.querySelector('link[rel="stylesheet"]')
  if(practice.template){
    ui('player').replaceWith(ui(practice.template).content.cloneNode(true))
    skin.disabled=practice.template==='naelTemplate'
  }
  ui('drillTitle').textContent = practice.duty+' '+practice.phase+'　'+practice.title
  document.title = practice.title+' ｜ 飛地 3D 練習場'
  ui('strategy').textContent = practice.strategy
  practiceRecords.mount(ui('drillTitle').parentElement)
  ui('composition').textContent = practice.composition
  ui('track').min = practice.start
  ui('track').max = practice.end
  ui('share').onclick = async ()=>{
    const url = new URL('sim.html',location.href)
    url.searchParams.set('drill',drillID)
    url.searchParams.set('role',practice.roles[me])
    if(drillID==='ucob-p3-tenstrike')url.searchParams.set('purple',currentPlan.primary.map(i=>practice.roles[i]).join(','))
    try {
      await navigator.clipboard.writeText(url.href)
      ui('share').textContent = '已複製 '+practice.roles[me]+' 連結'
      setTimeout(()=>ui('share').textContent='複製職位連結',1800)
    } catch { window.prompt('複製職位連結',url.href) }
  }
  try {
    await Promise.all(['sim/three.min.js','sim/effects.js'].map(loadScript))
    if(!window.THREE) throw Error('3D')
    ui('lobby').hidden = true
    ui('player').hidden = false
    await Promise.all((practice.setup||[]).map(loadScript))
    await loadScript('sim/engine.js'); await loadScript('sim/sprint-key.js')
    if(!document.querySelector('#view canvas:not(#hud)'))throw Error('WebGL')
    await loadScript(practice.scene)
    await loadScript(practice.script)
    practiceRecords.install()
    for(const path of practice.controls||['sim/controls.js']) await loadScript(path)
    startPractice()
    if(typeof mitigation!=='undefined')mitigation.mount()
  } catch {
    ui('naelSkin')?.remove()
    skin.disabled=false
    showMenu('無法載入練習。請確認網路及瀏覽器的 WebGL 支援，或回到攻略觀看原有動態演練。')
  }
}
practiceRecords.init()
if(practice)enterPractice()
else showMenu(drillID?'找不到這個機制，請從下方選擇。':'')
