const mitigation=(()=>{
  // Planner phase seconds -> local impact seconds. Resolve simultaneous rows by mechanic.
  const anchors={
    nael:[[36,30.9,'台詞'],[39,30.8],[42,32.8],[45,35.9],[48,39.1],[51,41.8],[52,42.7],[56,46.9],[57,48.1],[59,50.2],[64,55.9],[66,56.9],[70,61],[72,59.2,'台詞'],[73,64.3],[76,67.4],[80,71.1],[83,74.4,'寒冰球'],[83,75.1],[84,75.3],[88,79.5],[89,80.3],[92,83.3],[95,86.7],[104,95.7],[105,92.7,'台詞'],[106,97.9],[110,102.4,'雷光鏈'],[110,101],[113,104.5],[116,107.7,'救世之翼'],[116,107.5],[119,110.1],[120,111.9],[125,116],[135,126.1]],
    quickmarch:[[35,33],[38,37],[46,45.4],[50,49.5],[52,51.5],[54,53.5],[57,55.8],[59,59.1]],
    blackfire:[[75,0],[79,4],[83,8.4],[86,11.4],[87,12.4],[94,18.5],[96,20.4],[97,22.3],[104,29]],
    fellruin:[[122,0],[130,4],[140,13.5],[147,20.1,'乙太失控'],[147,20.5],[150,23.8],[155,28.8]],
    heavensfall:[[179,0],[183,4],[191,12.5],[197,18.5],[199,20.1],[201,22.5],[204,25.7],[206,27.3],[213,35],[218,39.8]],
    tenstrike:[[241,0],[245,4],[249,8.3],[253,11.4],[254,12.3],[256,14.3],[260,18.3],[261,19.3],[267,25.5],[272,30.5],[280,38.6]],
    // Phase clock from the team's P3-6 drill. Integer planner rows use the closest event.
    adds:[[0,0],[130.2,130.2]],
    octet:[[298,0],[302,4],[306,7.3],[311,12.4],[315,16.4],[318,19.4],[322,23.4],[324,25.4],[326,27.4],[328,29.4],[330,31.4],[332,33.7],[334,35.5],[335,36.4],[337,38.7],[340,41.5],[341,42.7],[342,43.5],[342,44,'旋風'],[343,44.7]]
  }
  const preference='ucob-skill-hints'
  function align(marks,time,event){
    const label=tidy(event)
    const tagged=marks.find(([s,,tag])=>tag&&label.includes(tag)&&Math.abs(s-time)<=1)
    if(tagged)return tagged[1]
    const points=marks.filter(m=>!m[2])
    if(time<points[0][0]||time>points.at(-1)[0])return null
    const i=points.findIndex(([s])=>s>=time)
    const [end,y]=points[i]
    if(end===time)return y
    const [start,x]=points[i-1]
    return x+(time-start)*(y-x)/(end-start)
  }
  const node=(tag,cls,text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n}
  const tidy=s=>String(s||'').replace(/[\s（）()]/g,'').toLowerCase()
  const seconds=s=>{
    const m=String(s??'').trim().match(/^(?:(\d+):)?(\d+(?:\.\d+)?)$/)
    return m?Number(m[1]||0)*60+Number(m[2]):null
  }
  function fromPlan(rows,slot,skills,marks){
    const times=rows.map(r=>seconds(r.t)),result=[]
    rows.forEach((row,i)=>{
      let time=times[i]
      if(time===null){
        let a=i-1,b=i+1
        while(a>=0&&times[a]===null)a--
        while(b<rows.length&&times[b]===null)b++
        if(a<0||b>=rows.length)return
        time=times[a]+(times[b]-times[a])*(i-a)/(b-a)
      }
      const impact=marks===anchors.octet&&!Number.isInteger(time)&&times[i]!==null
        ? time-298.4 : align(marks,time,row.mech)
      if(impact===null)return
      for(const key of slot.a?.[row.id]||[]){
        const sk=skills.find(s=>s.id===key)
        if(!sk?.name)continue
        const offset=Number(slot.o?.[row.id]?.[key])||0
        result.push({at:impact-offset,name:sk.name,img:sk.img,offset,target:slot.tg?.[row.id]?.[key],event:row.mech||'減傷軸'})
      }
    })
    return result
  }
  let panel,button,note,skip,role,marks,sorted=[],enabled=false,stamp='',version=0,remote
  function assign(list){
    sorted=list.filter(x=>x.at>=practice.start&&x.at<=practice.end).sort((a,b)=>a.at-b.at)
    if(typeof skillIcons!=='undefined')skillIcons.preload(sorted)
    stamp=''
    skip.hidden=!sorted.length
    note.textContent=role+' · '+(sorted.length?sorted.length+' 招':'此段無對應安排')
  }
  async function refresh(){
    role=practice.roles[me]
    const v=++version
    assign([])
    if(!enabled){note.textContent='';return}
    if(!remote){note.textContent='需登入並有減傷軸權限';return}
    note.textContent='讀取減傷軸…'
    try{
      const {rows,slot,skills}=await remote(role,practice.phase.split(' ')[0])
      if(v===version)assign(fromPlan(rows,slot,skills,marks))
    }catch{if(v===version)note.textContent='無法讀取減傷軸'}
  }
  function icon(x){
    const frame=node('span','mi-art')
    if(typeof skillIcons!=='undefined')skillIcons.render(frame,x,art)
    else frame.innerHTML=art(x.name)
    return frame
  }
  function show(){
    if(role!==practice.roles[me])refresh()
    if(!enabled&&!stamp&&panel.hidden)return
    const visible=enabled&&!death&&t<practice.end?sorted.filter(x=>x.at-t<=5.0001&&x.at-t> -1.0):[]
    const now=visible.filter(x=>x.at-t<=.0001)
    const next=visible.filter(x=>x.at-t>.0001)
    const main=now.length?now:next.filter(x=>x.at===next[0].at)
    const rest=next.filter(x=>!main.includes(x))
    const key=[role,now.length,...visible.map(x=>sorted.indexOf(x))].join('|')
    if(key!==stamp){
      stamp=key
      panel.hidden=!main.length
      panel.replaceChildren()
      if(!main.length)return
      panel.classList.toggle('mi-go',!!now.length)
      const top=node('div','mi-heading')
      top.append(node('span','',role+'　減傷軸'),node('b','mi-count',now.length?'現在施放':''))
      panel.append(top)
      for(const x of main){
        const line=node('div','mi-line'),label=node('div','mi-copy')
        const offset=x.offset?(x.offset>0?'提前 ':'延後 ')+practiceRemaining(Math.abs(x.offset)):'判定時'
        label.append(node('strong','',x.name),node('span','',x.event+' · '+offset))
        line.append(icon(x),label)
        if(x.target)line.append(node('b','mi-target','→ '+x.target))
        panel.append(line)
      }
      panel.append(node('div','mi-meter'))
      for(const x of rest.slice(0,2)){
        const line=node('div','mi-next')
        line.append(icon(x),node('span','',x.name+(x.target?' → '+x.target:'')),node('b',''))
        panel.append(line)
      }
    }
    if(!main.length)return
    const fmt=x=>practiceRemaining(x.at-t)
    if(!now.length)panel.querySelector('.mi-count').textContent=fmt(main[0])
    panel.style.setProperty('--left',now.length?1:Math.min(1,(main[0].at-t)/5))
    panel.querySelectorAll('.mi-next b').forEach((n,i)=>n.textContent=fmt(rest[i]))
  }
  function jump(){
    if(!sorted.length)return
    const event=sorted.find(x=>x.at>t+(auto&&!run?3.01:.1))
    const aim=Math.max(practice.start,(event||sorted[0]).at-3)
    reset(practice.start)
    auto=run=true;ready=false
    const muted=ui('sfx').checked
    ui('sfx').checked=false
    for(let i=0;i<16000&&run&&t<aim-.00001;i++)tick(Math.min(.012,aim-t))
    ui('sfx').checked=muted
    stopEffects()
    run=false
    if(typeof recenter==='function')recenter()
    update();draw();show()
  }
  function mount(){
    marks=anchors[drillID.split('-').pop()]
    if(!marks)return
    panel=node('section','mi-panel'+(practice.phase==='P2'?' mi-right':''))
    panel.hidden=true
    ui('view').append(panel)
    const tools=node('div','mi-tools')
    const label=node('label','')
    button=node('input','')
    button.type='checkbox'
    button.autocomplete='off'
    try{enabled=localStorage.getItem(preference)==='1'}catch{}
    button.checked=enabled
    label.append(button,'技能提示')
    button.onchange=()=>{
      enabled=button.checked
      try{localStorage.setItem(preference,enabled?'1':'0')}catch{}
      button.blur()
      refresh();show()
    }
    note=node('span','')
    skip=node('button','','預覽下一招 ▸')
    skip.title='跳到示範，按空白鍵播放'
    skip.onclick=()=>{skip.blur();jump()}
    tools.append(label,note,skip)
    ui('roles').after(tools)
    refresh()
    const frame=()=>{show();requestAnimationFrame(frame)}
    frame()
  }
  function connect(fn){remote=fn;if(panel)refresh()}
  return {mount,connect,fromPlan}
  function art(name){return typeof mitigationArt==="function"?mitigationArt(name):""}
})()
