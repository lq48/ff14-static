import { createPersonal } from './review-personal.js?v=1'
const $=id=>document.getElementById(id)
const clamp=(a,min,max)=>Math.max(min,Math.min(a,max)),pad=n=>('0'+n).slice(-2)
function fmt(t,d=0){t=Math.max(0,Math.floor(t));return (t>=3600000?Math.floor(t/3600000)+':':'')+pad(Math.floor(t/60000)%60)+':'+pad(Math.floor(t/1000)%60)+(d?'.'+String(t%1000).padStart(3,'0').slice(0,d):'')}
const colors={T:'#82baff',H:'#83e3ae',D:'#ff857f',B:'#ffcf81'}
const markerKey='feidi.replay.marker.v1'
let markerMode='icons'
const jobTitles={"PLD": "騎士", "WAR": "戰士", "DRK": "暗黑騎士", "GNB": "絕槍戰士", "WHM": "白魔道士", "SCH": "學者", "AST": "占星術師", "SGE": "賢者", "MNK": "武僧", "DRG": "龍騎士", "NIN": "忍者", "SAM": "武士", "RPR": "奪魂者", "VPR": "毒蛇劍士", "BRD": "吟遊詩人", "MCH": "機工士", "DNC": "舞者", "BLM": "黑魔道士", "SMN": "召喚士", "RDM": "赤魔道士", "PCT": "繪靈法師"}
const jobImages=Object.create(null),jobRx=new RegExp('\\b('+Object.keys(jobTitles).join('|')+')(\\d*)\\b','g')
for(const j of Object.keys(jobTitles)){
 const im=new Image(96,96)
 im.src='./icons/jobs/'+j+'.webp'
 jobImages[j]=im
}
function jobName(token){
 return String(token).replace(jobRx,(_,j,n)=>jobTitles[j]+(n?' '+n:''))
}
function jobTitle(a){return jobName(a.label)}
function glyph(token,named=false){
 let m=/^([A-Z]{3})(\d*)$/.exec(String(token))
 if(!m||!jobImages[m[1]])return html(token)
 let [,code,no]=m, name=jobTitles[code]+(no?' '+no:'')
 return '<span class="jobPic" title="'+name+'"><img width="24" height="24" alt="'+(named?'':name)+'" src="'+jobImages[code].src+'">'+(no&&!named?'<sup>'+no+'</sup>':'')+'</span>'+(named?'<span class="jobName">'+name+'</span>':'')
}
function withJobs(v){return html(v).replace(jobRx,j=>glyph(j))}
function jobText(node,v){
 if(node._lastJobText===v)return
 node._lastJobText=v
 node.innerHTML=withJobs(v)
}
function enhanceText(root){
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
 let node,targets=[]
 while(node=walker.nextNode()){
  if(node.parentNode.closest('svg,.noteText,select,.jobPic'))continue
  if(node.nodeValue.match(jobRx))targets.push(node)
 }
 for(let n of targets){
  const part=document.createElement('template')
  part.innerHTML=withJobs(n.nodeValue)
  n.replaceWith(part.content)
 }
}
function markerChoice(value,save=true){
 markerMode=value==='dots'?'dots':'icons'
 $('dotsMode').setAttribute('aria-pressed',markerMode==='dots')
 $('iconsMode').setAttribute('aria-pressed',markerMode==='icons')
 if(save){
  try{localStorage.setItem(markerKey,markerMode)}catch{}
  mouse=null;render()
 }
}
try{markerChoice(localStorage.getItem(markerKey),false)}catch{}
$('dotsMode').onclick=()=>markerChoice('dots')
$('iconsMode').onclick=()=>markerChoice('icons')
const settings={grid:['5 m 格線與測距',true],way:['實戰場標',true],aoe:['技能範圍與場地物件',true],mark:['頭標與連線',true],fx:['狀態與倒數',true],dir:['隊員朝向',false],trail:['追蹤角色近 3 秒動線',true],all:['全隊動線',false],bodies:['顯示倒地隊員',true],auto:['加入一般攻擊、順劈與龍爪',false]}
const show={}
let mouse=null,raf=0,runs,run,events,units,t=0,focus=1,playing=false,last=0,loop=false,A=null,B=null,follow=true,active=-1,stagePoints=[],timer,currentIndex=0,storage=null,stats=[],num=8
for(const [k,[title,checked]] of Object.entries(settings)){
 let label=document.createElement('label'),box=document.createElement('input');box.type='checkbox';show[k]=box.checked=checked;box.onchange=()=>{show[k]=box.checked;if(k==='auto')makeList();render()};label.append(box,title);$('prefs').append(label)
}
const labelStage=['P1 雙塔尼亞','P2 轉場','P2 五龍','台詞一','台詞二','台詞三','俯衝台詞','小龍俯衝']
const quote={6492:'月環 → 鋼鐵',6493:'月環 → 分攤',6494:'分攤 → 鋼鐵',6495:'分攤 → 月環',6496:'凶鳥衝 → 鋼鐵',6497:'凶鳥衝 → 月環',6500:'分散 → 跳坦',6501:'跳坦 → 分攤'}
const skill={9895:'一般攻擊',9896:'順劈',9897:'死刑',9898:'旋風',9899:'旋風觸發',9900:'火球分攤',9901:'液體地獄',9902:'生成黑球',9903:'黑球爆炸',9904:'黑球全場爆炸',9908:'一般攻擊',9909:'龍爪',9910:'凶鳥尖喙',9912:'轉場擊退',9913:'轉場扇形',9915:'鋼鐵',9916:'月環',9917:'分攤',9918:'凶鳥衝',9919:'超新星',9920:'分散',9921:'跳坦',9922:'五龍出現',9925:'火連線判定',9926:'冰球',9927:'點雷',9928:'雷爆炸',9929:'死宣',9930:'白圈',9931:'火龍俯衝',9932:'冰龍俯衝',9933:'雷龍俯衝',9934:'暗龍俯衝',9935:'光龍俯衝'}
const statusName={210:'死宣',344:'拘束器',464:'火',465:'冰',466:'雷',216:'麻痺',1272:'斬耐降',1434:'魔力過敏',783:'無法行動'}
const markName={117:'火球',118:'黑球',20:'俯衝'}
function toast(s){$('msg').textContent=s;$('msg').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('msg').hidden=true,4200)}
function btn(name,fn,cls=''){let el=document.createElement('button');el.className=cls;if(cls==='jump')jobText(el,name);else el.textContent=name;el.onclick=fn;return el}
function loadRuns(index,data=null){
 runs=index;storage=data;initLimits();auIndex();updateFireEntry();$('pull').replaceChildren()
 runs.forEach(o=>$('pull').add(new Option('#'+pad(o.no)+'　'+fmt(o.duration)+'　'+labelStage[o.stage],o.i)))
 $('source').textContent='首領戰 · '+runs.length+' 場'
 $('numbers').innerHTML=[['總場次',0],['轉場擊退',1],['進入五龍',2],['台詞三',5],['俯衝台詞',6],['俯衝讀條',7]].map(([name,v])=>'<div>'+name+'<b>'+runs.filter(o=>o.stage>=v).length+'</b></div>').join('')+'<div class="tw">首死前有旋風<b>'+runs.filter(o=>o.tw!=null).length+'</b></div>'
 $('catalogCount').textContent='累計戰鬥 '+fmt(runs.reduce((a,b)=>a+b.duration,0))
 $('deathSelect').replaceChildren(new Option('首死職業',''),...[...new Set(runs.map(o=>o.first?.label).filter(Boolean))].sort().map(l=>new Option(jobName(l),l)))
 $('stageSelect').value='0';$('category').value=''
 let best=runs.reduce((a,b)=>a.stage>b.stage||a.stage===b.stage&&a.duration-(a.p2||0)>b.duration-(b.p2||0)?a:b)
 currentIndex=0;startHub()
}
function catalog(){
 $('deathGlyph').innerHTML=glyph($('deathSelect').value)
 let flag=$('stageSelect').value==='tw'
 $('hint').hidden=!flag
 const matches=runs.filter(o=>(flag?o.tw!=null:o.stage>=+$('stageSelect').value)&&(!$('deathSelect').value||o.first?.label===$('deathSelect').value))
 $('found').textContent=matches.length+' 場'
 $('table').scrollTop=0
 $('table').innerHTML='<div class="entry titles"><span>場次</span><span>時長</span><span>最遠進度</span><span>首次倒地</span><span>回看</span></div>'
 if(flag)$('table').querySelector('.titles').children[2].textContent='觸發時間'
 for(let o of matches){
  const el=document.createElement('div'),jump=async v=>{if(!await ensure(o.i))return;$('catalogBox').close();viewer();setRun(o.i,v)}
  el.className='entry'+(o.i===currentIndex?' chosen':'')
  const target=o.dive||o.yells.at(-1)?.t||o.dragons||o.p2||0
  el.append(btn('#'+pad(o.no),()=>jump(0),'link'))
  let a=document.createElement('small');a.textContent=fmt(o.duration);el.append(a)
  el.append(btn(flag?'旋風 '+fmt(o.tw,1):labelStage[o.stage],()=>jump(Math.max(0,flag?o.tw-3200:target-1000)),'link'))
  let b=document.createElement('small');b.className='firstIcons';b.innerHTML=o.first?glyph(o.first.label)+' '+fmt(o.first.t):'—';el.append(b)
  el.append(btn(o.first?'首死前 5s':'開戰',()=>jump(Math.max(0,(o.first?.t||0)-5000))))
  $('table').append(el)
 }
}
$('catalog').onclick=()=>{play(false);catalog();$('catalogBox').showModal()}
$('stageSelect').onchange=$('deathSelect').onchange=catalog
function setRun(i,at=0){
 play(false);currentIndex=i;$('pull').value=i
 run=storage[i];units=run.units;num=units.length-2;focus=Math.max(0,units.findIndex(a=>a.label===person));$('range').max=run.duration
 $('total').textContent='/ '+fmt(run.duration,2)
 $('foot').textContent='絕巴哈  ·  團練復盤　｜　#'+pad(runs[i].no)+'　'+run.reason+'　·　'+run.deaths.length+' 次倒地'
 $('progress').textContent=labelStage[runs[i].stage]
 $('chap').replaceChildren();setupSquad()
 function chapter(name,time){if(time!=null)$('chap').append(btn(name,()=>{setFollow(true);go(time)}))}
 chapter('開戰',0);if(run.deaths.length)chapter('首死前 5s',run.deaths[0].t-5000)
 if(runs[i].tw)chapter('首死前旋風',runs[i].tw-3200)
 if(run.p2)chapter('轉場擊退',run.p2-2800)
 if(run.dragons)chapter('五龍',run.dragons-1500)
 run.yells.forEach((y,j)=>chapter(['台詞一','台詞二','台詞三','俯衝台詞'][j]||'台詞 '+(j+1),y.t))
 if(run.dive)chapter('俯衝讀條',run.dive+200)
 chapter('最後 10s',run.duration-10000)
 follow=true;$('follow').setAttribute('aria-pressed',true);A=B=null;loop=false;$('category').value=''
 onRun();makeList();go(at)
}
function makeList(){
 events=[];active=-1;$('list').replaceChildren()
 const filter=$('category').value
 function put(title,color,end,lead,detail,tag='',start=lead,parts=[]){
  if(filter&&!(title+tag).includes(filter))return
  events.push({title,color,end,lead:Math.max(0,lead),start,detail,tag,parts})
 }
 const regular=[9895,9896,9908,9909]
 const groups=[]
 for(let a of run.actions){
  if(!skill[a.aid]||(!show.auto&&regular.includes(a.aid)))continue
  let g=groups.at(-1)
  if(g&&g[0].aid===a.aid&&a.end-g[0].end<260&&[9913,9920,9928,9903].includes(a.aid))g.push(a)
  else groups.push([a])
 }
 for(let parts of groups){
  let a=parts[0],id=a.aid,name=skill[id],color=({9900:'#ffb85d',9898:'#67dbbd',9899:'#ff6564',9902:'#c2a5ff',9903:'#c2a5ff',9904:'#ff6666',9927:'#b29afd',9928:'#b29afd',9929:'#b9a2e0',9930:'#faf5ed',9917:'#ffd884'})[id]||'#8eacbe'
  let targets=[...new Set(parts.flatMap(x=>x.hits))].map(i=>units[i].label)
  if([9900,9925,9917].includes(id)&&targets.length)name+=' · '+targets.length+' 人'
  if([9897,9910,9918,9926].includes(id)&&a.target>=0&&a.target<num)name+=' · '+units[a.target].label
  if(a.cut)name+='（中斷）'
  let lead=a.start===a.end?a.start-2500:a.start
  if(id===9900)lead=run.icons.findLast(s=>s.t<a.end&&s.icon===117&&s.who===a.target)?.t??lead
  if(id===9925)lead=run.tethers.findLast(s=>s.t<a.end&&s.who===a.target)?.t??lead
  put(name,color,a.end,lead,targets.length?'對象　'+targets.join(' '):'無隊員目標紀錄','',a.start,parts)
 }
 run.yells.forEach((y,i)=>put(['台詞一','台詞二','台詞三','俯衝台詞'][i]||'台詞','#f6cf87',y.t,y.t,quote[y.num]||'台詞 '+y.num,'台詞',y.t))
 for(let d of run.deaths)put('死亡 · '+d.label,'#ff797e',d.t,d.t-5000,'點名稱回看倒地前 5 秒','死亡',d.t)
 for(let s of run.icons)put(markName[s.icon]+'頭標 · '+units[s.who].label,'#90dcee',s.t,s.t,'頭標 '+s.icon,'頭標',s.t)
 for(let s of run.tethers)put('火連線 · '+units[s.who].label,'#ffa068',s.t,s.t,'火角 → '+units[s.who].label,'連線',s.t)
 events.sort((a,b)=>a.end-b.end)
 $('count').textContent=events.length+' 筆'
 events.forEach((e,i)=>{
  const el=document.createElement('div');el.className='ev';el.style.setProperty('--ev',e.color)
  el.append(document.createElement('i'),btn(e.title,()=>{go(e.lead);if(e.tag==='死亡'){let d=runs[currentIndex].loss.find(q=>q.t===e.end&&e.title.endsWith(q.label));if(d){focus=d.who;historyView(d);render()}}},'jump'),btn(fmt(e.end,2),()=>{go(e.end);panel(i)},'hit'))
  el.title=jobName(e.detail)+' · '+fmt(e.end,3)
  $('list').append(el)
 })
}
$('category').onchange=()=>{makeList();setFollow(true);render()}
function panel(ix){
 if(ix!==active){$('list').children[active]?.classList.remove('active');active=ix;$('list').children[ix]?.classList.add('active');if(follow)scrollActive()}
 let e=events[ix],cast=e&&t>=e.start&&t<e.end
 jobText($('current'),e?e.title:events.length?'事件結束':'無符合事件')
 $('down').textContent=e?(e.end<=t?fmt(e.end,2):'−'+((e.end-t)/1000).toFixed(2)+'s'):''
 $('bar').style.width=(e?(t>=e.end?100:cast?100*(t-e.start)/(e.end-e.start):0):0)+'%'
 $('bar').style.background=e?.color||'#ccc'
 $('detail').textContent=e?(e.parts.length?'技能 '+e.parts[0].aid+'　·　':e.tag+'　·　')+fmt(e.end,3):'可切換上方場次或事件篩選'
 jobText($('result'),e?.detail||'')
}
function updatePanel(){
 let ix=events.findIndex(e=>e.end>=t);if(ix<0)ix=events.length
 if(ix>0&&t-events[ix-1].end<450&&events[ix]?.end!==t)ix--
 if(events[active]?.end===t)ix=active
 panel(ix)
}
function isDead(a,at=t){const row=a.life?.[lastRow(a.life,at)];return row&&row[0]<=at&&row[1]}
function enabled(o){return o.t<=t&&t<(o.end??run.duration)}
function effects(i){
 const list=run.status.filter(o=>o.who===i&&enabled(o)).map(o=>({s:statusName[o.sid]+(o.due?' '+Math.max(0,Math.ceil((o.due-t)/1000)):'') ,id:o.sid}))
 for(let o of run.icons)if(o.who===i&&enabled(o))list.unshift({s:markName[o.icon],id:o.icon})
 if(run.tethers.some(o=>o.who===i&&enabled(o)))list.unshift({s:'火線',id:5})
 return list
}
function lastRow(rows,at){
 let lo=0,hi=rows.length;while(lo<hi){let m=(lo+hi)>>1;if(rows[m][0]<=at)lo=m+1;else hi=m}return Math.max(0,lo-1)
}
function position(a,at){
 let i=lastRow(a.path,at),[when,x,z,rot]=a.path[i],b=a.path[i+1]
 if(b&&b[0]-when<=100&&when<at&&Math.hypot(b[1]-x,b[2]-z)<4){
  let k=(at-when)/(b[0]-when);x+=(b[1]-x)*k;z+=(b[2]-z)*k;rot+=Math.atan2(Math.sin(b[3]-rot),Math.cos(b[3]-rot))*k
 }
 let [,hp,max]=a.hp?a.hp[lastRow(a.hp,at)]:[0,0],dir=['南','東南','東','東北','北','西北','西','西南'][(Math.round(rot*4/Math.PI)%8+8)%8]
 return {x,z,rot,dir,hp,max,pct:max?clamp(100*hp/max,0,100):0}
}
function scrollActive(){
 const el=$('list').children[active],l=$('list');if(!el)return
 l.scrollTop+=el.getBoundingClientRect().top-l.getBoundingClientRect().top-5-Math.floor(Math.max(0,(l.clientHeight-el.offsetHeight)*.4)/el.offsetHeight)*el.offsetHeight
}
function setFollow(b){follow=b;$('follow').setAttribute('aria-pressed',b);if(b)scrollActive()}
function canvas(id){
 const el=$(id),w=el.clientWidth,h=el.clientHeight,d=Math.min(devicePixelRatio||1,3)
 if(el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){el.width=Math.round(w*d);el.height=Math.round(h*d)}
 let c=el.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);return [c,w,h]
}
function draw(pos){if(!$("hub").hidden)return;
 const [c,w,h]=canvas('field'),m=Math.min(w,h),k=m/55,cx=w/2,cy=h/2,R=21,r=R*k,small=m<440
 const X=x=>cx+x*k,Y=z=>cy+z*k,pi=Math.PI
 function path(points,stroke,l=1,fill=null,close=false){
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y);if(close)c.closePath()
  if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=l;c.stroke()}
 }
 function circle(x,y,r,stroke,fill,l=1){c.beginPath();c.arc(x,y,r,0,2*pi);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=l;c.stroke()}}
 function label(s,x,y,color='#c3cfdb',size=12,bg=null){
  c.font='600 '+size+'px "Segoe UI", "Microsoft JhengHei", sans-serif';c.textAlign='center';c.textBaseline='middle'
  if(bg){const tw=c.measureText(s).width;c.fillStyle=bg;c.beginPath();c.roundRect(x-tw/2-5,y-size*.72-2,tw+10,size*1.44+4,4);c.fill()}
  c.fillStyle=color;c.fillText(s,x,y+.6)
 }
 function facing(x,y,angle,rad,color,len){
  c.save();c.translate(x,y);c.rotate(-angle);path([[-len*.65,rad-2],[0,rad+len],[len*.65,rad-2]],'#0b1017',1.3,color,true);c.restore()
 }
 const boss=pos[bossIndex()],bx=X(boss.x),by=Y(boss.z),br=(bossIndex()===num?3.96:2.55)*k
 const zones=run.zones.filter(enabled).map(a=>({...a,...position(a,t)}))
 const dragons=zones.filter(a=>a.type.length===1),dc={'火':'#ff926b','冰':'#8edaff','雷':'#cca3ff','暗':'#c0b8d6','光':'#ffdd87'}
 circle(cx,cy,r,'#b59a70','#172734',1.5);circle(cx,cy,r+4,'#594b38',null,1)
 c.save();c.beginPath();c.arc(cx,cy,r,0,2*pi);c.clip()
 if(show.grid)for(let i=-20;i<=20;i+=5){
  let j=i*k,col=i===0?'#536779':'#334652'
  path([[cx+j,cy-r],[cx+j,cy+r]],col);path([[cx-r,cy+j],[cx+r,cy+j]],col)
 }
 function zone(x,y,R,col='#ff936e',fill='#f9684138',dash=false){
  c.setLineDash(dash?[4,3]:[]);circle(X(x),Y(y),R*k,col,fill,1.5);c.setLineDash([])
 }
 function cast(a){
  const id=a.aid,x=X(a.x),y=Y(a.z)
  if(id>=9931&&id<=9935){
   c.save();c.translate(x,y);c.rotate(-a.rot);c.fillStyle='#ff603540';c.fillRect(-10*k,0,20*k,52*k);c.strokeStyle='#ffa272';c.lineWidth=1.7;c.strokeRect(-10*k,0,20*k,52*k)
   for(let i=6;i<41;i+=6)path([[-4,i*k-5],[0,i*k],[4,i*k-5]],'#ffd2a7',1.8)
   c.restore()
  }
  if(id===9913){let an=pi/2-a.rot;c.beginPath();c.moveTo(x,y);c.arc(x,y,24.5*k,an-pi/16,an+pi/16);c.closePath();c.strokeStyle='#ff996f';c.fillStyle='#ff6c4847';c.fill();c.stroke()}
  if(id===9930)zone(a.x,a.z,4,'#fff','#ffffff21',true)
  if(id===9928)zone(a.x,a.z,5,'#cea8ff','#c18df84a')
  if(id===9903)zone(a.x,a.z,8,'#c7adff','#a57af236')
  if(id===9901)zone(a.x,a.z,6)
  if(id===9919||id===9921)zone(a.x,a.z,5)
  if([9900,9917,9925,9920,9918].includes(id)&&a.target>=0&&a.target<num){
   const p=position(units[a.target],a.end),good=[9900,9917,9925].includes(id)
   zone(p.x,p.z,id===9918?3:4,good?'#ffe47c':'#ff977b',good?'#ffdb6a44':'#ff78543f')
  }
 }
 if(show.aoe){
  for(let o of zones){
   if(o.type==='link')zone(o.x,o.z,2,'#72ddd9','#43cfc849')
   if(o.type==='hell')zone(o.x,o.z,6,'#ed865b','#fc633e27')
   if(o.type==='nova')zone(o.x,o.z,5,'#bba8eb','#63499270')
   if(o.type==='cleanse')zone(o.x,o.z,1.2,'white','#ffffff60')
   if(o.type==='twister'){
    circle(X(o.x),Y(o.z),Math.max(6,k*.8),'#87efc1','#2c796ad9',2)
    c.beginPath();c.arc(X(o.x),Y(o.z),4,0,pi*1.5);c.strokeStyle='#dcfff4';c.stroke()
   }
  }
  for(const a of run.actions)if(a.start<=t&&t<=a.end+(a.start===a.end?450:0)&&!a.cut)cast(a)
  const yell=run.yells.findLast(y=>y.t<=t)
  const mech=yell&&run.actions.find(a=>[9915,9916].includes(a.aid)&&a.end>=t-450&&a.end>=yell.t&&a.end-yell.t<10500)
  if(mech){
   const other=run.actions.filter(a=>a.end>yell.t&&a.end<mech.end&&[9915,9916,9917,9918].includes(a.aid)).at(-1)
   if(!other||t>other.end+450){
    let a=t>=mech.end?mech:boss
    if(mech.aid===9915)zone(a.x,a.z,8.55)
    else{
     c.beginPath();for(let d of [22,6]){c.moveTo(X(a.x)+k*d,Y(a.z));c.arc(X(a.x),Y(a.z),k*d,0,2*pi)}
     c.fillStyle='#f4764e38';c.fill('evenodd');c.strokeStyle='#ff966f';c.lineWidth=1.6;c.stroke()
    }
   }
  }
  for(let s of run.status)if(s.sid===466&&enabled(s)){let a=pos[s.who];zone(a.x,a.z,5,'#d4a4ff','#bc89fc38',true)}
  for(let s of run.icons)if(s.icon===117&&enabled(s)){let a=pos[s.who];zone(a.x,a.z,4,'#ffe47c','#ffdb6a2a',true)}
  for(let s of run.tethers)if(enabled(s)){let a=pos[s.who];zone(a.x,a.z,4,'#ffc87b','#ffc87b25',true)}
 }
 if(show.way)for(let [i,[x,y]] of Object.entries(run.way)){
  if(Math.hypot(x,y)>21)continue
  let col=['#ff8a89','#f5cb66','#79b9ff','#c094ee'][i%4]
  label('ABCD1234'[i],X(x),Y(y),col,small?11:14,'#0a1829ce')
 }
 for(let i=0;i<num;i++){
  if(!(show.all||show.trail&&focus===i))continue
  const a=units[i],pts=[],at=Math.max(0,t-3000),p=position(a,at)
  pts.push([X(p.x),Y(p.z)])
  for(let j=lastRow(a.path,at)+1;j<a.path.length&&a.path[j][0]<=t;j++)pts.push([X(a.path[j][1]),Y(a.path[j][2])])
  pts.push([X(pos[i].x),Y(pos[i].z)]);c.lineJoin='round';path(pts,'#071017a8',4);path(pts,colors[a.role],2)
 }
 if(mouse&&show.grid){
  let {x,y}=mouse;c.setLineDash([2,4]);path([[cx-r,y],[cx+r,y]],'#eef6ff70');path([[x,cy-r],[x,cy+r]],'#eef6ff70');c.setLineDash([])
 }
 c.restore()
 for(let i=0;i<32;i++){
  const ang=i*pi/16,dx=Math.cos(ang),dy=Math.sin(ang)
  path([[cx+dx*r,cy+dy*r],[cx+dx*(r-(i%4===0?8:4)),cy+dy*(r-(i%4===0?8:4))]],'#ecd299',1.5)
 }
 if(show.way)for(let [i,[x,y]] of Object.entries(run.way)){
  if(Math.hypot(x,y)<=21)continue
  label('ABCD1234'[i],X(x),Y(y),['#ff8a89','#f5cb66','#79b9ff','#c094ee'][i%4],12,'#0a1829ce')
 }
 label('N',cx-(small&&dragons.some(o=>o.z<-23)?19:0),cy-m/2+10,'#fadc9e',13)
 for(let z of zones.filter(z=>z.type==='orb'))circle(X(z.x),Y(z.z),Math.max(6,k),'#ceabff','#130d20',2)
 for(let s of run.tethers)if(show.mark&&enabled(s)){
  let a=pos[s.who],d=dragons.find(a=>a.type==='火')
  if(d){let pts=[[X(d.x),Y(d.z)],[X(a.x),Y(a.z)]];path(pts,'#fe6d3c',4);path(pts,'#ffefad',1.5)}
 }
 for(let d of dragons){
  circle(X(d.x),Y(d.z),small?9:12,dc[d.type],'#162130',1.5)
  label(d.type,X(d.x),Y(d.z),dc[d.type],small?10:12)
 }
 if(bossVisible()&&boss.hp){
  circle(bx,by,br,'#f1c889','#382c25ad',1.5)
  c.beginPath();c.arc(bx,by,br+3,pi*.5-boss.rot-pi*.72,pi*.5-boss.rot+pi*.72);c.strokeStyle='#ffce84';c.lineWidth=3;c.stroke()
  facing(bx,by,boss.rot,br+3,'#ffdb9d',9)
  label(bossIndex()===num?'雙塔':'奈爾',bx,by,'#ffda98',small?9:11)
 }
 const twMark=cueWind
 if(twMark&&t>=twMark.ct-200&&t<=(twMark.hit??twMark.ct+1000)+1400&&show.aoe){
 let xx=X(twMark.x),yy=Y(twMark.z)
 c.save();c.strokeStyle='#ffad76';c.setLineDash([4,3]);c.lineWidth=2;c.beginPath();c.arc(xx,yy,16,0,2*Math.PI);c.stroke();c.restore()
 }
 const P=pos.slice(0,num).map((a,i)=>({i,x:X(a.x),y:Y(a.z),a,col:colors[units[i].role],dead:isDead(units[i])})).filter(p=>show.bodies||!p.dead)
 function drawJob(p){
  const icon=jobImages[units[p.i].job]
  if(icon?.complete&&icon.naturalWidth){
   c.drawImage(icon,p.x-rad,p.y-rad,rad*2,rad*2)
   let n=units[p.i].label.slice(units[p.i].job.length)
   if(n)label(n,p.x+rad,p.y+rad-2,'#fff',9,'#192838')
  }else circle(p.x,p.y,4,'#071420',p.col,1.4)
 }
 const icons=markerMode==='icons',rad=icons?10:4
 const ordered=[...P].sort((a,b)=>(a.i===focus)-(b.i===focus)||Number(!!b.dead)-Number(!!a.dead))
 for(const p of ordered){
  const {x,y,a,col,dead,i}=p
  if(show.dir&&!dead)facing(x,y,a.rot,rad+2,col,5)
  c.save()
  if(dead)c.globalAlpha=.55
  if(icons)drawJob(p)
  else circle(x,y,4,'#071420',col,1.4)
  c.restore()
  if(dead){
   const stroke=[[x-rad,y+rad],[x+rad,y-rad]]
   path(stroke,'#0b111b',3.8);path(stroke,'#ebeff5',1.35)
  }
 }
 const tracked=P.find(p=>p.i===focus)
 if(tracked){
  circle(tracked.x,tracked.y,rad+3,'#071420',null,3.5)
  circle(tracked.x,tracked.y,rad+3,'#fff',null,1.5)
 }
 const placed=[]
 for(let {x:tx,y:ty,col,i,dead} of P){
  let badge=stats[i]?.find(o=>[117,118,20,5,466,210].includes(o.id)&&(show.mark&&[117,118,20,5].includes(o.id)||show.fx&&[466,210].includes(o.id)))
  if(badge&&!dead){
   let tone=({117:'#a5571b',118:'#432663',20:'#116753',5:'#aa4524',466:'#703ba3',210:'#aa3142'})[badge.id]
   let best=Infinity,px,py
   for(let [dx,dy] of [[12,-rad-9],[-12,-rad-9],[0,-rad-9],[12,rad+9],[-12,rad+9],[rad+19,0],[-rad-19,0],[20,-rad-16],[-20,-rad-16]]){
    let xx=clamp(tx+dx,22,w-22),yy=clamp(ty+dy,12,h-12),cost=0
    for(let point of P)if(point.i!==i&&Math.abs(point.x-xx)<rad+15&&Math.abs(point.y-yy)<rad+8)cost+=35
    for(let o of placed)if(Math.abs(o.x-xx)<35&&Math.abs(o.y-yy)<20)cost+=60
    if(cost<best){px=xx;py=yy;best=cost}
   }
   placed.push({x:px,y:py});label(badge.s,px,py,'white',10,tone)
  }
 }
 stagePoints=P.map(({x,y,i})=>({x,y,i}))
 if(mouse&&show.grid&&Math.hypot(mouse.x-cx,mouse.y-cy)<r){
  let x=(mouse.x-cx)/k,z=(mouse.y-cy)/k,dist=Math.hypot(x-pos[focus].x,z-pos[focus].z)
  let nearest=stagePoints.map(p=>({...p,d:Math.hypot(p.x-mouse.x,p.y-mouse.y)})).sort((a,b)=>a.d-b.d)[0]
  let tip=(nearest?.d<=11?jobTitle(units[nearest.i])+'　':'')+'X '+x.toFixed(1)+'  Z '+z.toFixed(1)+'  ·  距 '+jobTitle(units[focus])+' '+dist.toFixed(1)+' m'
  c.font='600 12px "Segoe UI","Microsoft JhengHei",sans-serif'
  const margin=Math.min(w/2,10+c.measureText(tip).width/2)
  label(tip,clamp(mouse.x,margin,w-margin),mouse.y<60?mouse.y+32:mouse.y-28,'#f5faff',12,'#091119f5')
 }
}
function bossIndex(){return run.p2&&t>=run.p2?num+1:num}
function bossVisible(){return !(run.leave&&t>=run.leave&&(!run.nael||t<run.nael))}
function timeline(){
 const [c,w,h]=canvas('ruler'),x=v=>6+v/run.duration*(w-12),y=15
 c.fillStyle='#344150';c.fillRect(6,y-2,w-12,4)
 c.fillStyle='#ddbb83';c.fillRect(6,y-2,x(t)-6,4)
 if(A!==null&&B!==null){c.fillStyle='#fcd08930';c.fillRect(x(A),0,x(B)-x(A),y+10)}
 for(let e of events){
  c.fillStyle=e.color;c.beginPath();c.arc(x(e.end),y,3.5,0,2*Math.PI);c.fill();c.strokeStyle='#121922';c.lineWidth=1;c.stroke()
 }
 let step=1000*([1,2,5,10,15,20,30,45,60,90,120,180,300,600].find(z=>z*1000*w/run.duration>=66)||1200)
 c.font='11px Consolas,monospace';c.fillStyle='#96a7bb'
 for(let i=0;i<run.duration-step*.62;i+=step){
  c.fillRect(x(i),y+8,1,4);c.textAlign=i?'center':'left';c.fillText(fmt(i),i?x(i):0,h-4)
 }
 c.textAlign='right';c.fillText(fmt(run.duration),w,h-4)
 for(let z of [A,B])if(z!==null){c.fillStyle='#ffdc99';c.fillRect(x(z)-1,0,2,28)}
 c.beginPath();c.arc(x(t),y,6,0,Math.PI*2);c.fillStyle='#ffe0ac';c.fill();c.strokeStyle='#ae8459';c.stroke()
}
function render(){
 if(!run||!events||!$('hub').hidden)return
 $('clock').textContent=fmt(t,2);$('range').value=Math.round(t);$('range').setAttribute('aria-valuetext',fmt(t,2))
 $('stamp').textContent='紀錄時間 '+fmt(run.offset+t,3)
 $('loopInfo').textContent=[A===null?'':'A '+fmt(A,2),B===null?'':'B '+fmt(B,2)].filter(Boolean).join(' → ')
 $('loop').setAttribute('aria-pressed',loop)
 let pos=units.map(a=>position(a,t)),boss=pos[bossIndex()]
 $('boss').textContent=bossIndex()===num?'P1  雙塔尼亞':!run.nael||t<run.nael?'P2  轉場':'P2  奈爾'
 $('bhp').textContent=bossVisible()?boss.pct.toFixed(1)+'%':''
 $('bossHp').style.width=(bossVisible()?boss.pct:0)+'%'
 jobText($('focus'),'追蹤 '+units[focus].label)
 stats=pos.slice(0,num).map((a,i)=>effects(i))
 raidStrip();teamViews.forEach((v,i)=>drawPartyRow(v,pos[i],i))
 updatePanel();draw(pos);timeline();syncPlayer()

}
function play(b){
 if(b)mouse=null
 if(b&&t>=run.duration)t=0
 if(b&&loop&&(t<A||t>=B))t=A
 if(!b)cancelAnimationFrame(raf)
 if(!playing&&b){last=performance.now();raf=requestAnimationFrame(step)}
 const changed=playing!==b;playing=b;if((changed||b)&&ytReady)ytCommand(b);if(!b&&!free)vid.pause();$('play').setAttribute('aria-label',b?'暫停':'播放')
 $('play').innerHTML='<svg viewBox="0 0 20 20" fill="currentColor"><path d="'+(b?'M4 3h4v14H4zm8 0h4v14h-4z':'M5 2 18 10 5 18z')+'"/></svg>'
}
function step(now){
 if(!playing)return
 if(ytLinked())return ytStep(now)
 t+=clamp(now-last,0,150)*parseFloat($('speed').value);last=now
 if(loop&&t>=B)t=A+(t-A)%(B-A)
 else if(t>=run.duration){t=run.duration;play(false)}
 render();if(playing)raf=requestAnimationFrame(step)
}
function go(v,keepPlaying=false){
 const target=clamp(Math.round(v),0,run.duration)
 if(!keepPlaying||target===run.duration)play(false)
 t=target
 if(loop&&(t<A||t>B))loop=false
 render();ytSeek()
}
function skip(seconds){
 setFollow(true)
 go(t+seconds*1000,true)
}
function jump(n){
 const e=n>0?events.find(a=>a.end>t+1):events.findLast(a=>a.end<t-1)
 setFollow(true);go(e?e.end:n>0?run.duration:0)
}
$('field').onpointermove=e=>{if(e.pointerType==='mouse'&&!playing){mouse={x:e.offsetX,y:e.offsetY};draw(units.map(a=>position(a,t)))}}
$('field').onpointerleave=()=>{mouse=null;if(!playing)render()}
let lastMarkerTap=null
$('field').onclick=e=>{
 const x=e.offsetX,y=e.offsetY
 const nearby=stagePoints.map(p=>({i:p.i,d:Math.hypot(p.x-x,p.y-y)})).filter(p=>p.d<14).sort((a,b)=>a.d-b.d||a.i-b.i)
 if(!nearby.length){lastMarkerTap=null;return}
 const same=lastMarkerTap&&lastMarkerTap.run===run&&Math.hypot(x-lastMarkerTap.x,y-lastMarkerTap.y)<5&&performance.now()-lastMarkerTap.time<2400
 const ix=same?(nearby.findIndex(p=>p.i===focus)+1)%nearby.length:0
 focus=nearby[ix].i;lastMarkerTap={x,y,run,time:performance.now()};mouse=null;render()
}
$('list').addEventListener('wheel',()=>setFollow(false));$('list').addEventListener('touchmove',()=>setFollow(false));$('follow').onclick=()=>setFollow(!follow)
$('play').onclick=()=>play(!playing);$('range').oninput=e=>{setFollow(true);go(+e.target.value)}
$('range').onpointerdown=()=>play(false)
$('home').onclick=()=>{setFollow(true);loop=false;go(0)}
$('prev').onclick=()=>jump(-1);$('next').onclick=()=>jump(1)
for(const button of document.querySelectorAll('.transportKeys [data-skip]'))button.onclick=()=>skip(Number(button.dataset.skip))
$('back').onclick=()=>go(t-100);$('forward').onclick=()=>go(t+100)
$('a').onclick=()=>{A=Math.round(t);if(B!==null&&A>=B)B=null;loop=false;render()}
$('b').onclick=()=>{if(Math.round(t)<=(A??0))return toast('B 要晚於 A。');A??=0;B=Math.round(t);loop=false;render()}
$('loop').onclick=()=>{if(A===null||B===null)return toast('請先用「設 A」和「設 B」標記要重看的區間。');loop=!loop;if(loop)play(true);render()}
$('clear').onclick=()=>{A=B=null;loop=false;render()}
$('pull').onchange=async e=>{
 const i=+e.target.value
 if(await ensure(i))setRun(i);else $('pull').value=currentIndex
}
for(let [a,b] of [['info','help'],['layers','panel']])$(a).onclick=()=>{play(false);$(b).showModal()}
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
document.addEventListener('keydown',e=>{
 if(!$('hub').hidden||e.isComposing||e.target.isContentEditable||e.target.matches('video,textarea,input:not(#range)')||e.altKey||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]')||e.target.tagName==='SELECT'&&e.code!=='Space')return
 const n=e.shiftKey?30:5
 const actions={Space:()=>play(!playing),ArrowLeft:()=>skip(-n),ArrowRight:()=>skip(n),
  Comma:()=>$('back').click(),Period:()=>$('forward').click(),
  BracketLeft:()=>jump(-1),BracketRight:()=>jump(1),Home:()=>$('home').click(),End:()=>go(run.duration),KeyA:()=>$('a').click(),KeyB:()=>$('b').click()}
 if(actions[e.code]){e.preventDefault();if(!e.repeat||e.code!=='Space')actions[e.code]()}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false)})

function save(full){
 play(false)
 let meta={schema:'feidi.ucob-study.v2',pull:runs[currentIndex].no,timeUnit:'ms',origin:'COM+',effect:'CST!',coordinates:'world X east, Z south, m; rotation radians (sin,cos); local x east y north',center:[0,0],radius:21}
 let snapshot={time:Math.round(t),way:run.way,units:units.map((a,i)=>{let p=position(a,t);return {label:a.label,role:a.role,me:a.me,...p,local:{x:p.x,y:-p.z},dead:!!isDead(a),effects:stats[i]||[]}}),zones:run.zones.filter(enabled).map(a=>({type:a.type,...position(a,t)})),actions:run.actions.filter(a=>a.start<=t&&a.end>=t),icons:run.icons.filter(enabled),tethers:run.tethers.filter(enabled)}
 let link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify({...meta,...(full?{replay:run}:{snapshot})},null,full?0:2)],{type:'application/json'}));link.download='UCoB-'+pad(currentIndex+1)+'-'+(full?'pull':Math.round(t)+'ms')+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
$('save').onclick=()=>save(false);$('all').onclick=()=>save(true)
let reports=[],links=new Map(),movieURL='',ready=false,free=false,points=[],anchorAt=0,sourceErr='',logInfo='',busy=false
const vid=$('movie')

function parseReport(ana){
 return ana.pulls.map(p=>({s:p.s,d:p.d,code:ana.reps[p.r].c,id:p.f,events:p.ds.map(d=>({
   kind:'death',job:ana.pl[d.p]?.j,label:ana.ab[d.a]||'倒地',t:d.t
 }))}))
}
function jobUnique(o,j){return j&&o.jobs.includes(j)&&o.jobs.filter(v=>v.replace(/\d+$/,'')===j).length===1}
function candidate(o,f,manual=false){
 let gap=f.s-o.epoch,dur=f.d-o.duration
 if(!manual&&(Math.abs(gap)>12000||Math.abs(dur)>25000))return null
 let rests=[]
 for(let e of f.events){
  let possible=e.kind==='death'&&jobUnique(o,e.job)?o.loss.filter(d=>d.label===e.job).map(d=>d.t):e.kind==='cast'&&e.id===9898?[...new Set(o.wind.map(w=>w.ct))]:[]
  if(!possible.length)continue
  let delta=possible.map(t=>t-e.t).sort((a,b)=>Math.abs(a-(manual?0:gap))-Math.abs(b-(manual?0:gap)))[0]
  if(Math.abs(delta-(manual?0:gap))<4000)rests.push(delta)
 }
 rests.sort((a,b)=>a-b)
 let mid=rests[Math.floor(rests.length/2)],valid=rests.filter(x=>Math.abs(mid-x)<1000)
 let offset=valid.length?mid:manual?0:gap
 return {f,gap,dur,manual,n:valid.length,offset}
}
function logRows(o,j,at){
 let q=links.get(o.i)
 return q&&jobUnique(o,j)?q.f.events.filter(e=>e.job===j&&e.kind!=='cast').map(e=>({...e,t:e.t+q.offset})).filter(e=>e.t>=at-10000&&e.t<=at+1500):[]
}
const linkCode=v=>String(v||'').trim().match(/^(?:https?:\/\/(?:[\w-]+\.)*fflogs\.com\/reports\/)?([a-zA-Z0-9]{8,32})(?:[/?#].*)?$/i)?.[1]
const videoID=()=> $('yt').value.trim().match(/^(?:https?:\/\/)?(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^#]*&)?v=|live\/|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})(?:[?&#/].*)?$/)?.[1]
function sourceState(){
 assign('sources','站位重播 ✓ '+runs.length+' 場　 ·　 FFLogs '+(reports.length?'已配對 '+links.size+' 場':linkCode($('report').value)?'僅連結':'未載入')+'　 ·　 影片 '+(ready?'本機':videoID()?'YouTube 同步':'未載入')+(points.length?'（'+points.length+' 點校正）':''))
 let q=links.get(currentIndex)
 assign('ytLink',ytOn?'收起影片':'YouTube 同步')
 assign('aligned',q?wipeName(q)+' · '+(q.manual?'手動':q.n?q.n+' 個事件核對':'時間初配'):'FFLogs '+(reports.length?'未配對':linkCode($('report').value)?'僅連結':'未載入'))
 $('ffLink').hidden=!linkCode(q?.f.code||$('report').value)
 $('ytLink').hidden=!videoID()||!!movieURL
}
function refreshPairs(){sourceState()}
sel('ffLink',ffOpen)
function hpPlot(a,at){
 let from=Math.max(0,at-10000),x=n=>10+360*(n-from)/Math.max(at-from,1),rows=[a.hp.findLast(v=>v[0]<=from)||a.hp[0],...a.hp.filter(v=>v[0]>from&&v[0]<=at)],y=p=>74-57*p[1]/Math.max(p[2],1)
 return '<svg viewBox="0 0 380 98" aria-label="倒地前 HP 百分比折線圖"><path d="M10 17H370M10 45H370M10 74H370" stroke="#354353"/><path d="M10 '+y(rows[0])+rows.slice(1).map(p=>' H'+x(p[0])+' V'+y(p)).join('')+' H370" fill="none" stroke="#7adadc" stroke-width="2"/><g fill="#b3c7d5" font-size="12"><text x="10" y="12">HP '+Math.round(rows[0][1]*100/Math.max(1,rows[0][2]))+'%</text><text x="10" y="92">'+fm(from)+'</text><text text-anchor="end" x="370" y="92">'+fm(at)+' 倒地</text></g></svg>'
}
function historyView(d){
 if(!d){d=runs[currentIndex].loss.find(q=>q.who===focus&&q.t>=t)||runs[currentIndex].loss.find(q=>q.t>=t)||runs[currentIndex].loss.at(-1)}
 if(!d)return toast('此場沒有倒地紀錄。')
 activeDeath=d;lastHist=null;$('history').hidden=false;$('eventPane').hidden=true
 const el=$('histBody'),o=runs[currentIndex],a=units[d.who],from=Math.max(0,d.t-10000),rows=[]
 let ff=logRows(o,d.label,d.t)
 el.innerHTML='<div class="pickRow">'+glyph(d.label)+'<select aria-label="選擇倒地事件" id="deathPick"></select></div>'+hpPlot(a,d.t)+'<p>點一筆跳到該刻。HP 為實際快照，技能數值取效果量，可能含過量治療，持續效果未必有明細。'+(ff.length?' F 後方為 FFLogs 原始時間，左欄為重播對時。':' 目前只顯示站位紀錄。')+'</p>'
 o.loss.forEach((q,i)=>$('deathPick').add(new Option(fm(q.t)+'　'+jobName(q.label)+'　'+(i?'':'首死')+(skill[q.aid]||''),i)))
 auditLink(el,o,d)
 $('deathPick').value=o.loss.indexOf(d);$('deathPick').onchange=e=>{let q=o.loss[+e.target.value];focus=q.who;historyView(q);A=Math.max(0,q.t-10000);B=Math.min(run.duration,q.t+1300);go(A);assign('cueName',tag(currentIndex)+'　'+q.label+' 倒地');cueWind=null;$('castNow').hidden=$('hitNow').hidden=true;$('compareClip').hidden=true}
 function row(v,label,val='',c=''){if(v>=from&&v<=d.t+50)rows.push({v,label,val,c})}
 for(let [v,i,id,src,k,n] of run.feed)if(i===d.who)row(v,(src>=0?units[src].label+' · ':'')+(skill[id]||'技能 '+id),(k===4?'+':'−')+numStr(n),k===4?'aqua':'salmon')
 for(let [v,h] of a.hp)row(v,'HP 快照',numStr(h))
 for(let e of run.actions)if(!e.cut&&e.hits.includes(d.who)&&!run.feed.some(q=>q[0]===e.end&&q[1]===d.who&&q[2]===e.aid))row(e.end,(skill[e.aid]||'技能 '+e.aid)+' · 目標','','gold')
 for(let q of ff)row(q.kind==='death'&&Math.abs(q.t-d.t)<=1500?d.t:q.t,'F · '+(q.kind==='death'?'倒地 '+fmt(q.t-links.get(o.i).offset,3)+' ':'')+q.label,Number.isFinite(q.n)?(q.kind==='heal'?'+':'−')+numStr(q.n):'','gold')
 row(d.t,d.label+' 倒地','','salmon')
 histRows=rows.sort((a,b)=>a.v-b.v)
 for(let r of histRows){let b=btn('',()=>go(r.v),'hrow '+r.c);b.innerHTML='<time>'+fm(r.v)+'</time><span>'+withJobs(r.label)+'</span>'+html(r.val);el.append(b);r.node=b}
 $('history').scrollTop=0;updateHistory()
}
function updateHistory(){
 if($('history').hidden)return
 let h=histRows.findLast(r=>r.v<=t);if(lastHist===h)return
 lastHist?.node.classList.remove('reached');h?.node.classList.add('reached');lastHist=h
 if(playing&&h){let box=$('history'),off=h.node.getBoundingClientRect().top-box.getBoundingClientRect().top;if(off>box.clientHeight-38||off<0)box.scrollTop+=off-box.clientHeight*.55}
}
sel('toHistory',()=>historyView());sel('toEvents',()=>{$('history').hidden=true;$('eventPane').hidden=false;scrollActive()})
function resetSync(){
 const {ana,video}=session
 reports=parseReport(ana)
 links.clear()
 for(const o of runs){
  const p=ana.pulls[o.no-1],f=reports.find(x=>x.code===ana.reps[p.r].c&&x.id===p.f)
  if(!f)throw Error('缺少場次')
  const q=candidate(o,f)
  if(!q)throw Error('場次時間不符')
  links.set(o.i,q)
  // Logs time = recording time - per-pull offset
  o.offset=p.s-q.offset-runs[0].epoch
 }
 if(video&&Number.isFinite(video.t0)){
   $('yt').value='https://youtu.be/'+video.v
   points=[{x:0,y:runs[0].epoch-video.t0,name:'團隊對時'}]
   ytRestore()
 }
}
function clearMedia(){
 ytStop()
 points=[];ready=free=busy=false;vid.pause();vid.removeAttribute('src');vid.load()
 if(movieURL)URL.revokeObjectURL(movieURL)
 movieURL='';$('yt').value='';toggleFilm(false);sourceErr=''
}
function toggleFilm(b){
 $('film').hidden=!b
 const host=$('roster')
 if(b&&host.parentNode!==$('squadSide')){$('squadSide').prepend(host);sideShow(true)}
 if(!b&&host.parentNode===$('squadSide'))$('film').after(host)
 $('sideSwitch').hidden=!b
 document.querySelector('.grid').classList.toggle('withVideo',b)
 $('showFilm').hidden=b||!ready
}
sel('shutFilm',()=>{play(false);if(ytOn)ytStop();toggleFilm(false);vid.pause()})
sel('showFilm',()=>{toggleFilm(true);syncPlayer(true)})
function videoRate(){return points.length<2?1:(points[1].y-points[0].y)/(points[1].x-points[0].x)}
function videoAt(v){return points.length?points[0].y+(v-points[0].x)*videoRate():NaN}
function syncPlayer(force=false){

 updateHistory()
 if(!ready||!run||$('film').hidden||!$('hub').hidden||free||!points.length)return
 let sec=videoAt(run.offset+t)/1000,valid=sec>=0&&sec<vid.duration
 assign('videoClock',valid?fmt(sec*1000,2):'超出影片範圍')
 if(!valid){if(!vid.paused)vid.pause();vid.style.visibility='hidden';return}
 vid.style.visibility='visible'
 let rate=clamp(videoRate()*parseFloat($('speed').value),.25,4)
 if(Math.abs(vid.playbackRate-rate)>.001)vid.playbackRate=rate
 if((force||Math.abs(vid.currentTime-sec)>(playing?.23:.025))&&(!playing||!vid.seeking))vid.currentTime=sec
 if(!playing&&!vid.paused)vid.pause()
 if(playing&&vid.paused&&!busy){busy=true;vid.play().catch(()=>{}).finally(()=>busy=false)}
}
function setFree(v){
 free=v||!points.length;vid.controls=free;vid.pause();vid.style.visibility='visible'
 assign('free',free?'恢復同步':'獨立找畫面')
 assign('videoTip',free?'影片獨立播放。停在與站位相同的瞬間，按「用此畫面對時」。':'共用下方播放與速度控制。校正後可在此切換小隊追蹤。')
 if(free)assign('videoClock','未連動')
 else syncPlayer(true)
}
vid.onloadedmetadata=()=>{ready=true;sourceErr='';toggleFilm(true);setFree(false);drawPoints();sourceState()}
vid.onerror=()=>{if(movieURL){ready=false;sourceErr='瀏覽器無法讀取此影片，請改用相容格式。';toggleFilm(false);drawPoints();sourceState();toast(sourceErr)}}
$('movieIn').onchange=e=>{
 let f=e.target.files[0];e.target.value='';if(!f)return
 if(ytOn)ytStop()
 if(movieURL){URL.revokeObjectURL(movieURL);points=[]}
 if(videoID()){points=[]; $('yt').value='';sourceErr=''}
 movieURL=URL.createObjectURL(f);ready=false;vid.src=movieURL;vid.load()
}
sel('free',()=>{play(false);setFree(!free)})
function chooseAnchor(now){
 anchorAt=run.offset+(now?Math.round(t):0);assign('chosenTime',tag(currentIndex)+'　'+fmt(anchorAt-run.offset,3))
}
let ytPrior=''
function showSetup(take=false){
 if(!run)return toast('請先開啟一場重播再對時。'); ytPrior=videoID();if(ytReady)ytPause()
 play(false);vid.pause()
 assign('anchor',tag(currentIndex)+'　開戰 '+localDate(runs[currentIndex].epoch)+'，重播游標 '+fmt(t,3)+'。換場請先回到播放器。')
 chooseAnchor(true);$('timecode').value=take?fmt(vid.currentTime*1000,3):''
 refreshPairs();drawPoints();$('setup').showModal()
}
sel('syncNow',()=>chooseAnchor(true));sel('syncStart',()=>chooseAnchor(false))
sel('sync',()=>showSetup());sel('sync2',()=>showSetup());sel('takeTime',()=>showSetup(true))
sel('doneSync',()=>$('setup').close())
$('setup').onclose=()=>{
 if(ytPrior!==videoID()&&!movieURL){
  if(ytOn)ytStop()
  if(!pointsModified){points=[];ytRestore()}
 }
 pointsModified=false
 if(ytReady){ytLoose=!points.length;assign('ytFree',ytLoose?'恢復同步':'獨立找畫面');ytSeek(true)}
 ytSave()
 if(!$('hub').hidden){dashboard();if(ready)viewer()}
 if(ready){toggleFilm(true);setFree(false)}
 if(activeDeath&&!$('history').hidden)historyView(activeDeath)
 sourceState();render()
}
function drawPoints(msg=''){
 assign('points',msg||sourceErr||((ready?'本機影片 '+fmt(vid.duration*1000)+'　':'')+(points.length?points.map((p,k)=>'校正 '+(k+1)+'　'+p.name+' → '+fmt(p.y,3)).join('\n')+(points.length===2?'　倍率 '+videoRate().toFixed(6):''):'尚未設對時點。')))
}
let pointsModified=false
function addPoint(k){
 let v=$('timecode').value.trim()
 if(!/^(?:\d+:){0,2}\d+(?:\.\d{1,3})?$/.test(v))return drawPoints('請填秒數、分:秒或時:分:秒。')
 let parts=v.split(':').map(Number),y=Math.round(parts.reduce((a,b)=>a*60+b,0)*1000)
 if(parts.slice(1).some(n=>n>=60)||!Number.isSafeInteger(y)||ready&&y>vid.duration*1000)return drawPoints('時間超出範圍。')
 let p={x:anchorAt,y,name:tag(currentIndex)+' '+fmt(anchorAt-run.offset,3)}
 if(k===0)points=[p]
 else{
  if(!points.length)return drawPoints('請先設定第一點。')
  let dx=p.x-points[0].x,rate=(y-points[0].y)/dx
  if(Math.abs(dx)<10000||rate<.9||rate>1.1)return drawPoints('兩點需相距 10 秒以上且時間順序一致，請檢查是否剪接或填錯。')
  points=[points[0],p]
 }
 pointsModified=true;drawPoints();sourceState()
}
sel('point1',()=>addPoint(0));sel('point2',()=>addPoint(1));sel('unlink',()=>{try{localStorage.removeItem(ytKey())}catch{};clearMedia();drawPoints();sourceState()})
// YouTube uses the video timeline as master once connected.
let ytPlayer=null,ytOn=false,ytReady=false,ytId='',ytGen=0,ytPoll=0,ytWatch=0,ytDebounce=0,ytLoad=null
let ytInternal=false,ytMoving=false,ytBase=0,ytTick=0,ytHold=null,ytIntent=null,ytSample=NaN,ytGap=false,ytLoose=false,ytLastStatus=''
const ytNow=()=>performance.now()
// Keep an exact paused replay cursor even when the video lands on a nearby frame.
const ytTolerance=.38
let ytPinned=null
const toRecording=sec=>points[0].x+(sec*1000-points[0].y)/videoRate()
const toMovie=()=>videoAt(run.offset+t)/1000
const ytLinked=()=>ytReady&&ytOn&&!ytLoose&&points.length>0&&$('hub').hidden&&!$('film').hidden
const ytValid=sec=>sec>=0&&(!(ytPlayer?.getDuration?.()>0)||sec<ytPlayer.getDuration())
function ytStatus(msg){
 if(ytLastStatus!==msg){assign('ytState',msg);ytLastStatus=msg}
}
function ytButtons(){
 $('ytLink').hidden=!videoID()||!!movieURL
 assign('ytLink',ytOn?'收起影片':'YouTube 同步')
 $('ytCtl').hidden=!ytOn
 $('movie').hidden=ytOn;$('movie').nextElementSibling.hidden=ytOn;$('videoTip').hidden=ytOn
 assign('filmTitle',ytOn?'YouTube':'本機錄影')
 $('ytControls').hidden=!ytReady
 $('ytTip').hidden=ytReady
 $('ytRetry').hidden=ytReady
 $('ytPanel').hidden=!ytOn
 $('film').classList.toggle('youtube',ytOn)
 for(let b of $('speed').options)b.disabled=false
}
function ytStop(){
 ytPinned=null
 ytGen++;clearTimeout(ytWatch);clearTimeout(ytDebounce);clearInterval(ytPoll)
 let p=ytPlayer;ytPlayer=null;ytReady=ytOn=ytLoose=ytGap=ytMoving=false;ytHold=ytIntent=null;ytSample=NaN
 try{p?.destroy()}catch{}
 $('ytPanel').replaceChildren();ytButtons();if(!ready)toggleFilm(false)
}
function ytFailure(msg){
 clearInterval(ytPoll);clearTimeout(ytWatch);clearTimeout(ytDebounce)
 ytReady=false;ytHold=ytIntent=null;play(false);ytStatus('未連線')
 ytButtons();assign('ytTip',msg);$('ytRetry').hidden=location.protocol==='file:'
 $('ytPanel').hidden=true;let p=ytPlayer;ytPlayer=null;ytGen++
 try{p?.destroy()}catch{}
}
function ytLibrary(){
 if(window.YT?.Player)return Promise.resolve()
 if(ytLoad)return ytLoad
 return ytLoad=new Promise((resolve,reject)=>{
  let s=document.createElement('script')
  let timeout=setTimeout(()=>{s.remove();ytLoad=null;reject(Error('讀取逾時'))},15000)
  window.onYouTubeIframeAPIReady=()=>{clearTimeout(timeout);resolve()}
  s.src='https://www.youtube.com/iframe_api';s.async=true
  s.onerror=()=>{clearTimeout(timeout);s.remove();ytLoad=null;reject(Error('網路連線失敗'))}
  document.head.append(s)
 })
}
async function ytOpen(){
 if(!videoID()||movieURL)return toast('請先在資料對時設定 YouTube 網址。')
 play(false)
 if(ytReady&&ytId===videoID()){ytSeek();return}
 ytStop();ytOn=true;ytId=videoID();let gen=ytGen
 toggleFilm(true);ytButtons();assign('videoClock','')
 assign('ytDelta','');$('ytGapMsg').hidden=true;ytStatus('連線中');assign('ytTip','正在載入 YouTube 播放器…');$('ytRetry').hidden=true
 $('ytPanel').hidden=true

 try{
  await ytLibrary();if(gen!==ytGen)return
  $('ytPanel').hidden=false
  let slot=document.createElement('div');$('ytPanel').replaceChildren(slot)
  let sec=points.length?Math.max(0,toMovie()):0
  ytWatch=setTimeout(()=>{if(gen===ytGen)ytFailure('YouTube 回應逾時，請檢查網路或嵌入權限。')},20000)
  ytPlayer=new YT.Player(slot,{width:'100%',height:'100%',videoId:ytId,
   playerVars:{playsinline:1,controls:1,origin:location.origin,start:Math.floor(sec),rel:0},
   events:{
    onReady:e=>{
     if(gen!==ytGen)return
     clearTimeout(ytWatch);ytReady=true;ytLoose=!points.length;ytButtons()
     ytPlayer.getIframe().title='飛地團練 YouTube 影片'
     let rates=ytPlayer.getAvailablePlaybackRates?.()||[]
     if(!rates.length)rates=[.25,.5,1,1.5,2]
     for(let b of $('speed').options)b.disabled=!rates.includes(parseFloat(b.value))
     if($('speed').selectedOptions[0]?.disabled)$('speed').value='1×'
     ytRate();assign('ytFree',ytLoose?'恢復同步':'獨立找畫面')
     ytPoll=setInterval(ytRead,85)
     if(ytLoose)ytStatus('等待對時')
     else {ytSeek(true);if(playing)ytCommand(true)}
    },
    onStateChange:e=>{if(gen===ytGen&&ytReady)ytRead(e.data)},
    onPlaybackRateChange:e=>{if(gen!==ytGen||!ytReady)return
      let v=Array.from($('speed').options).find(o=>parseFloat(o.value)===e.data)
      if(!v&&e.data>0){v=new Option(e.data+'×');$('speed').add(v)}
      if(v){v.disabled=false;v.selected=true}
    },
    onAutoplayBlocked:()=>{if(gen===ytGen){ytIntent=null;ytHold=null;ytLocalPlay(false);ytStatus('請點影片播放')}},
    onError:e=>{if(gen===ytGen)ytFailure(({2:'影片網址不正確。',5:'瀏覽器無法播放影片。',100:'影片無法存取。',101:'影片擁有者禁止嵌入。',150:'影片擁有者禁止嵌入。',153:'請確認瀏覽器允許送出來源資訊。'})[e.data]||'無法載入影片，請檢查權限。'+' ('+e.data+')')}
   }})
 }catch(e){if(gen===ytGen)ytFailure('YouTube 載入失敗。請檢查網路或瀏覽器設定。')}
}
function ytRate(){
 if(!ytReady)return
 let rate=parseFloat($('speed').value)
 if(ytPlayer.getPlaybackRate()!==rate)ytPlayer.setPlaybackRate(rate)
}
$('speed').addEventListener('change',ytRate)
function ytLocalPlay(v){
 if(playing===v)return
 ytInternal=true
 try{play(v)}finally{ytInternal=false}
}
function ytPause(){
 if(!ytReady)return
 ytIntent={play:false,until:ytNow()+900};ytMoving=false;ytPlayer.pauseVideo()
}
function ytCommand(b){
 if(ytInternal||!ytLinked())return
 if(!b){ytPause();return}
 ytPinned=null
 let target=toMovie()
 if(!ytValid(target)){ytLocalPlay(false);ytStatus('超出影片範圍');return}
 if(ytGap||Math.abs(ytPlayer.getCurrentTime()-target)>.26||ytHold)ytSeek(true)
 ytRate();ytIntent={play:true,until:ytNow()+2600};ytPlayer.playVideo()
}
function ytSeek(immediate=false){
 if(ytInternal||!ytLinked())return
 $('ytGapMsg').hidden=true
 clearTimeout(ytDebounce)
 let sec=toMovie()
 ytMoving=ytGap=false;ytSample=NaN
 if(!ytValid(sec)){ytHold=null;ytPause();ytStatus('超出影片範圍');return}
 assign('videoClock',fmt(sec*1000,2));ytStatus('定位中')
 ytPinned=playing?null:sec
 const hold=ytHold={sec,pending:true,until:ytNow()+2400}
 function send(){
  if(!ytLinked()||ytHold!==hold)return
  hold.pending=false
  let state=ytPlayer.getPlayerState()
  if(!playing&&(state===-1||state===5)&&ytPlayer.cueVideoById){
    ytPlayer.cueVideoById({videoId:ytId,startSeconds:sec})
    ytStatus('已定位 · 按播放');ytHold=ytIntent=null;return
  }
  if(playing)ytIntent={play:true,until:ytNow()+2600}
  ytPlayer.seekTo(sec,true)
  if(!playing)ytPause()
  else if(state!==1)ytPlayer.playVideo()
 }
 if(immediate)send();else ytDebounce=setTimeout(send,65)
}
function ytRead(eventState){
 if(!ytReady||!ytOn)return
 let state=typeof eventState==='number'?eventState:ytPlayer.getPlayerState(),sec=ytPlayer.getCurrentTime(),now=ytNow()
 if(!Number.isFinite(sec))return
 if(!$('hub').hidden||$('setup').open||document.hidden||$('film').hidden||$('noteBox').open||$('catalogBox').open||$('help').open){
  if(state===1)ytPause();return
 }
 if(ytLoose||!points.length){assign('videoClock',fmt(sec*1000,2));ytStatus('獨立定位');return}
 if(state===-1||state===5){
  ytMoving=false
  if(ytIntent?.play&&now>ytIntent.until){ytIntent=null;ytLocalPlay(false);ytStatus('請點影片播放')}
  return
 }
 if(state===3){ytMoving=false;ytStatus('緩衝中');return}
 if(ytHold){
  // Polling before send() must not cancel a small seek or a rapid sequence.
  if(ytHold.pending||Math.abs(sec-ytHold.sec)>ytTolerance&&now<ytHold.until)return
  ytHold=null
 }
 if(ytIntent){
   if(ytIntent.play!==(state===1)&&now<ytIntent.until){
    if(!ytIntent.play&&state===1)ytPlayer.pauseVideo()
    return
   }
   ytIntent=null
 }
 if(state===0){ytLocalPlay(false);ytMoving=false;ytStatus('影片結束');return}
 if(state!==1&&state!==2)return
 let running=state===1
 if(ytPinned!==null){
  if(!running&&!playing&&Math.abs(sec-ytPinned)<=ytTolerance){
   ytSample=sec;ytMoving=false;ytStatus('同步暫停');return
  }
  ytPinned=null
 }
 if(!running&&sec===ytSample&&!playing)return
 assign('videoClock',fmt(sec*1000,2))
 let absolute=toRecording(sec)
 let o=runs.find(r=>absolute>=r.offset-45&&absolute<=r.offset+r.duration+45)
 if(!o){
  ytMoving=false;ytGap=true;ytLocalPlay(false);ytStatus('場次間隔 · 站位暫停')
  $('ytGapMsg').hidden=false;ytSample=sec;return
 }
 $('ytGapMsg').hidden=true
 let same=o.i===currentIndex,local=clamp(absolute-o.offset,0,o.duration)
 let jumped=!same||ytGap||Math.abs(local-t)>800
 if(same&&loop&&running&&local>=B&&local<B+1800){
  t=A;ytSeek(true);render();return
 }
 if(jumped&&loop&&(local<A-250||local>B+350))loop=false
 if(!same){
  if(!storage[o.i]){
   if(!loading.has(o.i)){ytLocalPlay(false);ytStatus('載入站位…');ensure(o.i).then(ok=>{if(!ok)ytStop()})}
   return
  }
  ytInternal=true
  let prev=units[focus].label
  try{setRun(o.i,local);focus=Math.max(0,o.jobs.indexOf(prev))}finally{ytInternal=false}
 }
 ytGap=false;ytMoving=running
 if(sec!==ytSample||!running||jumped){ytTick=now;ytBase=local;ytSample=sec}
 if(!running||jumped){t=local;render()}
 ytLocalPlay(running)
 ytStatus(running?'同步播放':'同步暫停')
}
function ytStep(now){
 if(ytMoving&&!ytGap&&!ytHold){
  t=ytBase+clamp(now-ytTick,0,220)*ytPlayer.getPlaybackRate()/videoRate()
  if(loop&&t>=B){t=A;ytSeek(true)}
  else if(t>=run.duration){t=run.duration;play(false)}
 }
 last=now;render();if(playing)raf=requestAnimationFrame(step)
}
function ytAdjust(shift){
 if(!points.length)return toast('請先用此畫面對時。')
 if(points.some(v=>v.y+shift<0))return
 play(false)
 points=points.map(v=>({...v,y:v.y+shift}))
 ytSeek(true);ytSave();drawPoints()
 assign('ytDelta','第一點 '+fmt(points[0].y,2))
}
function ytKey(){return 'feidi.yt.sync.'+session.scope+'.'+session.video?.t0+'.'+videoID()}
function ytSave(){
 if(!videoID()||!points.length)return
 try{localStorage.setItem(ytKey(),JSON.stringify(points))}catch{}
}
function ytRestore(){
 if(!videoID())return
 try{
  let q=JSON.parse(localStorage.getItem(ytKey()))
  if(Array.isArray(q)&&q.length&&q.length<=2&&q.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.y>=0))points=q
 }catch{}
}
sel('ytMinus',()=>ytAdjust(-100));sel('ytPlus',()=>ytAdjust(100))
sel('ytRetry',ytOpen)
sel('ytBack',()=>{play(false);ytSeek(true);$('ytGapMsg').hidden=true})
sel('ytFree',()=>{
 if(!ytReady)return
 play(false);ytPause()
 if(ytLoose&&!points.length)return toast('請先用此畫面對時。')
 ytLoose=!ytLoose;assign('ytFree',ytLoose?'恢復同步':'獨立找畫面')
 if(!ytLoose)ytSeek(true)
})
sel('ytAnchor',()=>{
 if(!ytReady)return
 let current=ytPlayer.getCurrentTime();ytPause();showSetup()
 $('timecode').value=fmt(current*1000,3)
})
sel('ytLink',()=>{if(ytOn){play(false);ytStop()}else ytOpen()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&ytReady)ytPause()})

function onRun(){
 cueWind=null;$('castNow').hidden=$('hitNow').hidden=true;curClip=compare=activeDeath=null;histRows=[];lastHist=null
 $('compareClip').hidden=true;$('history').hidden=true;$('eventPane').hidden=false
 assign('cueName',tag(currentIndex)+'　'+wall(runs[currentIndex].epoch)+' 開戰')
 sourceState()
}

function ffDeath(o,d){
 return d&&logRows(o,d.label,d.t).find(q=>q.kind==='death'&&Math.abs(q.t-d.t)<1500)
}
function ffName(o,d){
 let q=ffDeath(o,d)
 return q?(q.label==='未標示'?'致死技未標示':q.label.startsWith('unknown_')?'未命名技能 '+q.label.slice(-4):q.label):''
}
function wipeName(q){return q.f.wipe?'Wipe '+q.f.wipe:'Logs #'+q.f.id}
function ffOpen(){
 play(false);let q=links.get(currentIndex),code=linkCode(q?.f.code||$('report').value)
 if(code)window.open('https://www.fflogs.com/reports/'+code+(q?'#fight='+q.f.id+'&type=deaths':' ' ).trim(),'_blank','noopener,noreferrer')
}


const html=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const localDate=n=>new Date(n+28800000).toISOString().slice(0,19).replace('T',' '),wall=n=>localDate(n).slice(11),tag=i=>'#'+pad(runs[i]?.no??i+1),fm=n=>fmt(n,2),numStr=n=>n.toLocaleString('en-US')
function sel(id,f){$(id).onclick=f}const assign=(id,v)=>['cueName','noteTitle'].includes(id)?jobText($(id),v):$(id).textContent=v
const getRun=i=>storage[i]||runs[i].preview
let cueWind=null,person,mode='wind',selected=null,book=[],bookKey,chosen=null,compare=null,curClip=null,activeDeath=null,lastHist=null,allCases=[],histRows=[]
const tabs={wind:'旋風事件',direct:'直接觸發',other:'受到波及',loss:'倒地紀錄',notes:'我的筆記'}
function startHub(){
 resetSync()
 bookKey='feidi.ucob.notes.'+session.scope
 try{book=JSON.parse(localStorage.getItem(bookKey)||'[]').filter(b=>runs[b.i]&&Number.isFinite(b.t)&&typeof b.job==='string')}catch{book=[]}
 person=runs.flatMap(o=>o.jobs).find(j=>j===localStorage.getItem('position.job.'+session.user))||'全隊';mode='wind';selected=null;$('onlyFirst').checked=false
 assign('dateLine','絕巴哈姆特討滅戰　 /　'+localDate(runs[0].epoch).slice(0,16)+' – '+wall(runs.at(-1).epoch+runs.at(-1).duration).slice(0,5)+'　·　台灣時間')
 allCases=[]
 for(let o of runs){
  for(let w of o.wind.filter(v=>v.hit!=null)){
   let d=o.loss.find(d=>d.who===w.who&&d.t>=w.hit&&d.t-w.hit<=1000)
   allCases.push({o,w,t:w.hit,d,first:o.tw===w.hit,job:o.jobs[w.who]||'未知',key:'w'+o.i+'-'+w.hit+'-'+w.who})
  }
  o.loss.forEach((d,k)=>allCases.push({o,d,t:d.t,first:k===0,job:d.label,key:'d'+o.i+'-'+k}))
 }
 openHub()
}
function openHub(){
 play(false);vid.pause();if(ytOn)ytStop();$('workspace').hidden=true;$('hub').hidden=false;$('pull').hidden=true
 $('mine').setAttribute('aria-pressed',true);$('watch').setAttribute('aria-pressed',false)
 dashboard();window.scrollTo(0,0)
}
function viewer(){
 $('workspace').hidden=false;$('hub').hidden=true;$('pull').hidden=false
 $('mine').setAttribute('aria-pressed',false);$('watch').setAttribute('aria-pressed',true)
 render();window.scrollTo(0,0)
}
sel('mine',openHub);sel('backHub',openHub);sel('watch',async()=>{
 if(!$('hub').hidden&&!$('archive').hidden&&selected)return jumpCase(selected)
 if(!run){if(!await ensure(0))return;setRun(0)}
 viewer()
})
function setPerson(v){person=v;archiveOpen=false;localStorage.setItem('position.job.'+session.user,v);selected=null;$('onlyFirst').checked=false;dashboard(true)}
$('onlyFirst').onchange=()=>{selected=null;dashboard(true)}
const splashes=e=>e.w.splash.map(i=>e.o.jobs[i]),collateral=e=>e.w&&person!=='全隊'&&splashes(e).includes(person)
function heading(e){
 if(e.title&&!e.d&&!e.w)return e.job+' · '+e.title
 if(e.b)return e.job+' · '+(e.b.text.slice(0,28)||'已收藏')
 if(e.w)return collateral(e)?person+' 被波及 · '+(e.o.jobs[e.w.who]||'未知')+' 觸發':e.job+' · '+(e.w.owner<0?'旋風歸屬待查':e.w.owner===e.w.who?'疑似踩到自己的旋風':'疑似踩到 '+e.o.jobs[e.w.owner]+' 的旋風')
 return e.job+' 倒地 · '+(ffName(e.o,e.d)||(skill[e.d.aid]?'曾命中'+skill[e.d.aid]:'檢視前 10 秒'))
}
let roleFor,archiveOpen=false
const showPersonal=createPersonal($('personal'),{
 btn,tag,fm,jumpCase,openAudit,alternative,
 sync:e=>videoID()&&points.length&&!movieURL&&videoAt(e.o.offset+Math.max(0,e.w?e.w.ct-3000:e.t-(e.d?10000:5000)))>=0,
 playVideo:async e=>{if(await jumpCase(e))ytOpen()}
})
function personalHome(){
 $('chooseJob').hidden=person!=='全隊'
 $('archive').hidden=person!=='全隊'&&!archiveOpen
 $('prMore').setAttribute('aria-expanded',archiveOpen)
 $('prMore').textContent=(archiveOpen?'收起':'展開')+'旋風詳情與筆記'
 showPersonal(runs,person,{ana:session.ana,links,jobUnique,ffName,skill,limitFor,role:roleFor,p1Score,scoreNael,auGuard,auHas,sName,auditNames})
}
sel('prMore',()=>{archiveOpen=!archiveOpen;dashboard();if(archiveOpen)$('archive').scrollIntoView({block:'start'})})
$('twinLab').addEventListener('close',()=>{if(!$('hub').hidden)personalHome()})
function dashboard(top=false){
 let team=person==='全隊',first=$('onlyFirst').checked
 $('meTitle').innerHTML=team?'全隊復盤':glyph(person)+'我的復盤'
 $('roles').replaceChildren(...['全隊',...new Set(runs.flatMap(o=>o.jobs))].map(j=>{let b=btn(j,()=>setPerson(j));if(j!=='全隊')b.innerHTML=glyph(j,true);b.setAttribute('aria-pressed',person===j);return b}))
 sourceState()
 personalHome()
 if($('archive').hidden){selected=null;return}
 let src=allCases.filter(e=>!first||e.first),direct=src.filter(e=>e.w&&(team||e.job===person)),other=src.filter(e=>e.w&&(team?e.w.splash.length:collateral(e)))
 let groups={wind:src.filter(e=>e.w&&(team||e.job===person||collateral(e))),direct,other,loss:src.filter(e=>!e.w&&(team||e.job===person)),notes:book.map((b,k)=>({b,t:b.t,job:b.job,o:runs[b.i],key:'b'+k})).filter(e=>team||e.job===person)}
 $('metrics').replaceChildren(...Object.keys(tabs).map(k=>{
  let b=btn('',()=>{mode=k;selected=null;if(k==='notes')$('onlyFirst').checked=false;dashboard(true)})
  b.innerHTML=(team&&k==='direct'?'疑似自踩':team&&k==='other'?'有波及':tabs[k])+'<b>'+(team&&k==='direct'?direct.filter(e=>e.w.owner>=0&&e.w.who===e.w.owner).length:groups[k].length)+'</b>'
  b.setAttribute('aria-pressed',k===mode);return b
 }))
 $('onlyFirst').parentElement.hidden=mode==='notes'
 let rows=groups[mode];if(team&&mode==='direct')rows=rows.filter(e=>e.w.owner>=0&&e.w.owner===e.w.who)
 assign('scope',team&&mode==='direct'?'疑似自踩':team&&mode==='other'?'有波及的旋風':tabs[mode]);assign('ncase',rows.length+' 筆')
 selected=rows.find(e=>e.key===selected?.key)||rows[0]
 let list=$('cases');list.replaceChildren()
 for(let e of rows){
  let b=btn('',()=>{selected=e;for(let item of list.children)item.classList.toggle('sel',item===b);showCase(e);if(innerWidth<=820)$('casefile').scrollIntoView({block:'nearest'})},e===selected?'sel':'')
  let sub=e.w?'第 '+e.w.w+' 波　'+(e.first?'首死相關':'非首死')+(e.w.splash.length?'　波及 '+e.w.splash.length+' 人':''):e.b?labelStage[e.o.stage]:(e.first?'首死':'後續倒地')+'　'+(e.d.t>=e.o.p2&&e.o.p2?'P2':'P1')+'　'+(ffDeath(e.o,e.d)?'FFLogs × 站位紀錄':e.d.aid?'倒地前命中':'無近期技能目標紀錄')
  b.innerHTML='<i>'+tag(e.o.i)+'</i><span><b>'+withJobs(heading(e))+'</b><small>'+sub+'</small></span><time>'+fm(e.t)+'</time>';list.append(b)
 }
 if(top)list.scrollTop=0
 if(!rows.length)list.innerHTML='<p style="padding:24px">沒有符合的紀錄</p>'
 showCase(selected)
}
function alternative(e){
 if(!e?.w||e.w.owner<0||e.w.owner!==e.w.who||collateral(e))return
 for(let o of runs){
  if(o===e.o)continue
  let w=o.wind.find(v=>v.w===e.w.w&&!v.hit&&o.jobs[v.owner]===e.job&&v.until-v.ct>3000&&v.gaps[2]>2&& !o.wind.some(q=>q.w===v.w&&q.hit))
  if(w)return {o,w,t:w.ct,job:e.job,ref:true}
 }
}
function chart(e,ref){
 let lines=[e,ref].filter(Boolean),max=Math.max(3,Math.ceil(Math.max(...lines.flatMap(q=>q.w.gaps)))),X=[46,190,298,406],Y=v=>113-v/max*78
 return '<figure><figcaption>距離推定落點（m）　<span class="salmon">'+tag(e.o.i)+' 觸發</span>　'+(ref?'<span class="aqua">'+tag(ref.o.i)+' 同波未觸發</span>':'')+'</figcaption><svg viewBox="0 0 452 146" role="img" aria-label="旋風讀條結束後與落點距離">'+[0,.5,1].map(f=>'<path d="M30 '+Y(f*max)+' H437" stroke="#2c3e4e"/>').join('')+X.map((x,i)=>'<text text-anchor="middle" fill="#aabccc" x="'+x+'" y="140" font-size="12">'+['讀條結束','+0.3 秒','+0.5 秒','+0.7 秒'][i]+'</text>').join('')+lines.map(({w},j)=>{
  let c=j?'#78dfd9':'#ff998b'
  return '<polyline points="'+w.gaps.map((v,i)=>X[i]+','+Y(v)).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="2.2"/>'+w.gaps.map((v,i)=>'<circle cx="'+X[i]+'" cy="'+Y(v)+'" r="3.8" fill="'+c+'"/><text text-anchor="middle" fill="'+c+'" x="'+X[i]+'" y="'+(Y(v)+(j?-14:ref&&Math.abs(Y(v)-Y(ref.w.gaps[i]))<17?12:-10))+'" font-size="12">'+v.toFixed(2)+'</text>').join('')
 }).join('')+'</svg></figure>'
}
const strip=arr=>'<div class="strip">'+arr.map(([a,b])=>'<div><small>'+a+'</small><b>'+html(b)+'</b></div>').join('')+'</div>'
function advice(e){
 let w=e.w
 if(collateral(e))return '你在擊退名單內，直接觸發者為 '+e.job+'。'+(w.hi>4&&w.hit-w.ct>2000?'對方曾離開落點 '+w.hi.toFixed(2)+' m。回看觸發前兩人的動線，檢查何時再次靠近。':'回看兩人路線何時靠近，再決定是否調整分散方向。')
 if(w.owner<0||w.owner!==w.who)return '回看落點與兩人的交叉路線。僅靠座標無法確定誰應該讓位。'
 if(w.hi>4&&w.hit-w.ct>2000)return '觸發前曾離開落點 '+w.hi.toFixed(2)+' m。優先檢查回頭或折返路線，避開原本的落點。'
 if(w.gaps[2]<.5&&w.gaps[0]>1)return '讀條結束後仍往落點靠近。回看移動方向，確認是否提早折返。'
 if(w.hit-w.ct>1800)return '觸發前最遠只離開 '+w.hi+' m。檢查是否移動後又在落點附近停下。'
 return '讀條結束後 0.5 秒，距落點 '+w.gaps[2].toFixed(2)+' m。回看起步時機，試著在讀條收尾前就開始連續移動。'
}
function showCase(e){
 let el=$('casefile');if(!e){el.innerHTML='<h2>目前沒有符合的片段</h2><p>切換上方分類、取消首死篩選，或從場次總覽查看整場。</p>';el.append(btn('場次總覽',()=>$('catalog').click()));return}
 let {o,w,t:at,d}=e,ref=alternative(e),j=collateral(e)?person:e.job
 let s='<small class="gold">'+tag(o.i)+'　'+wall(o.epoch+at)+'　 /　開戰後 '+fm(at)+(w?'　 /　第 '+w.w+' 波':'')+'</small><h2>'+html(heading(e))+'</h2>'
 if(w){
  s+='<p>'+advice(e)+'</p>'+strip([['讀條結束',fm(w.ct)],['觸發延遲','+'+((at-w.ct)/1000).toFixed(3)+' s'],['擊退對象',splashes(e).join(' ')||'無']])
  let deaths=o.loss.filter(v=>v.t>=w.hit&&v.t-w.hit<1300&&(w.who===v.who||w.splash.includes(v.who))&&ffDeath(o,v)?.label==='旋風')
  if(links.has(o.i)){
   s+='<div class="minor">FFLogs　'+wipeName(links.get(o.i))+'　·　'+(deaths.length?'旋風致死 '+deaths.map(v=>v.label).join(' '):'此段未標示旋風致死')+'</div>'
  }
  if(!collateral(e))s+=chart(e,ref)
  else s+='<p class="aqua">'+j+' '+(deaths.some(q=>q.label===j)?'的 FFLogs 致死技能為旋風，站位紀錄顯示你是被波及。':o.loss.find(q=>q.label===j&&q.t>=at&&q.t-at<=3000)?'在 3 秒內倒地，請核對後續命中。':'在觸發後 3 秒內沒有倒地紀錄。')+'</p>'
  s+='<details><summary>判讀依據　最近 '+w.near[0][0].toFixed(2)+' m，次近 '+w.near[1][0].toFixed(2)+' m</summary><p>9899 特殊效果 54 對應 '+e.job+'，傷害與擊退效果 3、31 對應波及名單。以 9898 結束前 0.2 至後 0.5 秒的移動紀錄比對落點，最近為 '+o.jobs[w.near[0][1]]+'，次近為 '+o.jobs[w.near[1][1]]+'。最近距離小於 0.6 m 且次近大於 1.5 m 才推估歸屬。這是分析門檻，非遊戲判定半徑。錄製端有延遲，距離取當時最後一筆座標。'+(ref?'對照採同職業、同波次全隊未觸發且 0.5 秒後已離開 2 m 以上的第一筆樣本。':'')+'</p></details>'
 }else if(d){
  let r=getRun(o.i),a=r.units[d.who],before=a.hp.findLast(p=>p[0]<d.t&&p[1]>0),ff=logRows(o,d.label,d.t).find(q=>q.kind==='death'&&Math.abs(q.t-d.t)<1500)
  s+=strip([['倒地順序',e.first?'首死':'第 '+(o.loss.indexOf(d)+1)+' 筆'],['最後非零 HP',before?numStr(before[1]):'未知'],['前 2 秒最後命中',skill[d.aid]||d.aid||'未記錄']])
  s+='<p>'+html(ff?'FFLogs 倒地紀錄　'+ff.label:'最近命中只用來找片段。請同時核對血量變化、治療與重置時間。')+'</p>'+hpPlot(a,d.t)
  let wcase=allCases.find(q=>q.o===o&&q.w&&(q.d===d||q.w.splash.includes(d.who)&&d.t-q.w.hit>=0&&d.t-q.w.hit<1300))
  if(wcase&&wcase.d!==d){s+='<p class="aqua">'+d.label+' 在 '+wcase.job+' 觸發的旋風擊退名單內。</p>';wcase=null}
  if(wcase)s+='<p>'+advice(wcase)+'</p>'
 }else s+='<p class="noteText">'+html(e.b.text||'已收藏此時間點')+'</p>'
 el.innerHTML=s;enhanceText(el);if(d&&!w)auditLink(el,o,d)
 let row=document.createElement('div');row.className='row'
 row.append(btn(w?'回看 '+tag(o.i)+' 旋風':d?'回看倒地前 10 秒':'開啟片段',()=>jumpCase(e),'primary'))
 if(ref)row.append(btn('對照 '+tag(ref.o.i)+' 未觸發',()=>jumpCase(e,true)))
 row.append(btn(e.b?'編輯筆記':'收藏與筆記',()=>editNote(o.i,at,j)));if(videoID()&&points.length){
  let ms=videoAt(o.offset+Math.max(0,(w?w.ct-3000:at-10000)))
  if(ms>=0&&!movieURL)row.append(btn('同步看 '+fmt(ms),async()=>{if(await jumpCase(e))ytOpen()},'ytLaunch'))
 }
 el.append(row)
 if(links.has(o.i)&&w&&w.splash.length)el.insertAdjacentHTML('beforeend','<p class="minor" style="margin:12px 0 0">FFLogs 將同一招造成的死亡列在一起。依站位紀錄中的技能效果區分直接觸發與受到波及。</p>')
}
async function jumpCase(e,other=false){
 let ref=alternative(e),q=other&&ref?ref:e,{o,w,d}=q,job=collateral(e)?person:e.job
 if(!await ensure(o.i))return; viewer();setRun(o.i,w?w.ct-3000:q.t-(d?10000:q.title?5000:4000))
 focus=Math.max(0,o.jobs.indexOf(job));curClip=e;compare=other
 let end=w?(w.hit||w.ct+1400)+1800:q.t+1500;A=t;B=Math.min(run.duration,end)
 assign('cueName',tag(o.i)+'　'+(other?job+' 同波未觸發':heading(e)))
 $('compareClip').hidden=!ref;assign('compareClip',other?'返回 '+tag(e.o.i)+' 觸發':'對照 '+tag(ref?.o.i??0)+' 未觸發')
 cueWind=w||null
 $('castNow').hidden=!w;$('hitNow').hidden=!w?.hit
 if(w){$('castNow').onclick=()=>go(w.ct);$('hitNow').onclick=()=>go(w.hit);$('castNow').title=fmt(w.ct,3);$('hitNow').title=w.hit?fmt(w.hit,3):''}
 let relevant=w&&collateral(e)?o.loss.find(v=>v.label===job&&v.t>=w.hit&&v.t-w.hit<3000):d
 if(relevant&&relevant.label===job)historyView(relevant)
 else if(w){$('category').value='旋風';makeList()}
 render();return true
}
sel('compareClip',()=>jumpCase(curClip,!compare))
sel('clip',()=>{if(A==null||B==null){A=Math.max(0,t-10000);B=Math.min(run.duration,t+2000)}go(A);loop=true;play(true)})
let pending
function editNote(i,at,job){
 play(false);pending={i,t:Math.round(at),job}
 let b=book.find(q=>q.i===i&&q.t===pending.t&&q.job===job)
 $('memo').value=b?.text||'';$('delNote').hidden=!b;assign('noteTitle',tag(i)+'　'+job+'　'+fm(at));$('noteBox').showModal()
}
function saveNote(add){
 book=book.filter(q=>!(q.i===pending.i&&q.job===pending.job&&q.t===pending.t))
 if(add)book.unshift({...pending,text:$('memo').value.trim()})
 try{localStorage.setItem(bookKey,JSON.stringify(book));toast(add?'已收藏至「我的筆記」':'已刪除筆記')}catch{toast('此瀏覽器無法保存，關閉前請匯出筆記。')}
 $('noteBox').close();dashboard()
}
sel('bookmark',()=>editNote(currentIndex,t,units[focus].label));sel('keep',()=>saveNote(true));sel('delNote',()=>saveNote(false))
sel('notesOut',()=>{
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({start:runs[0].epoch,notes:book.map(b=>({...b,pull:b.i+1,time:fm(b.t)}))},null,2)],{type:'application/json'}));a.download='Feidi-notes.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
})

import {partyDB,abilityDB,pics} from "./review-status.js?v=1";
const partyKey='feidi.party.settings.1'
let squad={level:1,pCast:true,pPos:false,pFacing:false},teamViews=[],squadCap=5
try{
 const p=JSON.parse(localStorage.getItem(partyKey))
 if(p&&[0,1,2,3].includes(p.level))squad.level=p.level
 for(const k of ['pCast','pPos','pFacing'])if(typeof p?.[k]==='boolean')squad[k]=p[k]
}catch{}
function squadUpdate(save=true){
 for(const b of $('squadFilter').children)b.setAttribute('aria-pressed',Number(b.dataset.level)===squad.level)
 for(const k of ['pCast','pPos','pFacing'])$(k).checked=squad[k]
 $('roster').classList.toggle('noCast',!squad.pCast)
 $('roster').classList.toggle('hasCoords',squad.pPos||squad.pFacing)
 if(save){try{localStorage.setItem(partyKey,JSON.stringify(squad))}catch{} render()}
}
for(const b of $('squadFilter').children)b.onclick=()=>{squad.level=Number(b.dataset.level);squadUpdate()}
for(const k of ['pCast','pPos','pFacing'])$(k).onchange=()=>{squad[k]=$(k).checked;squadUpdate()}
$('squadPrefs').onclick=()=>{
 const opt=$('squadOptions')
 opt.hidden=!opt.hidden
 $('squadPrefs').setAttribute('aria-expanded',!opt.hidden)
}
squadUpdate(false)
function fxImg(id){
 return pics[id]?'<img draggable="false" alt="" src="data:image/webp;base64,'+pics[id]+'">':'<i>?</i>'
}
function pText(el,text){if(el.textContent!==text)el.textContent=text}
function fxRow(e){
 let [start,end,id,due,extra,src]=e
 const [name,art,max,priority]=partyDB[id]||['狀態 '+id,0,0,3]
 const stack=max&&extra>=1&&extra<=max?extra:0
 return {id,name,src,start,end,due,stack,priority,art:art+Math.max(0,stack-1)}
}
function readRow(e){
 const [start,end,id,full,who,hit]=e
 const [name,art]=abilityDB[id]||['技能 '+id,0]
 return {start,end:end??start+full,id,full,who,hit,name,art}
}
function setupSquad(){
 $('team').replaceChildren($('capProbe'))
 teamViews=units.slice(0,num).map((a,i)=>{
  const row=document.createElement('div')
  row.className='squadRow'
  let main=btn('',()=>{focus=i;render()},'person')
  main.innerHTML='<span class="lifeRow">'+glyph(a.label)+'<span class="lifeBar"><i></i></span><b></b></span><span class="pCastBar"><span class="castFill"></span><span class="castImage"></span><span class="castText"></span><span class="castTime"></span></span>'
  const buffs=btn('',()=>explainSquad(i),'buffLine')
  const coord=document.createElement('span')
  coord.className='extraInfo'
  row.append(main,buffs,coord);$('team').append(row)
  const get=s=>main.querySelector(s)
  return {row,main,buffs,coord,bar:get('.lifeBar i'),hp:get('.lifeRow b'),cast:get('.pCastBar'),art:get('.castImage'),skill:get('.castText'),rem:get('.castTime'),fill:get('.castFill'),fx:run.partyFX[i].map(fxRow),casts:run.partyCast[i].map(readRow),live:[],reading:null}
 })
}
function countText(o){
 if(!o.due)return ''
 let left=Math.max(0,Math.ceil((o.due-t)/1000))
 return left>=100?Math.ceil(left/60)+'m':String(left)
}
function effectHint(o){
 const source=o.src>=0&&o.src<num?' · 來自'+jobTitle(units[o.src]):''
 return o.name+(o.stack?' '+o.stack+' 層':'')+(o.due?' · 剩 '+Math.max(0,(o.due-t)/1000).toFixed(1)+' 秒':'')+source
}
function drawPartyRow(v,a,i){
 let dead=!!isDead(units[i]),label=jobTitle(units[i]),hp=dead?'倒地':Math.ceil(a.pct)+'%'
 v.row.classList.toggle('dead',dead);v.row.classList.toggle('picked',focus===i)
 v.main.setAttribute('aria-pressed',i===focus)
 v.main.title=label+' · HP '+a.hp+' / '+a.max+' · 點選追蹤'
 pText(v.hp,hp)
 v.bar.style.width=(dead?0:a.pct)+'%'
 v.row.dataset.health=dead?'down':a.pct<30?'low':a.pct<60?'mid':'ok'
 pText(v.coord,[squad.pPos?'X '+a.x.toFixed(1)+'　Z '+a.z.toFixed(1):'',squad.pFacing?'面向 '+a.dir:''].filter(Boolean).join('　'))
 const read=dead?null:v.casts.findLast(c=>c.start<=t&&t<c.end)
 v.reading=read
 const running=squad.pCast&&read
 v.cast.classList.toggle('reading',!!running)
 if(v.previous!==running){
  v.previous=running
  v.art.innerHTML=running?fxImg(read.art):''
  pText(v.skill,running?read.name:'')
  if(!running)pText(v.rem,'')
 }
 if(running){
  const fraction=clamp((t-read.start)/read.full,0,1)
  v.fill.style.transform='scaleX('+fraction.toFixed(4)+')'
  pText(v.rem,Math.max(0,(read.start+read.full-t)/1000).toFixed(1)+'s')
  v.main.title+='\n'+read.name+(read.who>=0&&read.who<num?' → '+jobTitle(units[read.who]):'')
 }
 v.live=v.fx.filter(o=>o.start<=t&&(o.end==null||o.end>t)&&(!o.due||o.due>t))
 for(const o of stats[i])if([5,20,117,118].includes(o.id))v.live.push({name:o.s,id:'m'+o.id,mark:true,priority:-1,src:-1})
 v.live.sort((a,b)=>a.priority-b.priority||(a.due||Infinity)-(b.due||Infinity)||a.id-b.id)
 let subset=v.live.filter(o=>squad.level===3?raidIDs.includes(o.id):o.priority<=([0,2,3][squad.level]))
 const hiddenN=subset.length>squadCap?subset.length-squadCap+1:0
 if(hiddenN)subset=subset.slice(0,squadCap-1)
 const key=subset.map(o=>[o.id,o.stack,o.src,o.start,countText(o)].join(':')).join(',')+'|'+hiddenN
 if(key!==v.key){
  v.key=key
  v.buffs.innerHTML=subset.map(o=>{
   const secs=countText(o)
   return '<span class="pEffect level'+o.priority+(o.mark?' markFx':'')+'" data-fx="'+o.id+'" title="'+html(effectHint(o))+'">'+(o.mark?'<strong>'+html(o.name)+'</strong>':fxImg(o.art))+'<small>'+secs+'</small></span>'
  }).join('')+(hiddenN?'<span class="pMore">+'+hiddenN+'</span>':'')
 }
 v.buffs.setAttribute('aria-label',label+' · 查看全部 '+v.live.length+' 個狀態')
 v.buffs.title='查看全部狀態與來源'
}
function explainSquad(i){
 play(false)
 const v=teamViews[i],r=v.reading
 $('fxPerson').innerHTML=glyph(units[i].label,true)
 pText($('fxTime'),fmt(t,2))
 const cast=r&&squad.pCast?'<div class="inspectCast">'+fxImg(r.art)+'<span>'+r.name+(r.who>=0&&r.who<num?' → '+glyph(units[r.who].label):'')+'</span><b>'+((t-r.start)/1000).toFixed(2)+' / '+(r.full/1000).toFixed(2)+' s</b></div>':''
 let rows=v.live.map(o=>{
  const from=o.src>=0&&o.src<num?glyph(units[o.src].label):'—'
  return '<div class="inspectLine">'+(o.mark?'<i>標</i>':fxImg(o.art))+'<span>'+html(o.name)+(o.stack?' ×'+o.stack:'')+'</span><span>'+from+'</span><b>'+(o.due?((o.due-t)/1000).toFixed(1)+' 秒':'—')+'</b></div>'
 }).join('')
 $('fxDetail').innerHTML=cast+'<div class="inspectLine inspectTop"><span></span><span>全部狀態</span><span>來源</span><span>剩餘</span></div>'+(rows||'<p>目前沒有狀態。</p>')+'<small>僅標示可辨識的隊員來源。倒數依紀錄中的預計到期時間計算，效果可能提早解除或刷新。</small>'
 $('fxDialog').showModal()
}
new ResizeObserver(entries=>{
 const width=entries[0].contentRect.width
 if(!width)return
 const n=Math.max(2,Math.floor((width-4)/24))
 if(n!==squadCap){squadCap=n;render()}
}).observe($('capProbe'))
function sideShow(b){
 $('squadSide').classList.toggle('showTeam',b)
 $('viewParty').setAttribute('aria-pressed',b)
 $('viewRecords').setAttribute('aria-pressed',!b)
 if(!b&&follow)requestAnimationFrame(scrollActive)
}
$('viewParty').onclick=()=>sideShow(true)
$('viewRecords').onclick=()=>sideShow(false)
$('chapterList').onclick=()=>{
 play(false)
 $('chapBody').replaceChildren(...Array.from($('chap').children,b=>btn(b.textContent,()=>{$('chapDialog').close();b.click()})))
 $('chapDialog').showModal()
}

Object.assign(partyDB,{1193:['雪仇',213901,0,1],1221:['連環計',212809,0,3]});Object.assign(pics,{"212809": "UklGRqIIAABXRUJQVlA4WAoAAAAQAAAALwAAPwAAQUxQSN0AAAABfyAQSFLYH3iFiEgd4Gb7p0j5TQfzm7srAJfM3V0it5ASaMBzpwVCh5Qr4UpAQ55nUmx2kdndPy5RRP8nAN9qJvZRFIBm17i/Z2zcX00FcNOFfhuE/rN6Qg+7UDCXVrwORVvIO5lVVjiZnOmwMjY1LJX+As7+3VihVIdYnpPJGt7KzJOHMuVK591L7BoFzrpkZxkCOm/lMUm2zygAOm8uiHdWQoXXOm/bxTmbNgp+5m0GUbbeENHM2wl8dsYQcZl34hsyRHzmnbyaMURS5m3fnE4bIjlZWUBCkiQREwBWUDggngcAAPAkAJ0BKjAAQAA+IQyEQaGGqsFABgCBLIAQAYoKgFnC+Y2oUlMIDbS+YDzd/RL/oPUA/u3UFftv7AHSa/3b/nekpjgHjL/R/Bf8J+K/nf43/t7yaHi/qz9T/Jz+k/t77GfgD6T/UC/Cv4j/X/yS/p37acYUAD8Y/lP9s/MD+0+RX6AfSn/QfkB8KP5R/bvzA/qvxd/gPC8+O/3D2AP4z/Iv9H/df3F/rX0bfqP+i/sH7l/5j2TflP9X/zv+F/cf++fYF/Hv5d/cv7l/i/9z/df/p/xfs89cX69exx+on3/tsIDEatMORZJb0SvuC+rvO70Uf4bqPw77uby9QLZ25XiUfOpCrCl6EpiDXPtGNQIj3mdIf6qP7U7yXfQhF4rXzMqmRnCq/m+Ii6blenuBAAAA/v/zLxf/+f4uX//DigQDYHCIRhOz77rV7ylmHdm+x7wn+J4iK5wAy+RQvHhLbjSfHHrRoaU+ANfw7snxOCnLNOCLcLrP+8NJ3x2pk8MP4VBxf+QpD6NODSlz6/UO4z6OO639Hk3tc5yI6eRhgbXKhJ/kp7exlb4pQ/8yZiN5C7oReQkUWXYdLiW+Tza1Wy8GP+PGYn+qwA16ZMUsJAVMgsc//0sJ2LBtgVCUuQ9QtpmGE3r5Bowf0E8WDwGboA0kInYBrAAlpsgmSu4edO4MEZBLSbtCQ77kW2ZRdPSW8DzFI9R3bwYpumf89orTaJIgtIlJyQ1duLhJxFCdxJIfi7tB3BdiJ8gGWiR9kcvgvCO3cQprvYgXqStFCckhn5AeIIg5zb5nmZubriKPmHZFVNsnozUZlpLl2Z832rdf99fvnsYdOjg//9NIMHgHMvUqfNdBuy/Cv/d3EnUkJJstP/+KTsirK95tyXHHmDAKXGXT4FBKeNWn+iXyEVX83uPP/LBWMbgvsoiEjj2HNsK4tis2tMTA73wp3dXYJPitbMrAFywqloMF3/gQkbOJ2xmlcw9MpnPbXTIVScEkMD/AcVQG92NTqd6mozGb7H+6WqMNoATfgRzPgm65R/MULQ0raI0W8l/7yWnkZSsr91JS7jocgP1pSjr5pZ+ID2BEDQ5ppqYLv/pbRSsI+GH/+YCFmI7LjlO4eEETcsRoDPkQ7OVsamloUw6lLTkMdkSe2kWSnJtyssJAbdSoS77YdHblhrxAhNiLbAqHn6Szb/FXeEGrcEiHkhzvav8M1Ccd1rMSP8NDG5aI7IYACu+Cz/4CCWY3bro3EpSpbsu4+5+r5c54m2tw8XO5AaU1gm6JBbGlbK/4f3osOJhXCtJzNruhqU7xppYYSYMtEBcAcHtjnrq2coXpfOlFXvQKr1zpP3hxiDFQAs4fXCqslAS0AOpuZ/E7OeOK7XJcfTZqBGvChhrPeOS6Jk/0MpztceXM6vBSFm1sz4T4ee/7Wa0HJiNwvY+uxeNulfjx29HnQdrTPacPNnFok9x+LmZ8/hXsMC4xbpt+kP1PxnMKDf5BzfnfKnQLn4h83qssnibe5hMGGyAh0/tXD8KMyXewfStxYVCk3BoGXYA6hJ2QyAID+AI3+ntKMdP6E+zPOLnP/sX+eLNUEzKHJ3UdAsT2pQACbipUlmd+ob/PVl0G6De1BCT2dLLDinpNrd8yTT/imSx8FSKEZVqAp/9SHqdHGJ3C3KBoVAAv9vDUQOom4fiVp9Rm95IWy1ArIEsXY8pe9f/Rqq0d02xYdAfUbI8GiOc8YKUC5d0pweiK9PGQhqnwBi4zBK2Uqi/Q/WInT95yB36aWOBtcM14h7IfVcH6et3CPPePyITsYuVg10guqdW89fiAGFyHIitCuf4/uOHkU/rDFWfDJq2FdpIKlQ0acMCHW2MKT4zSP/8WJJO1s9S55stQW+tIaFEvsogplqUGRxafDG25bJ8xEqSSB+e/JjAifo+O/OAPyXMn1nvskMA/YZ9LdM92yJUheZJ60ktzpyS19GxX2KfqaFeRtrNUw1irxe5XyCubiO9Roph+3nGoqA0OfANtJ/8UsLJZUs3s57ALuKI49xqp/Eq6SVuayAmGJOeMw3MI/3IuZzsM8uEe+sgKHY9dg2eRpzFNOtlSMQpyjBYsjt2IrNJk3VnEezyn9VdrluT7akeoXmRK7AFs2oK/N1X2pzAkehnd/vQrob2SQt5zw0oJ4pj47gY786YOgKoftqX/Itu1gXtTjlfCao9dwsUZDLUXL6aX4xJawhyQu1iR3supJXNdf6UqtzdF/QCiDCWUacyp6IniWfhVW9Ba1q3dVEh+qDRSFmhlzB1UoVwQj1Z6Lhs1vD64w5VMfnJ6LekBR2pnqfurOYiS0CSTQJnRPB0jrLgh99nNMOtpq4/79nC+l50ikT/dptg3rjYBS01uTZcyjqhkxmqZT7NuKxiLwz+7PBimgjFtnwGI0h8hgDc9LY7EGbUn0Qf4pYQY8Hjr4cMvmKSlsdcnjxi7t6UOL13OsFH6csczjehUnujscK9ucH3LgfLhWlCLgTJ6hANWoI+RfIQeQIqO7fNkBDHnD0Ro85PLVy6CB/n0RfJe5IQSxCODd8oGsZT39VNIssKDTiZQQAGJjSMKb6U+LuiOW+vdA0EuAAAAAA==", "213901": "UklGRgoHAABXRUJQVlA4WAoAAAAQAAAALwAAPwAAQUxQSN0AAAABfyAQSFLYH3iFiEgd4Gb7p0j5TQfzm7srAJfM3V0it5ASaMBzpwVCh5Qr4UpAQ55nUmx2kdndPy5RRP8nAN9qJvZRFIBm17i/Z2zcX00FcNOFfhuE/rN6Qg+7UDCXVrwORVvIO5lVVjiZnOmwMjY1LJX+As7+3VihVIdYnpPJGt7KzJOHMuVK591L7BoFzrpkZxkCOm/lMUm2zygAOm8uiHdWQoXXOm/bxTmbNgp+5m0GUbbeENHM2wl8dsYQcZl34hsyRHzmnbyaMURS5m3fnE4bIjlZWUBCkiQREwBWUDggBgYAAPAcAJ0BKjAAQAA+IQ6GQaGFqmeSBgCBLYAYoVCPa/gPMEpX87+8f5C5b5xX/qfuI90HqA/DvsAfqf0gPMB+yXUA9AD+sf4frHP59/ovYM/Xj0xvY9/bP9qvab//+QAeLH9z8F/Bn499pOPyyz+/flz6zd6ewb+S/AE3LeAhqBXlv+h9U+8GjJ/6n9h/Gb5AP+fyufU//Z9wr9XP9F+b3eo/ar2Kf1Aa81otik0r/U/Jzcd/raL/8495xMtk3pJ3Rjqn/JW29mrw5sD9ExEiGe6QmrSg/GhPsA44SCxnMFgGl/QPCrCTy9/Xih4C+sx4AAD+//MvF//5/i5f/4HxYBZ+PrO8+/g98mJfUWhOMBpdAB+B4ullpmD5JKtb/mvfq//Xv/+nPHf9re4uUzc75VYZ/4V0IIhUKeP11+M6L1kFm7Ae2e3oPgIxnrb1stgbR7hnS8RUzofbhDt9JscEpZiJvx4uqejamUd6uYO0dbQxr+4D/jnLI33gceXlHawD4oKgSvNO36a///0sJ0x62BUWzn1TByaNIt9bxWUznUnkUK3T3/5rM//ebB5QANERKxCldYtEGr3/9bs9IM9bc5TuL6A5Pna9E2+t+6BoI6DQJ7G/2Qv+bYBbxIeOJ4xpAF/qB4znybj1timgqD4XNCXP1KFtCX4f5yLQvOwsMhdPTGr2PFp1D5+w3IR5Ji73KjR2Rfjs1iM4Qo6YSCT12eLMl6bYweVhnJ5mRMDsLQHhqvfg2/Daepi0L4yeNuzvNdgXrGqKeBjAkUcbshi/xstHY8lOprYuGVL5arE/eWPksLkE0UBb6NBR+i8VmoHoqV4aqLZCo/rYgurrrGuc/8IeTMESwVHmsnhYLv80ehpNDDq29kSzg58+TSGdIF0TH8g0UUXfuW6lCljs5pG4NihtoVnt5Wk+L6eHheIgGaRU+IaC58usnyfw/4XrYiGLNal9qqaCRO8zOEVeaC8KgYYcGOr6ARt94YPyl12TrH0gJMD25u3/NuwOY5s8YSLSAZfMPd0Qzow6BH5CTGCR0y9bieOwH9WV3LI+0xm1zlde9wWxj+yGfZj/QOjLHCVeUIEeQHp7TsEot4nqJhLenDQwVbVJp6zc21r3luiMlH1tZ6T5jVkbNUptNZoTWoGGPmK/vGDMTyaB84Q/UIdaYbo4NttMTFi5rEZdUnNwd06RRFR3RDiTiVJiOaxCR7a1aBNoMm2lIpX14ACRogVn6HnExGNA6D1tVc6vhA8d4zbXz2R9tE5ObV58nH3IAxChDAWKWiw+5YEYmLzrbr48I81dHCPNZevLSXDafTQOZbMruGfUJGAGySl0SCOEkh582thultNIEXf+UdlC9WDmqROVgzniZqAxYbGjQdQv958J6j3yYOsB0Q0voTAg2OPHU/iftGqI5bw5k9uk7rm1JD0FMVm82Z15j/6E0k8vB5cQ/PQ2uai+pcje2k/QcLO3yI2JOyjP3qpZYBToQN4LG50TOEu9NsJ0+2YisNu02cX7qopWq+dzAE14jysE0iyI+QIgG4/Gw6KbKkm6DGcdfFxpeQX5q+1shYI5wHkb6YMfXpYT8mZAkydBBSV2o881BWhayXOtQQ8O2wLW1ONbBdV43Pq3eeQGrMLfJH4JdrxNvkr/Gw+TBDGXHOKTxj9l8CFfLSvzuR2U/LsrRiDFdi1y9xFGtk6qlUGaKx3z6/ytcq/r4Ydq2h/KFSMBp6vQI4JTvEx4z3EqImGv6XXMSd8YMcej6fdQgKjtA79ePpF/QwsO84TZKyHOUWB8Ma9RIrXmUzq21oBe/Gh+e5VAbKyDBjs6MoG1Z35oXv9hm02fcrp4e8MVb4UAYgQcey+FaQABTSTFmt2Peilf3rIGnyM2SELCCP8REsbX7nJ5IvkORwe8+hRkn+idpOJaozqGpB43QCpu+81F0vuWMO3qS+QQr6R+it46+uBfKC6pezP/VL098OSf4C+/sU2CcFye/GPG3nk38PaM3YJPHIpLgh3bJiSkDdUWNAmod2ntNJJIThkIEIZtbf4gUzWGBu2kf8SGoAAAAA=="});
const raidIDs=[1185,1878,1822,2703,1221,1825,3887,3889,1821,2105]
const auditNames={9897:'死刑',9900:'火球分攤',9912:'轉場擊退',9917:'熱離子光束',9904:'魔力大爆散',9910:'凶鳥尖喙',9920:'隕石流'}
const sName=id=>id===1176?'武裝戍衛':id===1822?'技巧舞步結束':partyDB[id]?.[0]||'狀態 '+id
function fxBadge(id,short=false){
 const v=partyDB[id];if(!v)return ''
 return '<span class="'+(short?'thinIcon':'defIcon')+'" title="'+sName(id)+'">'+fxImg(v[1])+(short?'':sName(id))+'</span>'
}
const badgeList=(ids,short=false)=>ids.length?ids.map(j=>fxBadge(j,short)).join(''):'—'
const auJob=(o,i)=>i>=0&&i<o.jobs.length?glyph(o.jobs[i]):(i===o.jobs.length?'雙塔尼亞':i===o.jobs.length+1?'奈爾':'—')
const auHas=p=>p.own.length||p.selfShield
const auGuard=(p,v)=>[...p.own,...p.other,...p.area,...(v.repr?[1193]:[]),...p.shields]
const auAt=ms=>fmt(ms,3)
const auditDiff=n=>(n>0?'+':'')+(n/1000).toFixed(3)+' 秒'
const manual=[]
let auTab='key',auRows=[],auPicked,auRoster=[],auCur=-1
const auDialog=$('review')
function auIndex(){
 auRoster=runs.flatMap(o=>[...o.audit.damage.map(v=>({o,v})),...o.audit.raid.map(v=>({o,v,raid:true}))])
 if(!storage)for(const [num,id,time,subject,note,who,start] of manual){
  const rec=auRoster.find(e=>!e.raid&&e.o.i===num-1&&e.v.id===id&&Math.abs(e.v.time-time)<60)
  if(rec)Object.assign(rec,{note,subject,who,start,order:manual.findIndex(x=>x[4]===note)})
 }
 $('auPull').replaceChildren(new Option('全部場次',''),...runs.map(o=>new Option(tag(o.i),o.i)))
 $('auditCount').textContent=runs.length+' 場'
 $('auKey').hidden=!!storage
}
const hasGap=v=>v.cover.some(c=>c.missing.length)
const afterLoss=v=>v.first!=null&&v.first<v.time
const noOwn=v=>v.id===9897&&!auHas(v.info[0])
function openAudit(tab='key',sel=null,k=null){
 play(false)
 if(!auDialog.open)auDialog.showModal()
 if(tab==='key'&&storage)tab='tank'
 auTab=tab
 $('auPull').value=k==null?'':String(k)
 for(const b of $('auditTabs').children)b.setAttribute('aria-pressed',b.dataset.tab===tab)
 auDialog.classList.toggle('align',tab==='align')
 if(tab==='align')return burstAlign()
 const ids=tab==='key'?[]:tab==='tank'?[9897]:tab==='raid'?raidIDs.slice(0,-1):[9900,9912,9917,9904,9910,9920]
 const all=auRoster.filter(e=>tab==='key'?e.note:!!e.raid===(tab==='raid')&&ids.includes(e.v.id)&&(tab==='raid'||e.v.time<=limitFor(e.o)||e.v===sel))
 const opts=tab==='tank'?[['個減空檔','gap'],['未見任何防護','bare']]:tab==='aoe'?[['覆蓋不齊','gap'],['附近有倒地','loss']]:[]
 if(tab==='tank'||tab==='aoe')opts.push(['首死前判定','early'])
 if(tab==='raid')opts.push(['全隊爆發技能','burst'],['舞伴與單體','target'])
 $('auFilter').replaceChildren(new Option('所有紀錄',''),...opts.map(([s,v])=>new Option(s,v)))
 $('auSkill').replaceChildren(new Option('全部技能',''),...ids.map(id=>new Option(tab==='raid'?sName(id):auditNames[id],id)))
 $('auFilter').hidden=!opts.length;$('auSkill').hidden=ids.length<2
 let summary=''
 if(tab==='key')summary='手動精選保留原片段。團滅分界套用於死刑、團傷與分攤。 本晚 <b>5</b> 場首死為火球，<b>0</b> 場首死為死刑。精選片段包含首死、倖存的危險判定與首死後的連鎖事件。'
 if(tab==='tank'){
  let gap=all.filter(e=>noOwn(e.v)),bare=gap.filter(e=>!auGuard(e.v.info[0],e.v).length)
  summary=(trimAfter?'排除團滅後':'全晚')+' <b>'+all.length+'</b> 次死刑，<b>'+(all.length-gap.length)+'</b> 次記到坦克個減或自盾。另 <b>'+gap.length+'</b> 次沒有，其中 <b>'+bare.length+'</b> 次也未見其他防護。只看實際受擊者，自然格擋、招架不當作主動個減。'
 }
 if(tab==='aoe')summary='只比較同一次判定的實際受擊者，排除復活保護，武裝戍衛另排除騎士本人。「覆蓋不齊」只列部分人有、部分人沒有的狀態。護盾可能已耗盡，需對照施放名單。'
 if(tab==='raid')summary='保留完整施放紀錄。按技能發動時間排序。右側顯示各人實際取得效果的時間，連環計單獨看首領。全隊爆發包含義結金蘭、占卜、灼熱之光、技巧舞步結束、連環計。'
 $('auditSummary').innerHTML=summary
 auPicked=sel;auRows=all
 if(tab==='key')auRows.sort((a,b)=>a.order-b.order)
 filterAudit()
}
function filterAudit(){
 const k=$('auPull').value,id=$('auSkill').value,cond=$('auFilter').value
 const list=auRows.filter(({o,v})=>(!k||o.i===+k)&&(!id||v.id===+id)&&(!cond||(cond==='gap'?(auTab==='tank'?noOwn(v):hasGap(v)):cond==='loss'?v.info.some(p=>p.death):cond==='early'?!afterLoss(v):cond==='bare'?!auGuard(v.info[0],v).length:cond==='burst'?raidIDs.slice(0,5).includes(v.id):!raidIDs.slice(0,5).includes(v.id))))
 $('auN').textContent=list.length+' 筆'
 const ul=$('auditList')
 ul.replaceChildren(...list.map((e,index)=>{
  let {o,v,raid}=e
  let b=btn('',()=>chooseAudit(e,index))
  const line=auTab==='key'?e.subject:raid?sName(v.id):auditNames[v.id]
  const note=raid?auJob(o,v.src)+'　'+(v.id===1221?'首領狀態':v.rows.length+' 人取得'):v.id===9897?auJob(o,v.info[0].i)+'　'+(noOwn(v)?auGuard(v.info[0],v).length?'僅有外援或團減':'未見防護':'有個減或自盾'):v.info.length+' 人判定'+(hasGap(v)?' · 覆蓋不齊':'')+(v.info.some(p=>p.death)?' · 附近倒地':'')
  b.innerHTML='<i>'+tag(o.i)+'</i><b>'+line+'</b><time>'+fm(v.time)+'</time><span class="sub">'+note+'</span>'
  return b
 }))
 let index=list.findIndex(e=>e.v===auPicked)
 if(!list.length){$('auDetail').innerHTML='<p>找不到符合條件的紀錄，請調整篩選。</p>';return}
 index=Math.max(0,index)
 chooseAudit(list[index],index)
 ul.scrollTop=ul.children[index].offsetTop-ul.children[0].offsetTop
}
async function reviewJump(o,v,at,who,raid){if(!await ensure(o.i))return;
 auDialog.close()
 viewer();setRun(o.i,at)
 focus=who;squad.level=raid?3:1;squadUpdate(false)
 if(!$('film').hidden)sideShow(true)
 A=Math.max(0,Math.min(at,v.time-4500));B=Math.min(run.duration,v.time+(raid?21000:2400))
 assign('cueName',tag(o.i)+'　'+(raid?sName(v.id):auditNames[v.id])+'　'+fm(v.time))
 render()
}
function chooseAudit(e,index){
 let {o,v,raid}=e
 auPicked=v;auCur=o.i
 Array.from($('auditList').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
 let box=$('auDetail')
 box.innerHTML='<small>'+tag(o.i)+'　'+wall(o.epoch+v.time)+'　/　開戰 '+auAt(v.time)+(raid?'':afterLoss(v)?'　·　已有人倒地':'　·　首死前判定')+'</small><h2>'+(raid?auJob(o,v.src)+' '+fxBadge(v.id):auditNames[v.id]+'　'+(v.info.length===1?auJob(o,v.info[0].i):v.info.length+' 人受擊'))+'</h2>'
 if(e.note)box.insertAdjacentHTML('beforeend','<p class="auNote">'+e.note+'</p>')
 let buttons=document.createElement('div');buttons.className='auBtns';box.append(buttons)
 const jump=(cap,at,who,primary=false)=>buttons.append(btn(cap,()=>reviewJump(o,v,Math.max(0,at),who,raid),primary?'primary':''))
 let who=raid?v.src:e.who??v.info.find(p=>p.death)?.i??v.info[0].i
 jump(raid?'看效果生效':'看判定瞬間',raid&&v.rows.length?Math.min(...v.rows.map(r=>r[1])):v.time,who,true)
 jump('回看前 5 秒',v.time-5000,who)
 if(e.start)jump('看施放位置 '+fm(e.start),e.start,who)
 if(raid)raidDetail(o,v,box,jump)
 else damageDetail(o,v,box,jump)
 box.scrollTop=0
}
function table(head,body){
 return '<div class="aT'+(head.length===3?' covered':'')+'"><table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>'
}
function damageDetail(o,v,box,jump){
 let s='',notes=[],late=[]
 const rows=v.info.map(p=>{
  let j=auJob(o,p.i),d=o.loss.find(q=>q.t===p.death&&q.who===p.i),ff=d?ffName(o,d):''
  let state=p.immune?'復活保護':p.death?'倒地 +'+((p.death-v.time)/1000).toFixed(2)+'s':'—'
  if(d)notes.push(j+' '+state+' · '+(ff?'FFLogs '+html(ff):'無配對致死技'))
  const guards=[...p.own,...p.other,...p.area,...(v.repr?[1193]:[])]
  for(const [sid,ms]of [...p.prev,...p.late])late.push(j+' '+sName(sid)+'　'+auditDiff(ms)+(ms<0?' 結束':' 出現'))
  return '<tr'+(d?' class="auWarn"':'')+'><td>'+j+'</td><td class="num">'+numStr(p.hp)+'<br><span class="dim">/ '+numStr(p.max)+'</span></td><td class="num">'+numStr(p.value)+(p.kind===5?' 格擋':p.kind===6?' 招架':'')+'</td><td>'+badgeList(guards,true)+'</td><td>'+badgeList(p.shields,true)+'</td><td>'+(p.cast?abilityDB[p.cast]?.[0]||'技能 '+p.cast:'—')+'</td><td class="'+(d?'auDanger':'')+'">'+state+'</td></tr>'
 }).join('')
 if(v.id===9897||v.id===9910){
  const p=v.info[0]
  s+='<p>個人減傷與自盾　'+badgeList([...p.own,...(p.selfShield?[1178]:[])])+'<br>外援與團減　'+badgeList([...p.other,...p.area,...p.shields.filter(j=>j!==1178||!p.selfShield),...(v.repr?[1193]:[])])+'</p>'
 }
 if(v.cover.length&&v.info.length>1){
  s+='<h3>團減與護盾覆蓋</h3>'+table(['效果','覆蓋','判定時未見'],v.cover.map(c=>{
   let missing=c.missing.map(m=>{
    if(m.cast!=null&&!m.named&&m.cast!==auRoster.find(e=>e.v===v)?.start)jump('追溯'+sName(c.sid)+' '+fm(m.cast),m.cast,m.i)
    return auJob(o,m.i)+(m.cast!=null?m.named?' 有列入施放名單':' 不在施放名單'+(m.dist!=null?' · '+m.dist.toFixed(1)+' m':''):'')+(m.gone!=null?'（'+fm(m.gone)+' 已消失）':'')
   })
   return '<tr><td>'+fxBadge(c.sid)+'</td><td class="'+(missing.length?'auDanger':'auGood')+'">'+(c.n-missing.length)+' / '+c.n+'</td><td>'+(missing.join('　')||'—')+'</td></tr>'
  }).join(''))
 }
 if(v.id===9900&&v.time<50000){
  let tags=v.time<25000?[299,1362]:[2618,2609]
  const none=tags.filter(id=>!v.cover.some(c=>c.sid===id))
  if(none.length)s+='<p class="auNote">對照本晚同波常見配置，這次受擊者均未見 '+badgeList(none)+'。</p>'
 }
 if(v.repr)s+='<p>傷害來源身上有 '+fxBadge(1193)+'</p>'
 s+='<h3>受擊者快照</h3>'+table(['職業','判定 HP','傷害','減傷','護盾','讀條','後續'],rows)
 if(notes.length)s+='<p>'+notes.join('<br>')+'</p>'
 const cmds=v.recent.map(([ms,i,y])=>auJob(o,i)+' '+sName(y)+'　'+auditDiff(ms-v.time)+' 技能事件')
 if(late.length||cmds.length)s+='<h3>判定前後</h3><p>'+[...cmds,...late].join('<br>')+'</p>'
 s+='<small>以傷害事件時刻對照狀態與最近 HP 快照。列出後續 1.8 秒內倒地，可能含其他傷害或重置。護盾圖示無法換算剩餘吸收量。施放名單取近 30 秒同技能最近一次，距離按當時座標估計。格擋、招架另列。</small>'
 box.insertAdjacentHTML('beforeend',s)
}
function raidDetail(o,v,box,jump){
 jump('技能發動 '+fm(v.time),v.time,v.src)
 const times=v.rows.map(p=>p[1]),latest=Math.max(v.time,...times)
 if(latest>v.time)jump('看最後生效 '+fm(latest),latest,v.src)
 const first=Math.max(0,v.time-20000),end=Math.min(o.duration,v.time+36000)
 let a=o.audit.raid.filter(x=>x.time>=first&&x.time<=v.time+20000)
 let s='<small>施放者為左側職業。橫條由第一筆效果開始，畫到最後一筆效果結束或本段右界。點技能查看各人收到的時間。</small><h3>同場團輔　'+fm(first)+' – '+fm(end)+'</h3>'
 s+=a.map((x,i)=>{
  let left=Math.min(...x.rows.map(q=>q[1]),Infinity),right=Math.max(...x.rows.map(q=>q[2]),0)
  return '<button class="raidRow '+(v===x?'sel':'')+'" data-r="'+i+'">'+auJob(o,x.src)+'<span>'+fxBadge(x.id)+'</span><time>'+fm(x.time)+'</time><span>'+(x.id===1221?'首領':x.rows.length+' 人')+'</span><span class="aBar">'+(x.rows.length?'<i style="left:'+100*(left-first)/(end-first)+'%;width:'+100*(Math.min(end,right)-left)/(end-first)+'%"></i>':'')+'</span></button>'
 }).join('')
 s+='<h3>生效明細</h3>'+table(['目標','出現','比施放晚','結束 / 場末'],v.rows.map(([i,start,until])=>'<tr><td>'+auJob(o,i)+'</td><td>'+auAt(start)+'</td><td>'+auditDiff(start-v.time)+'</td><td>'+auAt(until)+'</td></tr>').join(''))
 if([2703,1878,1185,1822].includes(v.id)){
  const no=o.jobs.map((j,i)=>i).filter(i=>!v.rows.some(z=>z[0]===i))
  if(no.length)s+='<p>未見新狀態　'+no.map(i=>auJob(o,i)).join(' ')+'　請同時核對倒地、距離及場末時間。</p>'
 }
 s+='<small>比較技能發動後 3.5 秒內同一來源的狀態。連環計取首領身上的效果。舞伴與單體卡分開列，不要求全隊收到。施放前已存在的效果顯示於小隊欄。</small>'
 box.insertAdjacentHTML('beforeend',s)
 for(let b of box.querySelectorAll('[data-r]'))b.onclick=()=>openAudit('raid',a[+b.dataset.r],o.i)
}
function raidStrip(){
 const b=squad.level===3
 $('roster').classList.toggle('inRaid',b)
 $('raidRibbon').hidden=!b
 if(!b)return
 const x=runs[currentIndex].audit.raid.find(o=>o.id===1221&&o.rows.some(v=>v[1]<=t&&v[2]>t))
 const rem=x?Math.ceil((x.rows[0][2]-t)/1000):0
 const node=$('raidBoss')
 const key=rem+'-'+currentIndex+'-'+(x?.time||0)
 if(node.dataset.tag!==key){
  node.dataset.tag=key
  node.innerHTML=x?fxBadge(1221)+' '+(x.rows[0][0]===num?'雙塔':'奈爾')+' '+rem+'s':'首領　連環計 —'
 }
}
function auditLink(parent,o,d){
 const v=o.audit.damage.find(x=>x.time===d.hit&&x.id===d.aid&&x.info.some(p=>p.i===d.who))
 if(!v)return
 const p=v.info.find(p=>p.i===d.who)
 const card=document.createElement('div');card.className='mitCard'
 card.innerHTML='<b>'+auditNames[v.id]+'　'+fm(v.time)+'</b>　'+v.info.length+' 人判定<div>減傷與盾　'+badgeList(auGuard(p,v),true)+'</div><div>判定 HP '+numStr(p.hp)+'　傷害 '+numStr(p.value)+(p.cast?'　讀條 '+(abilityDB[p.cast]?.[0]||'技能 '+p.cast):'')+'</div><small>最近命中，請核對致死技。</small> '
 card.append(btn('檢視減傷',()=>openAudit(v.id===9897?'tank':'aoe',v,o.i)))
 parent.append(card)
}
for(let b of $('auditTabs').querySelectorAll('[data-tab]'))b.onclick=()=>openAudit(b.dataset.tab)
for(let id of ['auPull','auFilter','auSkill'])$(id).onchange=()=>{auPicked=null;filterAudit()}
$('openReview').onclick=()=>openAudit()
$('auditHere').onclick=()=>{
 const o=runs[currentIndex]
 if(auPicked&&auCur===currentIndex&&Math.abs(auPicked.time-t)<25000)return openAudit(auTab,auPicked,auTab==='key'?null:currentIndex)
 const v=o.audit.damage.reduce((a,b)=>!a||Math.abs(t-b.time)<Math.abs(t-a.time)?b:a,null)
 openAudit(v?.id===9897?'tank':'aoe',v,currentIndex)
}
$('raidOpen').onclick=()=>{
 const a=runs[currentIndex].audit.raid
 openAudit('raid',a.findLast(o=>o.time<=t)||a[0],currentIndex)
}
function burstAlign(){
 const ids=raidIDs.slice(0,5),data=[]
 for(const o of runs){
  const second=o.audit.damage.find(x=>x.id===9900&&x.time>=25000&&x.time<50000)
  if(!second||limitFor(o)<50000||o.duration<50000||o.first?.t<=50000)continue
  const skills=ids.map(id=>o.audit.raid.find(v=>v.id===id&&v.time<50000))
  const present=skills.every(x=>x&&x.rows.length===(x.id===1221?1:o.jobs.length))
  const rows=skills.flatMap(x=>x?.rows||[])
  const span=present?Math.max(0,Math.min(...rows.map(a=>a[2]))-Math.max(...rows.map(a=>a[1]))):null
  data.push({o,second,skills,span})
 }
 const valid=data.filter(x=>x.span!==null),overlap=valid.filter(x=>x.span>0)
 const early=valid.filter(x=>x.skills[ids.indexOf(2703)].time<10000)
 $('auditSummary').innerHTML='只比開場 50 秒內無人倒地且有第二顆火球的 <b>'+data.length+'</b> 場。'+(valid.length?'其中 <b>'+valid.length+'</b> 場取得完整資料，<b>'+overlap.length+'</b> 場五招有重疊，<b>'+early.length+'</b> 場在開場 10 秒內放灼熱之光。':'')
 const box=$('auDetail')
 box.innerHTML='<p>時間從開戰起算，單位為秒。點場次回看二火前後，點技能看施放與生效名單。</p><small>重疊取四種隊伍增傷在全隊生效、且首領有連環計的共同區間。只算首輪，資料不齊顯示「—」。這段時間不等於實際輸出收益。</small>'+table(['場次','二火',...ids.map(id=>fxBadge(id)),'重疊'],data.map(({o,second,skills,span},index)=>'<tr><td><button data-two="'+index+'">'+tag(o.i)+'</button></td><td>'+ (second.time/1000).toFixed(1)+'</td>'+skills.map((v,j)=>'<td>'+(v?'<button data-skill="'+j+'" data-at="'+index+'" class="'+(v.time<10000?'auDanger':'')+'">'+(v.time/1000).toFixed(1)+'</button>':'—')+'</td>').join('')+'<td class="'+(span?'auGood':'auDanger')+'">'+(span===null?'—':(span/1000).toFixed(1)+' s')+'</td></tr>').join(''))
 box.scrollTop=0
 for(const b of box.querySelectorAll('[data-two]'))b.onclick=()=>{
  const q=data[+b.dataset.two]
  reviewJump(q.o,q.second,q.second.time-2000,Math.max(0,q.o.jobs.indexOf('SMN')),true)
  assign('cueName',tag(q.o.i)+'　二火團輔')
 }
 for(const b of box.querySelectorAll('[data-skill]'))b.onclick=()=>{
  const q=data[+b.dataset.at];openAudit('raid',q.skills[+b.dataset.skill],q.o.i)
 }
}

;
function scoreNael(r,cut=Infinity){
 const d=r.dragons
 if(!d)return null
 const all=r.units.slice(0,-2).map((u,i)=>i), act=id=>r.actions.filter(a=>a.aid===id&&!a.cut&&a.end>d&&a.end<=cut)
 const pos=(i,t)=>r.units[i]?.path.findLast(p=>p[0]<=t)?.slice(1,3)
 const dist=(a,b)=>a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):Infinity
 const dead=(i,t)=>!!r.units[i]?.life.findLast(p=>p[0]<=t)?.[1]
 const round=(v,times,limit=5)=>times.findIndex(x=>Math.abs(v-d-x*1000)<limit*1000)+1
 const fire=[],bolt=[],doom=[],light=[],keys=[],way=r.way
 const key=(kind,n,t,focus,reason,list=[],rank=1)=>keys.push({kind,n,t,focus,reason,list,rank})
 for(const a of act(9925)){
  const t=a.end,n=round(t,[19,34,60,81.5]);if(!n||t>cut)continue
  const h=a.hits,i=a.target,prev=fire.find(x=>x.n===2)
  const known=all.length===8&&i>=0&&i<8&&(n!==3||!!prev)
  const want=n===2?[i]:n===3?all.filter(j=>j!==prev?.i):all
  const miss=want.filter(j=>!h.includes(j)&&!dead(j,t)),out=want.filter(j=>!h.includes(j)&&dead(j,t)),extra=h.filter(j=>!want.includes(j))
  const twice=n===3?h.filter(j=>prev?.h.includes(j)):[]
  const good=known&&!miss.length&&!out.length&&!extra.length&&!twice.length
  const entry={n,t,h,i,known,miss,out,extra,twice,good}
  fire.push(entry)
  if(known&&twice.length)key('f',n,t,twice[0],'二、三火都吃到',twice,3)
  else if(known&&extra.length)key('f',n,t,i,'二火波及隊友',extra,2)
  else if(known&&miss.length)key('f',n,t,i,'存活但沒吃到火',miss,miss.length>=3?3:2)
 }
 const sparks=r.status.filter(s=>s.sid===466&&s.t>d)
 const used=new Set
 for(const a of act(9928)){
  const t=a.end,pt=[a.x,a.z]
  const cand=sparks.filter(s=>!used.has(s)&&s.t<t&&Math.abs((s.end??s.due)-t)<450&&!a.hits.includes(s.who)).map(s=>({s,v:dist(pt,pos(s.who,t))})).sort((b,c)=>b.v-c.v)
  const src=cand[0]?.v<=2.6&&(!cand[1]||cand[1].v-cand[0].v>0.4)?cand[0].s:null
  if(src)used.add(src)
  const n=src?round(src.t,[8,33,52,79]):round(t,[13,38.3,57.4,84.5],6)
  if(!n||t>cut)continue
  const i=src?.who??-1,h=a.hits,early=src&&src.due-t>300
  bolt.push({n,t,pt,i,h,early,at:src?.t})
 }
 for(const n of [1,2,3,4]){
  const hits=bolt.filter(x=>x.n===n&&x.h.length)
  if(hits.length){
   const h=Array.from(new Set(hits.flatMap(a=>a.h)))
   key('b',n,hits[0].t,hits[0].i,'雷光鏈波及 '+h.length+' 人',h,h.length>=4?5:3)
  }
 }
 const slots=[[6,10],[6,10,16],[6,10,16]],marks=[['3','4'],['4','A','2'],['4','A','2']]
 const targets={'3':6,'4':7,'A':0,'2':5}
 const blobs=r.zones.filter(z=>z.type==='cleanse')
 for(const a of act(9930)){
  const t=a.end,n=round(t,[20,48.35,84.8],0.85)||round(t,[24.17,52.5,89],0.85)||round(t,[0,56.62,93.1],0.85)
  if(!n||t>cut)continue
  const j=Math.round(((t-d)/1000-[20,48.35,84.8][n-1])/4.14)
  const mark=marks[n-1][j];if(!mark)continue
  const pt=[a.x,a.z],z=blobs.find(z=>z.t>=t-80&&z.t-t<1600&&dist(z.path[0].slice(1,3),pt)<0.3)
  const delta=way[targets[mark]]?dist(pt,way[targets[mark]]):null
  light.push({n,j,t,target:a.target,at:a.start,mark,pt,delta,born:z?.t,end:z?.end,h:a.hits})
 }
 for(const s of r.status.filter(s=>s.sid===210&&s.t>d)){
  const n=round(s.t,[18,47.2,83.3]),i=s.who,t=s.end??r.duration,sec=Math.round((s.due-s.t)/1000)
  if(!n||t>cut)continue
  const j=slots[n-1].indexOf(sec),death=r.deaths.some(x=>x.who===i&&Math.abs(x.t-t)<120)
  const circle=light.find(x=>x.n===n&&x.end!=null&&Math.abs(x.end-t)<80&&x.end<r.duration&&x.born<=t&&dist(pos(i,t),x.pt)<4)
  const status=death?(Math.abs(s.due-t)<=150?'expire':'dead'):circle&&s.end!=null&&t<s.due?(circle.j===j?'ok':'swap'):'unknown'
  doom.push({n,i,j,t,sec,due:s.due,at:s.t,status,actual:circle?.j})
  if(status==='expire'||status==='swap')key('d',n,t,i,sec+' 秒死宣'+(status==='expire'?'到期倒地':'圈序不符'),[i],4)
 }
 for(const n of [1,2,3]){
  const g=light.filter(x=>x.n===n),off=g.filter(x=>x.delta!=null&&x.delta>2.5&&!(n===3&&x.j===0))
  if(off.length)key('l',n,off[0].at,-1,off.map(a=>'第'+(a.j+1)+'圈').join('、')+'偏離場標',[],1)
 }
 return {d,fire,bolt,doom:doom.sort((a,b)=>a.n-b.n||a.sec-b.sec),light,way,keys}
}

;function p1Extract(r){
 const first=r.p2||r.duration
 return {life:r.units.slice(0,-2).map(u=>u.life),roles:r.units.slice(0,-2).map(u=>u.role),links:r.zones.filter(z=>z.type==='link'&&z.t<first).map(z=>[z.t,...z.path[0].slice(1,3)]),icons:r.icons.filter(m=>m.icon===118&&m.t<first).map(m=>[m.t,m.who]),buff:r.status.filter(s=>s.sid===344||s.sid===1434).map(s=>[s.who,s.sid,s.t,s.end??r.duration]),events:r.actions.filter(a=>a.end<first&&!a.cut&&[9895,9896,9897,9898,9899,9900,9901,9902,9903,9904].includes(a.aid)).map(a=>[a.end,a.aid,a.target,a.hits,a.x,a.z])}
}
function detectEnd(life,duration,reason){
 if(life.length!==8||reason!=='重置')return null
 const events=life.flatMap((ls,i)=>ls.map(([t,b])=>[t,i,b])).sort((a,b)=>a[0]-b[0])
 const down=new Set,states=[]
 for(let [t,i,b] of events){
  if(b)down.add(i);else down.delete(i)
  if(states.at(-1)?.t===t)states.pop()
  states.push({t,n:down.size})
 }
 for(let j=0;j<states.length;j++){
  let s=states[j]
  if(s.n<4)continue
  let back=0,recovered=false
  for(let q of states.slice(j+1).concat({t:duration,n:8})){
   if(back&&q.t-back>=8000){recovered=true;break}
   if(q.n<=1)back||=q.t;else back=0
  }
  if(recovered)continue
  const prior=states[j-1]
  const start=prior?.n===3&&s.t-prior.t<=8000?prior:s
  return {t:start.t,at4:s.t,n:start.n}
 }
 return null
}
function p1Score(o,cut,h2,d3){
 const r=o.strip,all=o.jobs.map((j,i)=>i),has=(i,id,t)=>r.buff.some(([who,b,start,end])=>i===who&&b===id&&start<=t&&end>t)
 const dead=(i,t)=>!!r.life[i]?.findLast(x=>x[0]<=t)?.[1],acts=id=>r.events.filter(e=>e[1]===id&&e[0]<=cut)
 const wind=[],fire=[],orb=[],lava=[],tank=[],cleave=[]
 const unique=a=>Array.from(new Set(a)),minus=(a,b)=>a.filter(i=>!b.includes(i))
 function group(a,ms){const out=[];for(let x of a){if(!out.length||x[0]-out.at(-1).at(-1)[0]>ms)out.push([]);out.at(-1).push(x)}return out}
 const phase=t=>Math.min(3,1+r.links.filter(x=>x[0]<=t).length)
 for(const [j,[ct]] of acts(9898).entries()){
  const marks=o.wind.filter(w=>w.ct===ct)
  const triggers=marks.filter(w=>w.hit!=null&&w.hit<=cut)
  const t=triggers[0]?.hit??ct,h=unique(triggers.flatMap(w=>[w.who,...w.splash]).filter(i=>i>=0))
  const fallback=acts(9899).filter(x=>x[0]>=ct&&x[0]-ct<=7000&&!triggers.some(w=>w.hit===x[0]))
  const ok=!triggers.length&&!fallback.length
  wind.push({n:j+1,ct,marks:marks.length,t:ok?ct:Math.min(triggers[0]?.hit??Infinity,fallback[0]?.[0]??Infinity),h:unique(h.concat(fallback.flatMap(e=>e[3]))),triggers,ok,focus:triggers[0]?.who??-1,rank:h.length+6,title:ok?'未見觸發':'旋風觸發'})
 }
 for(const [idx,g] of group(acts(9901),2400).entries()){
  const t=g[0][0],end=g.at(-1)[0],h=unique(g.flatMap(a=>a[3]))
  const votes=h.map(i=>[i,g.filter(a=>a[3].includes(i)).length]).sort((a,b)=>b[1]-a[1])
  const i=votes.length&&votes[0][1]>=3&&votes[0][1]>(votes[1]?.[1]||0)?votes[0][0]:-1
  const multi=g.filter(a=>a[3].length>1),extra=unique(multi.flatMap(a=>a[3])).filter(x=>x!==i)
  const ok=!multi.length
  lava.push({n:idx+1,g,i,h:extra,t:multi[0]?.[0]??t,start:t,end,ok,rank:3+extra.length,focus:i,title:ok?'未見多人命中':multi.length+' 灘打到多人'})
 }
 for(let [idx,[t,,i,h]] of acts(9900).entries()){
  const stage=phase(t),early=idx<2,near=early?null:lava.find(v=>t-v.end>=0&&t-v.end<4500),carrier=near?.i??-1
  // Estimate the active tank independently of who actually shared the fireball.
  const aa=early?null:r.events.findLast(e=>e[1]===9895&&e[0]<=t&&t-e[0]<=12000)
  const after=early?null:r.events.find(e=>e[1]===9895&&e[0]>t&&e[0]<=Math.min(cut,t+4000))
  const candidate=aa?.[2]??-1
  const stable=r.roles[candidate]==='T'&&aa[3].includes(candidate)&&(!after||after[2]===candidate)&&!r.life[candidate].some(([time,down])=>down&&time>=aa[0]&&time<=t)&&!dead(candidate,t)
  const mt=stable?candidate:-1
  const skip=early?(i===h2?d3:h2):-1
  const known=!early||(all.length===8&&h2>=0&&d3>=0&&r.roles.filter(j=>j==='T').length===2)
  const dual=!early&&carrier>=0&&carrier===i
  const optional=early?[]:unique([mt,carrier].filter(j=>j>=0&&j!==i))
  const roster=early?known:mt>=0&&carrier>=0&&mt!==carrier&&mt!==i&&all.includes(i)
  const want=!roster?[]:early?all.filter(j=>j!==skip&&r.roles[j]!=='T'):minus(all,optional)
  const out=minus(want,h).filter(j=>dead(j,t)),miss=minus(want,h).filter(j=>!dead(j,t))
  const extra=early&&known?minus(h,want):[]
  const met=h.length>=5
  const ok=early?known&&!out.length&&!miss.length&&!extra.length:met
  const fallen=o.loss.filter(d=>h.includes(d.who)&&d.t>=t&&d.t<=t+1800)
  const audit=o.audit.damage.find(a=>a.time===t&&a.id===9900)
  const title=early?(!known?'名單待確認':ok?'名單符合':miss.length||extra.length?'分攤名單不同':'已有隊員倒地'):met?'達五人門檻':'不足五人'
  const review=fallen.length>0||!met||early&&known&&!ok
  fire.push({t,n:idx+1,i,h,early,known,mt,stage,carrier,skip,want,miss,out,extra,near:near?.start,ok,focus:i,rank:fallen.length?9:h.length<5?7:3,title,quiet:!review,met,dual,optional,roster,fallen,audit,review,interval:near?t-near.end:null})
 }
 const pops=acts(9903),blast=acts(9904)
 const batches=group(r.icons,700)
 for(const [j,g] of batches.entries()){
  const start=g[0][0],names=unique(g.map(x=>x[1]))
  const near=t=>t>=start&&t<Math.min(start+15000,batches[j+1]?.[0][0]??Infinity)
  const hits=pops.filter(x=>near(x[0])),big=blast.find(x=>near(x[0]))
  if(!hits.length&&!big)continue
  const traps=hits.map(([t,,,h,x,y])=>{
   const a=r.links.map(([k,u,v],idx)=>[idx+1,Math.hypot(x-u,y-v),k]).filter(e=>e[2]<t).sort((a,b)=>a[1]-b[1])[0]
   return {t,h,spot:a?.[0],inside:h.filter(i=>has(i,344,t)),sens:h.filter(i=>r.buff.some(([w,b,s,e])=>i===w&&b===1434&&s<t-100&&e>t))}
  })
  const h=unique(traps.flatMap(a=>a.h)),extra=minus(h,names),absent=minus(names,h)
  const crowded=traps.some(a=>a.h.length>1),no=unique(traps.flatMap(a=>minus(a.h,a.inside)))
  const spots=traps.map(a=>a.spot),dup=spots.length>1&&unique(spots).length<spots.length
  const tw=wind.find(w=>w.ct>=start&&w.ct<=(hits[0]?.[0]??big?.[0]))
  const early=tw?names.filter(i=>has(i,344,tw.ct)):[]
  const issues=[big?'全場爆炸':'',crowded?'同球多人受擊':'',no.length?'未見拘束器':'',extra.length?'非點名者中球':'',dup?'兩球同側':'',early.length?'風判定時已在圈內':'',traps.some(x=>x.sens.length)?'魔力過敏仍在':''].filter(Boolean)
  const complete=!!big||hits.length===names.length
  if(complete&&absent.length)issues.push('點名者未接到')
  orb.push({n:j+1,start,t:big?.[0]??hits[0][0],h,names,traps,big:big?.[3],absent,extra,early,no,tw:tw?.ct,ok:complete&&!issues.length,complete,quiet:!issues.length,rank:big?10:5,focus:names[0],title:issues.join('、')||(complete?'接球符合':'未完整結算')})
 }
 for(let [idx,[t,,i,h]] of acts(9897).entries()){
  const v=o.audit.damage.find(v=>v.id===9897&&v.time===t),p=v?.info.find(p=>p.i===h[0])
  if(!p)continue
  const own=p.own.length||p.selfShield,guard=[...p.own,...p.other,...p.area,...(v.repr?[1193]:[]),...p.shields]
  const later=r.events.find(a=>a[0]>t&&a[0]<t+6500&&a[1]===9896&&a[0]<=cut)
  tank.push({t,n:idx+1,focus:p.i,h,guard,p,v,next:later?.[3],ok:!!own,rank:guard.length?2:5,title:own?'有個減或自盾':guard.length?'僅見其他防護':'未見防護'})
 }
 for(const [j,[t,,,h]] of acts(9896).entries()){
  const others=h.filter(i=>r.roles[i]!=='T')
  cleave.push({t,n:j+1,h,nonTank:others,focus:h[0],ok:!others.length&&h.length===1,rank:others.length?5:1,title:others.length?'非坦受擊':h.length>1?'雙坦受擊':'單坦受擊'})
 }
 return {wind,fire,orb,lava,tank,cleave}
}
;
let trimAfter=true,trimRevision=0,customCut=new Map,cutRefresh=()=>{}
function initLimits(){
 customCut.clear();trimRevision++
 for(let o of runs)o.stop=detectEnd(o.strip.life,o.duration,o.reason)
}
function limitFor(o){return trimAfter?(customCut.get(o.i)??o.stop?.t??Infinity):Infinity}
function updateToggles(){
 for(let b of document.querySelectorAll('.wipeToggle'))b.checked=trimAfter
}
function wipeChange(){
 trimRevision++;updateToggles();updateFireEntry()
 if(!$('hub').hidden)personalHome()
 if($('naelLab').open)refreshNaelCut()
 if($('twinLab').open)drawTwin()
 if($('review').open)openAudit(auTab,null,$('auPull').value===''?null:+$('auPull').value)
}
function fmtCut(t){return t===Infinity?'全場':fmt(t,3)}
function showLimits(){
 let body=$('cutTable');body.replaceChildren()
 for(let o of runs){
  const auto=o.stop,now=customCut.get(o.i)??auto?.t??Infinity
  const row=document.createElement('div')
  row.innerHTML='<strong>'+tag(o.i)+'</strong><div>'+fmtCut(auto?.t??Infinity)+'<small>'+(auto?(auto.n===3?'3 人倒地，'+((auto.at4-auto.t)/1000).toFixed(1)+' 秒後第 4 人倒地':'4 人同時倒地'):'未判定團滅分界')+'</small></div><div class="cutInput"><input aria-label="場次 '+(o.i+1)+' 的分界" value="'+fmtCut(now)+'"><small>全長 '+fmt(o.duration,3)+'</small></div>'
  let field=row.querySelector('input')
  function sync(){
   field.value=fmtCut(customCut.get(o.i)??auto?.t??Infinity)
   field.classList.toggle('changed',customCut.has(o.i));field.setCustomValidity('')
  }
  field.onchange=()=>{
   const v=field.value.trim(),m=/^(?:(\d+):)?(\d+(?:\.\d{1,3})?)$/.exec(v)
   if(v==='全場'){customCut.set(o.i,Infinity)}
   else if(!v)customCut.delete(o.i)
   else if(!m||m[1]&&+m[2]>=60||Math.round((+(m[1]||0)*60+Number(m[2]))*1000)>o.duration){
    field.setCustomValidity('請輸入本場範圍內的 分:秒 或「全場」');field.reportValidity();return
   }else customCut.set(o.i,Math.round((+(m[1]||0)*60+Number(m[2]))*1000))
   sync()
  }
  field.oninput=()=>field.setCustomValidity('')
  field.onkeydown=e=>{if(e.key==='Enter')field.blur()}
  sync()
  let ops=document.createElement('div')
  ops.append(btn('自動',()=>{customCut.delete(o.i);sync()}),btn('全場',()=>{customCut.set(o.i,Infinity);sync()}))
  row.append(ops);body.append(row)
 }
 if(!$('cutDialog').open)$('cutDialog').showModal()
}
for(let b of document.querySelectorAll('.wipeToggle'))b.onchange=()=>{trimAfter=b.checked;wipeChange()}
for(let b of document.querySelectorAll('.editCut'))b.onclick=showLimits
$('cutDialog').onclose=wipeChange
$('cutReset').onclick=()=>{customCut.clear();showLimits()}
$('cutSave').onclick=()=>{
 for(let f of $('cutTable').querySelectorAll('input'))if(!f.reportValidity())return
 trimAfter=true;$('cutDialog').close()
}
function markAfter(o,t){
 const end=customCut.get(o.i)??o.stop?.t??Infinity
 return t>end?'<small class="aft">分界後</small>':''
}
function scoreLine(o){return limitFor(o)===Infinity?'完整紀錄':'計至 '+fmtCut(limitFor(o))}
let refreshNaelCut=()=>{}
function updateFireEntry(){
 const xs=runs.flatMap(o=>o.strip.events.filter(a=>a[1]===9900).slice(2).filter(a=>a[0]<=limitFor(o)).map(([t,,,h])=>({met:h.length>=5,down:o.loss.some(d=>d.t>=t&&d.t<=t+1800&&h.includes(d.who))})))
 $('fbKPI').textContent=xs.length?xs.length+' 顆　·　'+xs.filter(x=>x.met).length+' 顆達五人　·　'+xs.filter(x=>x.down).length+' 顆受擊後有人倒地'+(trimAfter?'　｜　已排除團滅後':'　｜　全場'):'尚無後段火球判定'
}
;
;{
const lab=$('naelLab'),tabs=$('nlTabs'),out=$('nlRows'),pul=$('nlPull'),wav=$('nlWave'),check=$('nlIssue')
const storeRun=new WeakMap;function naelData(o){if(!storeRun.has(o))storeRun.set(o,getRun(o.i));return storeRun.get(o)}
let cachedRev=-1,cache,rows,tab='k',actions=[],remember=null
const names={k:'優先回看',b:'雷光鏈',f:'火球',d:'死宣',l:'白圈'}
const hints={
 k:'依雷波及人數、死宣到期倒地、吃火名單與白圈偏移自動挑選。同一段可能有多個現象，依各事件結算時間套用團滅分界。點「看明細」可核對同一場的完整紀錄。',
 b:'統計只計有爆雷的波次，每列是一波。依實際雷光鏈命中名單判斷是否波及隊友。帶雷者由狀態結束、爆點和角色位置推估，提早爆雷也可能是帶雷者先倒地。沒有命中隊友，不代表左右順位正確。',
 f:'依火球實際命中核對 8 → 1 → 7 → 8。二火只由結算目標單吃，三火排除二火目標，另查兩次都吃到的人。缺席分成存活與已倒地，單看人數無法確認是否照打法執行。',
 d:'依初始倒數逐人比對。小圈消失和死宣消失相差 0.08 秒內、人在圈旁且未同時倒地才配對。到期前後 0.15 秒內倒地列為疑似逾時。提早倒地另計。少人點名時保留缺項。',
 l:'北方朝上。數字圓點為救世之翼實際落點，虛線連到預定場標。台詞一放 3 → 4，台詞二、三放 4 → A → 2。以距場標中心 2.5 m 內作為復盤參考，非遊戲判定半徑。台詞三第一圈可跟雷偏移，另外標出。各輪統計僅計出完的整組白圈，列表保留部分紀錄。'
}
const arr=(n)=>n===1?[6,10]:[6,10,16]
const flag=(txt,cl='mid')=>'<span class="'+cl+'">'+txt+'</span>'
const count=(a,f)=>a.filter(f).length
const player=(o,i)=>i>=0&&i<o.jobs.length?auJob(o,i):'待確認'
const people=(o,li)=>li.length?li.map(i=>player(o,i)).join(''):'—'
const line=(k,v)=>'<div class="nlLine"><em>'+k+'</em><div>'+v+'</div></div>'
const mode=(kind,n)=>kind==='f'?['','一火','二火','三火','四火'][n]:kind==='b'?'第 '+n+' 波雷':'台詞'+['','一','二','三'][n]+' · '+names[kind]
const clean=(k,n,a)=>k==='b'?a.every(v=>!v.h.length):k==='d'?a.length===arr(n).length&&a.every(v=>v.status==='ok'):k==='l'?a.length===arr(n).length&&a.every(v=>v.delta!=null&&v.delta<=2.5):k==='f'?a[0].good:false
function scan(){
 if(cache===runs&&cachedRev===trimRevision)return
 cachedRev=trimRevision
 rows={k:[],b:[],f:[],d:[],l:[]}
 for(let o of runs.filter(x=>x.dragons)){
  let p=scoreNael(naelData(o),limitFor(o));if(!p)continue
  for(let v of p.keys)rows.k.push({o,p,v,n:v.n,ok:false})
  for(let [k,field] of Object.entries({b:'bolt',f:'fire',d:'doom',l:'light'})){
   for(let n=1;n<=4;n++){
    let a=p[field].filter(x=>x.n===n)
    if(a.length)rows[k].push({o,p,n,a,ok:clean(k,n,a)})
   }
  }
 }
 cache=runs
 rows.k.sort((a,b)=>b.v.rank-a.v.rank||b.v.list.length-a.v.list.length||a.o.i-b.o.i||a.v.t-b.v.t)
 let total=rows.d.flatMap(x=>x.a),co=rows.l.filter(x=>x.a.length===arr(x.n).length)
 let labels={k:rows.k.length+' 個提示',b:count(rows.b,x=>!x.ok)+' / '+rows.b.length+' 波有波及',f:count(rows.f,x=>x.ok)+' / '+rows.f.length+' 次符合',d:count(total,x=>x.status==='ok')+' / '+total.length+' 筆依序解除',l:count(co,x=>x.ok)+' / '+co.length+' 組全在標旁'}
 tabs.replaceChildren()
 for(let k in names){
  let b=btn(names[k],()=>{tab=k;wav.value='';check.checked=false;drawList()})
  b.dataset.view=k;b.innerHTML+='<span>'+labels[k]+'</span>';tabs.append(b)
 }
 $('nlSize').textContent=count(runs,x=>x.dragons)+' 場五龍　·　'+(storage?'已配對':'未配對')
 pul.replaceChildren(new Option('全部場次',''),...runs.filter(x=>x.dragons).map(o=>new Option(tag(o.i),o.i)))
}
function action(label,fn){
 return '<button data-do="'+(actions.push(fn)-1)+'">'+label+'</button>'
}
function jump(x,k,t,focus,cap,start=t-5000,stop=t+3000){
 return action(cap,async()=>{if(!await ensure(x.o.i))return;
  remember={cache,top:$('nlScroll').scrollTop,i:x.o.i,tab,pull:pul.value,wave:wav.value,issue:check.checked}
  lab.close();viewer();setRun(x.o.i,Math.max(0,t));if(focus>=0&&focus<num)windowNaelFocus(focus)
  squad.level=1;squadUpdate(false)
  if(!$('film').hidden)sideShow(true)
  A=Math.max(0,start);B=Math.min(run.duration,stop)
  assign('cueName',tag(x.o.i)+'　'+mode(k,x.n)+'　'+fmt(t,2));render()
 })
}
function windowNaelFocus(v){focus=v}
function mapWhite(x){
 const {p,a}=x,pts={A:0,'1':4,'2':5,'3':6,'4':7},scale=v=>102+v*4.55
 let s='<svg viewBox="0 0 204 204" role="img" aria-label="白圈落點與預定場標"><circle cx="102" cy="102" r="91" fill="#0a131c" stroke="#526377"/><path d="M11 102H193M102 11V193" stroke="#31414f"/><text x="102" y="12" text-anchor="middle" fill="#91aec6" font-size="12">N</text>'
 for(let [name,id] of Object.entries(pts)){
  let pt=p.way[id];if(!pt)continue
  let X=scale(pt[0]),Y=scale(pt[1])
  s+='<rect x="'+(X-10)+'" y="'+(Y-10)+'" width="20" height="20" rx="3" stroke="#8b9eac" fill="#243747"/><text x="'+(X+11)+'" y="'+(Y-9)+'" font-size="15" fill="#c7d9ed" text-anchor="start">'+name+'</text>'
 }
 for(let v of a){
  let X=scale(v.pt[0]),Y=scale(v.pt[1]),q=p.way[pts[v.mark]]
  if(q)s+='<path d="M'+X+' '+Y+' L'+scale(q[0])+' '+scale(q[1])+'" stroke="#eabb83" stroke-dasharray="3 3" stroke-width="1.5"/>'
  s+='<circle cx="'+X+'" cy="'+Y+'" r="9" fill="'+(v.delta==null?'#becddd':v.delta<=2.5?'#81e2d1':'#ffb692')+'"/><text x="'+X+'" y="'+(Y+5)+'" font-size="14" font-weight="700" text-anchor="middle" fill="#0b1721">'+(v.j+1)+'</text>'
 }
 return s+'</svg>'
}
function ffAtNael(o,a,k){
 const name=k==='b'?'雷光鏈':'火球'
 return o.loss.filter(d=>a.some(v=>v.h.includes(d.who)&&d.t>=v.t&&d.t-v.t<=1800)&&ffName(o,d)===name).map(d=>d.who)
}
function nlStats(k){
 if(k==='k')return ''
 let list=rows[k].filter(x=>pul.value===''||+pul.value===x.o.i)
 return '<div class="nlStats">'+Array.from({length:['d','l'].includes(k)?3:4},(_,i)=>{
  const n=i+1,full=v=>v.a.length===arr(n).length
  let g=list.filter(v=>v.n===n)
  let desc=k==='b'?'有波及':k==='f'?'名單符合':k==='d'?'全員依序解除':'全在標旁'
  let title=(k==='d'||k==='l')?'台詞'+['','一','二','三'][n]:mode(k,n)
  let total=k==='l'?count(g,full):g.length,good=count(g,v=>k==='b'?!v.ok:v.ok)
  return '<button data-round="'+n+'" aria-pressed="'+(+wav.value===n)+'">'+title+'　<b>'+(total?good+' / '+total:'—')+'</b><span>'+desc+'</span></button>'
 }).join('')+'</div>'
}
$('nlIntro').onclick=e=>{let b=e.target.closest('[data-round]');if(b){wav.value=wav.value===b.dataset.round?'':b.dataset.round;drawList()}}
function item(x,k){
 let {o,n,a,p,ok}=x,v=x.v||a[0],f=x.v?.kind||k
 let state=ok?flag(k==='b'?'未波及':k==='d'?'依序解除':k==='l'?'落在標旁':'符合','ok'):flag('需確認','no')
 let body='',controls='',title=mode(f,n)
 if(k==='k'){
  state='<time>'+fmt(v.t,2)+'</time>'
  body=line('自動提示',flag(v.reason,'no')+' '+people(o,v.list).replace(/^—$/,''))
  if(f==='b')body+=line('帶雷者',people(o,p.bolt.filter(t=>t.n===n&&t.h.length).map(t=>t.i))+'　<small>依爆點推估</small>')
  if(f==='f')body+=line('火球目標',player(o,v.focus===-1?-1:p.fire.find(m=>m.n===n).i))
  controls=jump(x,f,v.t-4500,v.focus,'前 4.5 秒',v.t-4500,v.t+2500)+jump(x,f,v.t,v.focus,'事件瞬間')+action('看明細',()=>{tab=f;pul.value=o.i;wav.value=n;check.checked=false;drawList()})
 }else if(k==='b'){
  for(let m of a){
   body+=line(fmt(m.t,2),player(o,m.i)+'　→　'+(m.h.length?people(o,m.h):flag('未波及','ok'))+(m.early?'　'+flag('提前結算','no'):''))
   controls+=jump(x,k,m.at??m.t-4800,m.i,'追蹤'+(m.i>=0?jobName(o.jobs[m.i]):'爆點'),m.at??m.t-5000,m.t+1800)
  }
  controls+=jump(x,k,v.t,v.i,'看爆點')
  if(a.length!==2)body+=line('紀錄',flag('只記到一道雷'))
 }else if(k==='f'){
  title+='　'+v.h.length+' / '+[0,8,1,7,8][n]+' 人'
  body=line('火球目標',player(o,v.i)+'　<time>'+fmt(v.t,2)+'</time>')+line('實際命中',people(o,v.h))
  if(n===3)body+=line('應留在外',player(o,p.fire.find(m=>m.n===2)?.i))
  if(!v.known)body+=line('資料不足','缺少完整名單或二火目標')
  else for(let [name,ids] of [['存活漏吃',v.miss],['已倒地',v.out],['額外吃到',v.extra],['連吃兩火',v.twice]])if(ids.length)body+=line(name,people(o,ids))
  controls=jump(x,k,v.t,v.i,'看判定')+jump(x,k,v.t-5000,v.i,'前 5 秒',v.t-5000,v.t+2200)
  if(n===3&&p.fire.find(m=>m.n===2)){const w=p.fire.find(m=>m.n===2);controls+=jump({...x,n:2},k,w.t,w.i,'核對二火')}
 }else if(k==='d'){
  for(let sec of arr(n)){
   let m=a.find(w=>w.sec===sec)
   if(!m){body+=line(sec+' 秒',flag(limitFor(o)<(o.dragons+[0,30000,68000,106000][n])?'無分界前結算':'未記到此點名'));continue}
   const st={ok:'第 '+(m.actual+1)+' 圈解除',expire:'到期附近倒地',dead:'提前倒地',swap:'圈序不符',unknown:'未確認'}[m.status]
   body+=line(sec+' 秒',player(o,m.i)+'　'+flag(st,m.status==='ok'?'ok':m.status==='dead'?'mid':'no')+'　<small>'+fmt(m.t,2)+(m.status==='ok'?'　餘 '+((m.due-m.t)/1000).toFixed(2)+' 秒':'')+'</small>')
   controls+=jump(x,k,Math.max(m.at,m.t-3300),m.i,'看 '+sec+' 秒',m.at-500,m.t+1600)
  }
  controls+=action('對照白圈',()=>{tab='l';pul.value=o.i;wav.value=n;check.checked=false;drawList()})
 }else{
  const complete=a.length===arr(n).length
  if(!complete)state=flag('未出完')
  body='<div class="nlMap">'+mapWhite(x)+'<div>'
  for(let m of a){
   let note=m.delta==null?'無場標':m.delta.toFixed(1)+' m'
   body+='<p>'+(m.j+1)+'　距 '+m.mark+' 標 '+flag(note,m.delta==null?'mid':m.delta<=2.5?'ok':'no')+(n===3&&m.j===0&&m.delta>2.5?' · 可偏移':'')+'<br><small>東西 '+m.pt[0].toFixed(1)+'　南北 '+m.pt[1].toFixed(1)+'</small></p>'
   controls+=jump(x,k,m.at,-1,'第 '+(m.j+1)+' 圈 '+fmt(m.at),m.at-2300,m.t+4100)
  }
  body+='</div></div>'
  for(let m of a)if(m.h.length)body+=line('第 '+(m.j+1)+' 圈命中',people(o,m.h))
 }
 if(f==='b'||f==='f'){
  let g=k==='k'?(f==='b'?p.bolt:p.fire).filter(m=>m.n===n):a
  let died=ffAtNael(o,g,f)
  if(died.length)body+=line('致死技',people(o,died)+'　<small>FFLogs · '+(f==='b'?'雷光鏈':'火球')+'</small>')
 }
 return '<article><header><b>'+tag(o.i)+'</b><strong>'+title+'</strong>'+state+markAfter(o,Math.max(...(a||[v]).map(y=>y.t)))+'</header>'+body+'<div class="nlBtns">'+controls+'</div></article>'
}
function drawList(scroll=0){
 for(let b of tabs.children)b.setAttribute('aria-pressed',b.dataset.view===tab)
 let w=wav.value
 wav.replaceChildren(new Option('全部輪次',''),...Array.from({length:['l','d'].includes(tab)?3:4},(_,i)=>new Option('第 '+(i+1)+' 輪',i+1)))
 wav.value=+w<wav.length?w:''
 check.parentElement.hidden=tab==='k';wav.hidden=tab==='k'
 const subset=rows[tab].filter(x=>(pul.value===''||+pul.value===x.o.i)&&(tab==='k'||(!wav.value||+wav.value===x.n)&&(!check.checked||!x.ok)))
 actions=[]
 $('nlIntro').innerHTML=nlStats(tab)+(pul.value!==''?scoreLine(runs[+pul.value])+'　':'')+subset.length+' 筆　'+hints[tab]+(tab==='l'?'　座標以場心為零，東、南為正。':'')
 out.innerHTML=subset.map(x=>item(x,tab)).join('')||'<p>目前沒有符合條件的紀錄。</p>'
 $('nlScroll').scrollTop=scroll
}
out.onclick=e=>{const b=e.target.closest('button[data-do]');if(b)actions[+b.dataset.do]()}
for(let c of [pul,wav,check])c.onchange=()=>drawList()
refreshNaelCut=()=>{const keep=pul.value;scan();pul.value=keep;drawList()}
function openNaelLab(here){
 play(false);scan();lab.showModal()
 if(here&&remember?.cache===cache&&remember.i===currentIndex){
  tab=remember.tab;pul.value=remember.pull;check.checked=remember.issue;drawList();wav.value=remember.wave;drawList(remember.top);return
 }
 tab='k';pul.value=here&&runs[currentIndex].dragons?currentIndex:'';wav.value='';check.checked=false;drawList()
}
$('openNaelLab').onclick=()=>openNaelLab(false)
$('nlHere').onclick=()=>openNaelLab(true)
}
;
let drawTwin=()=>{}
{
const lab=$('twinLab'),tabs=$('twTabs'),out=$('twRows'),pul=$('twPull'),wav=$('twWave'),issues=$('twIssue')
const names={important:'優先回看',wind:'旋風',fire:'火球',orb:'黑球',lava:'液體地獄',tank:'死刑',cleave:'順劈'}
const hints={
 important:'列出觸發旋風、黑球異常、前段分攤名單差異、後段不足五人或受擊後倒地、液體地獄波及多人、死刑未見防護及非坦順劈。其餘差異可到各分頁查看。點「看明細」可核對同場判定，提示不等於失誤次數。',
 wind:'依旋風落地與觸發位置找直接踩到者及波及對象。放風者是依落點附近的移動軌跡推估，重疊時保留未知。',
 fire:'前兩顆按原五人名單。後段至少五人達標，主坦和單純帶火者可自由參加。帶火者兼中火球時要回團。達標仍可能倒地。',
 orb:'每組由紫圈點名配對實際爆炸。核對接球者、拘束器狀態、同球多人受擊、全場爆炸與旋風先後。圈號按拘束器生成順序及最近位置推估，不評雙球左右順位。轉場取消的球不計。',
 lava:'連續五次落火視為一組。檢查是否有同一灘命中多人，用命中次數最多且至少三次的角色推估帶火者。落點圖以場心為準，北方朝上。未出完的組別另列。',
 tank:'個減或自盾依死刑判定瞬間的狀態統計。僅有外援或團減會另外顯示，點「減傷詳情」檢查施放時間。',
 cleave:'垂直下落按命中人數分列，雙坦同吃和命中非坦分開提示。'
}
let picked='important',rows={},memo,actions=[],saved,revision=-1,assignments={}
const role=(o,type)=>{const list=o.jobs.filter((j,i)=>o.strip.roles[i]===type)
 let pref=assignments[type]??(type==='H'?'SCH':'SMN')
 return list.includes(pref)?o.jobs.indexOf(pref):-1}
roleFor=role
const badge=(o,i)=>i>=0?auJob(o,i):'待確認'
const icons=(o,is)=>is.length?is.map(j=>badge(o,j)).join(''):'—'
const line=(s,v)=>'<div class="nlLine"><em>'+s+'</em><div>'+v+'</div></div>'
const button=(s,cb)=>'<button data-op="'+(actions.push(cb)-1)+'">'+s+'</button>'
function recalc(){
 if(memo===runs&&revision===trimRevision)return
 if(memo!==runs){
  pul.replaceChildren(new Option('全部場次',''),...runs.map(o=>new Option(tag(o.i),o.i)))
  saved=null;assignments={};resetFire()
 }
 memo=runs;revision=trimRevision
 rows=Object.fromEntries(Object.keys(names).map(k=>[k,[]]))
 for(let o of runs){
  let p=p1Score(o,limitFor(o),role(o,'H'),role(o,'D'))
  for(let [k,list] of Object.entries(p))for(let v of list){
   const x={o,k,v,skip:k==='lava'&&v.g.length!==5||k==='orb'&&!v.complete||k==='fire'&&!v.known}
   rows[k].push(x)
   if(k==='fire'?v.review:!v.ok&&!v.quiet&&(k==='wind'||k==='orb'||k==='lava'&&v.h.length>=2||k==='tank'&&!v.guard.length||k==='cleave'&&v.rank>1))rows.important.push(x)
  }
 }
 rows.important.sort((a,b)=>b.v.rank-a.v.rank||a.o.i-b.o.i||a.v.t-b.v.t)
 tabs.replaceChildren()
 for(let k in names){
  const list=rows[k].filter(x=>!x.skip),n=list.length,ok=list.filter(x=>x.v.ok).length
  let s=k==='important'?rows.important.length+' 個提示':k==='wind'?(n-ok)+' / '+n+' 波觸發':k==='lava'?(n-ok)+' / '+n+' 組波及':k==='tank'?ok+' / '+n+' 有個減':k==='cleave'?list.filter(x=>x.v.h.some(i=>x.o.strip.roles[i]!=='T')).length+' 次非坦':ok+' / '+n+' 符合'
  if(k==='fire')s=rows.fire.filter(x=>x.v.review).length+' 顆需確認'
  let b=btn(names[k],()=>{picked=k;wav.value='';issues.checked=false;resetFire();drawTwin()})
  b.dataset.type=k;b.innerHTML+='<span>'+s+'</span>';tabs.append(b)
 }
 $('twSize').textContent=runs.length+' 場 · '+(storage?'已配對':'未配對')
}
function replay(x,time,label,who=x.v.focus){
 return button(label,async()=>{if(!await ensure(x.o.i))return;
  saved={top:$('twScroll').scrollTop,i:x.o.i,tab:picked,pull:pul.value,n:wav.value,issue:issues.checked}
  lab.close();viewer();setRun(x.o.i,Math.max(0,time));if(who>=0&&who<num)focus=who
  squad.level=1;squadUpdate(false);if(!$('film').hidden)sideShow(true)
  A=Math.max(0,Math.min(time,x.v.t-5000));B=Math.min(run.duration,Math.max(x.v.end||0,x.v.t,time)+2500)
  assign('cueName',tag(x.o.i)+'　'+names[x.k]+' '+x.v.n+'　'+fmt(time,2));render()
 })
}
function lavaMap(a){
 const v=x=>100+x*4
 return '<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="85" stroke="#598193" fill="#101a25"/><path d="M15 100H185M100 15V185" stroke="#344753"/><text x="100" y="13" font-size="14" fill="#a3bdcf">N</text><polyline fill="none" stroke="#e69259" points="'+a.map(e=>v(e[4])+','+v(e[5])).join(' ')+'"/>'+a.map((e,i)=>'<circle cx="'+v(e[4])+'" cy="'+v(e[5])+'" r="8" fill="'+(e[3].length>1?'#ff8c77':'#ffd497')+'"/><text x="'+v(e[4])+'" y="'+(v(e[5])+5)+'" font-size="13" text-anchor="middle">'+(i+1)+'</text>').join('')+'</svg>'
}
function card(x){
 let {o,k,v,skip}=x,body='',extra='',summary=picked==='important',note=v.title
 const jobs=a=>icons(o,a),who=i=>badge(o,i)
 if(k==='wind'){
  for(let w of v.triggers)body+=line('直接觸發',who(w.who)+'　'+(w.who<0||w.owner<0?'來源待確認':w.who===w.owner?'疑似自踩':'疑似踩到 '+who(w.owner)+' 的旋風'))+line('受到波及',jobs(w.splash))
  if(!v.triggers.length)body+=line('記錄到',v.marks+' 個旋風落點')
  if(!summary)body+=line('讀條結束',fmt(v.ct,3))
  if(!v.ok)extra+=replay(x,v.ct-1600,'看放風')
 }
 if(k==='fire'){
  note=fireTitle(x)
  body+=line('火球目標',who(v.i)+'　'+v.h.length+' 人分攤')+line('實際分攤',jobs(v.h))
  if(v.early){
   for(let [a,b] of [['存活未進',v.miss],['已倒地',v.out],['額外進入',v.extra]])if(b.length)body+=line(a,jobs(b))
  }else if(v.dual)body+=line('兼點名',who(v.carrier)+'　液體地獄與火球')
  if(v.near)extra+=replay(x,v.near-500,'看五連火',v.carrier)
 }
 if(k==='orb'){
  body+=line('紫圈點名',jobs(v.names))
  for(let m of v.traps)body+=line(fmt(m.t,2),jobs(m.h)+'　'+(m.spot?m.spot+' 號附近':'無位置')+'　'+(m.inside.length?'有拘束器 '+jobs(m.inside):'未見拘束器'))
  if(v.no.length)body+=line('未見拘束器',jobs(v.no))
  if(v.early.length)body+=line('提前進圈',jobs(v.early))
  if(v.big)body+=line('全場爆炸',jobs(v.big))
  extra+=replay(x,v.start,'看點名')
  if(v.tw)extra+=replay(x,v.tw-1500,'看旋風判定')
 }
 if(k==='lava'){
  body+=line('推估帶火',who(v.i)+'　共 '+v.g.length+' 灘')
  if(!summary)body+='<div class="nlMap">'+lavaMap(v.g)+'<div>'+v.g.map((e,j)=>line('第 '+(j+1)+' 灘',jobs(e[3]))).join('')+'</div></div>'
  else body+=line('多人命中',jobs(v.h))
  extra+=replay(x,v.start-700,'看第一灘')
 }
 if(k==='tank'){
  body+=line('承傷',who(v.focus)+'　'+numStr(v.p.value))+line('防護',badgeList(v.guard,true))
  if(v.next)body+=line('後續順劈',jobs(v.next))
 }
 if(k==='cleave')body+=line('受擊隊員',jobs(v.h))
 if(k==='fire'||k==='tank')extra+=button('減傷詳情',()=>{lab.close();openAudit(k==='tank'?'tank':'aoe',o.audit.damage.find(a=>a.time===v.t&&a.id===(k==='tank'?9897:9900)),o.i)})
 const aid={wind:'旋風',fire:'火球',lava:'液體地獄',tank:'死刑',cleave:'垂直下落'}[k]
 const died=o.loss.filter(d=>d.t>=v.t&&d.t<=(v.end||v.t)+1800&&(k==='orb'?/魔力爆散|黑球/.test(ffName(o,d)):ffName(o,d)===aid))
 if(died.length)body+=line('致死技',jobs(died.map(d=>d.who))+'　<small>FFLogs · '+html(ffName(o,died[0]))+'</small>')
 let controls=replay(x,v.t-4200,'前 4.2 秒')+replay(x,v.t,'判定瞬間')+extra
 if(summary)controls+=button('看明細',()=>{resetFire();picked=k;pul.value=o.i;issues.checked=false;drawTwin();wav.value=v.n;drawTwin()})
 const tone=k==='fire'&&v.review?'no':skip?'mid':v.ok?'ok':'no'
 return '<article><header><b>'+tag(o.i)+'</b><strong>'+names[k]+' · '+v.n+'</strong><time>'+fmt(v.t,2)+'</time>'+markAfter(o,v.t)+'</header><div class="twTitle '+tone+'">'+note+(skip?' · 不計入分母':'')+'</div>'+body+'<div class="nlBtns">'+controls+'</div></article>'
}
function inputRole(text,type){
 const jobs=[...new Set(runs.flatMap(o=>o.jobs.filter((j,i)=>o.strip.roles[i]===type)))]
 const l=document.createElement('label');l.textContent=text+' '
 const s=document.createElement('select');s.replaceChildren(new Option('未指定',''),...jobs.map(j=>new Option(jobName(j),j)))
 s.value=assignments[type]??(type==='H'?'SCH':'SMN')
 s.onchange=()=>{assignments[type]=s.value;revision=-1;drawTwin()};l.append(s);return l
}
let fireGroup='late',fireFilter='',fireJob='',fireKey='',fireFrame=2,fireRun=null,fireCache=null
function resetFire(){fireGroup='late';fireFilter='';fireJob='';fireKey='';fireFrame=2}
function fireTitle({v}){
 return v.title+(v.fallen.length?' · '+v.fallen.length+' 人倒地':'')
}
const fireID=x=>x.o.i+'-'+x.v.t
const hasJob=(x,ids)=>!fireJob||ids.some(i=>x.o.jobs[i]===fireJob)
const fireFacts={
 shortage:['不足五人',x=>!x.v.met],
 both:['兼中火球',x=>x.v.dual&&hasJob(x,[x.v.i])],
 hurt:['受擊後倒地',x=>x.v.fallen.length&&hasJob(x,x.v.fallen.map(d=>d.who))],
 miss:['存活未吃到',x=>x.v.miss.length&&hasJob(x,x.v.miss)],
 down:['判定前已倒地',x=>x.v.out.length&&hasJob(x,x.v.out)],
 mt:['主坦有分攤',x=>x.v.h.includes(x.v.mt)&&hasJob(x,[x.v.mt])],
 bait:['單純帶火有分攤',x=>!x.v.dual&&x.v.h.includes(x.v.carrier)&&hasJob(x,[x.v.carrier])],
 in:['參與分攤',x=>hasJob(x,x.v.h)],
 mark:['火球點名',x=>hasJob(x,[x.v.i])]
}
const prior=x=>x.v.early
function fireSwitch(label,fn,on){
 const b=btn(label,fn);b.setAttribute('aria-pressed',on?'true':'false');return b
}
function handleFireChange(){fireKey='';fireFrame=2;drawTwin()}
function drawFire(scroll){
 const intro=$('twIntro')
 intro.replaceChildren()
 const groups=document.createElement('div');groups.className='fbBar'
 if(wav.value!=='')fireGroup=Number(wav.value)<=2?'early':'late'
 const choices=rows.fire.filter(x=>(pul.value===''||x.o.i===+pul.value)&&(!wav.value||x.v.n===+wav.value))
 for(const [key,title] of [['early','前兩顆'],['late','P1-3 火球']]){
  groups.append(fireSwitch(title,()=>{fireGroup=key;wav.value='';issues.checked=false;fireFilter='';handleFireChange()},fireGroup===key))
 }
 const late=fireGroup==='late'
 const base=choices.filter(x=>prior(x)!==late)
 const facts=document.createElement('div');facts.className='fbBar fbSub'
 const percent=(a,f)=>a.filter(f).length+' / '+a.length
 if(!late){
  groups.append(inputRole('H2','H'),inputRole('D3','D'))
  facts.append('雙坦與 H2 留外，點名 H2 時改由 D3 留外。')
 }else{
  facts.append('至少五人達標。主坦和單純帶火者可自由分攤。帶火者兼中火球時要回團。')
 }
 const jSelect=document.createElement('select')
 jSelect.setAttribute('aria-label','火球職業篩選')
 const tokens=[...new Set(runs.flatMap(o=>o.jobs))]
 jSelect.replaceChildren(new Option('全部職業',''),...tokens.map(j=>new Option(jobName(j),j)))
 jSelect.value=fireJob
 jSelect.onchange=()=>{fireJob=jSelect.value;handleFireChange()}
 const eventSelect=document.createElement('select')
 eventSelect.setAttribute('aria-label','火球事件篩選')
 eventSelect.add(new Option('全部事件',''))
 for(const [key,[desc,match]] of Object.entries(fireFacts)){
  if(!late&&['mt','bait','both'].includes(key))continue
  eventSelect.add(new Option(desc+' · '+base.filter(match).length,key))
 }
 if(!Array.from(eventSelect.options).some(o=>o.value===fireFilter))fireFilter=''
 eventSelect.value=fireFilter
 eventSelect.onchange=()=>{fireFilter=eventSelect.value;handleFireChange()}
 groups.append(jSelect,eventSelect)
 const metrics=document.createElement('div');metrics.className='fbStats'
 const known=base.filter(x=>x.v.roster)
 const panels=late?[
  ['達五人門檻',percent(base,x=>x.v.met),'shortage','查看不足五人的事件'],
  ['存活建議成員全到',percent(known,x=>!x.v.miss.length),'miss','查看有存活成員沒吃到的事件'],
  ['受擊後無人倒地',percent(base,x=>!x.v.fallen.length),'hurt','查看受擊後有人倒地的事件'],
  ['帶火兼點名',base.filter(x=>x.v.dual).length+' 顆','both','查看兼點名']]:
  [['五人名單符合',percent(known,x=>x.v.ok)],['有人倒地',base.filter(x=>x.v.fallen.length).length+' 顆','hurt','查看有人倒地的事件']]
 for(const [label,value,key,tip] of panels){
  const tile=document.createElement('div');tile.innerHTML='<span>'+label+'</span><strong>'+value+'</strong>'
  metrics.append(tile)
 }
 const list=base.filter(x=>(!issues.checked||x.v.review)&&(!fireFilter||fireFacts[fireFilter][1](x))&&(!fireJob||x.o.jobs.includes(fireJob)))
 list.sort((a,b)=>Number(b.v.met&&!!b.v.fallen.length)-Number(a.v.met&&!!a.v.fallen.length)||Number(!!b.v.fallen.length)-Number(!!a.v.fallen.length)||Number(b.v.review)-Number(a.v.review)||Number(b.v.dual)-Number(a.v.dual)||a.o.i-b.o.i||a.v.t-b.v.t)
 const status=document.createElement('small')
 status.textContent='顯示 '+list.length+' 顆'+(pul.value!==''?'　·　'+scoreLine(runs[+pul.value]):'')+'　｜　統計依場次與輪次計算。倒地指受擊後 1.8 秒內，致死技另查 FFLogs。'
 intro.append(groups,facts,metrics,status)
 out.innerHTML='<div id="fbList"></div><div id="fbBody"></div>'
 if(!list.length){$('fbBody').textContent='沒有符合的火球，請更改輪次或篩選條件。';return}
 const ul=$('fbList')
 const pick=(x,reset)=>{
  if(reset)fireFrame=2
  fireKey=fireID(x)
  Array.from(ul.children).forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===fireKey?'true':'false'))
  actions=[];fireShow(x)
 }
 for(const x of list){
  const {o,v}=x,b=btn('',()=>pick(x,true))
  b.dataset.id=fireID(x)
  b.innerHTML='<b>'+tag(o.i)+' · 第 '+v.n+' 顆</b><time>'+fmt(v.t,2)+'</time><span class="fbLabel '+(v.review?'warn':'')+'">'+badge(o,v.i)+' '+v.h.length+' 人'+(v.dual?' · 兼點名':'')+(v.fallen.length?' · '+v.fallen.length+' 倒地':v.review?' · 需確認':'')+'</span>'
  ul.append(b)
 }
 const choice=list.find(x=>fireID(x)===fireKey)||list[0]
 pick(choice,false)
 const hot=ul.querySelector('[aria-pressed=true]')
 ul.scrollTop=hot.offsetTop-ul.children[0].offsetTop;ul.scrollLeft=hot.offsetLeft-ul.children[0].offsetLeft
 $('twScroll').scrollTop=scroll
}
function fireMap(o,v,pts,living){
 const scale=n=>180+n*7.4
 const bubble=(pt,r,fill,stroke='none')=>'<circle cx="'+scale(pt[0])+'" cy="'+scale(pt[1])+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.8"/>'
 const boss=pts[o.jobs.length]
 let a='<svg viewBox="0 0 360 360" role="img" aria-label="北方朝上的火球位置圖"><circle cx="180" cy="180" r="153" fill="#09131e" stroke="#456075"/><path d="M27 180H333 M180 27V333" stroke="#263747"/><text x="180" y="19" text-anchor="middle" font-size="15" fill="#b2c7dc">N</text>'
 if(boss)a+=bubble(boss,17,'#263c50')+'<text x="'+scale(boss[0])+'" y="'+(scale(boss[1])+5)+'" fill="#b6cedf" font-size="15" text-anchor="middle">王</text>'
 const ids=living.slice().sort((a,b)=>pts[a][0]-pts[b][0])
 let tags=''
 for(const side of [0,1]){
  const mid=Math.ceil(ids.length/2)
  const group=(side?ids.slice(mid):ids.slice(0,mid)).sort((a,b)=>pts[a][1]-pts[b][1])
  group.forEach((i,k)=>{
   const pt=pts[i],X=side?339:21,Y=180+(k-(group.length-1)/2)*65
   const color=i===v.i?'#ffcb77':colors[o.strip.roles[i]]||'#eee'
   a+='<path d="M'+X+' '+Y+' L'+scale(pt[0])+' '+scale(pt[1])+'" stroke="'+color+'" stroke-width="1.25" opacity=".62"/>'
   const job=jobImages[o.jobs[i].replace(/\d+$/,'')]
   tags+=bubble(pt,4.25,color,'#061421')+'<g><title>'+html(jobName(o.jobs[i]))+'</title><rect width="34" height="34" rx="6" x="'+(X-17)+'" y="'+(Y-17)+'" fill="#0c1926" stroke="'+color+'" stroke-width="1.8"/>'+(job?'<image x="'+(X-15)+'" y="'+(Y-15)+'" width="30" height="30" href="'+job.src+'"/>':'<text x="'+X+'" y="'+Y+'" fill="white">'+(i+1)+'</text>')+'</g>'
  })
 }
 return a+tags+(pts[v.i]?bubble(pts[v.i],8.5,'none','#ffd283'):'')+'</svg>'
}
function fireShow(x){
 const {o,v}=x,who=i=>badge(o,i),panel=$('fbBody')
 if(fireCache!==o){fireRun=getRun(o.i);fireCache=o}
 const moment=Math.max(0,v.t-2000+fireFrame*1000),xy=fireRun.units.map(u=>u.path.findLast(p=>p[0]<=moment)?.slice(1,3))
 const target=xy[v.i],alive=(i,at)=>!o.strip.life[i]?.findLast(p=>p[0]<=at)?.[1]
 const dist=i=>!target||!xy[i]||!alive(i,moment)?'—':Math.hypot(target[0]-xy[i][0],target[1]-xy[i][1]).toFixed(1)
 const all=o.jobs.map((_,i)=>i),live=all.filter(i=>xy[i]&&alive(i,moment))
 const ff=v.fallen.filter(d=>ffName(o,d)==='火球').map(d=>d.who)
 const status=i=>{
  if(!alive(i,v.t))return '已倒地'
  if(v.h.includes(i))return v.early&&v.extra.includes(i)?'額外分攤':'有分攤'
  if(!v.early&&v.optional.includes(i))return '可留外'
  if(v.early&&v.known&&!v.want.includes(i))return '留外'
  return '未吃到'
 }
 const tb=all.map(i=>{
  const m=v.audit?.info.find(a=>a.i===i),fallen=v.fallen.find(d=>d.who===i)
  const note=ff.includes(i)?'火球致死':fallen?'判定後倒地':status(i)
  const role=i===v.i?(v.dual?'火球＋帶火':'火球'):i===v.mt?'主坦':i===v.carrier?'帶火':''
  return '<tr class="'+(fireJob===o.jobs[i]?'sel':'')+'"><td>'+who(i)+' '+role+'</td><td>'+dist(i)+'</td><td>'+(m?numStr(m.hp):'—')+'</td><td>'+(m?numStr(m.value):'—')+'</td><td class="'+(fallen?'warn':v.h.includes(i)?'good':'')+'">'+note+'</td></tr>'
 }).join('')
 let desc=v.early?(v.known?line('約定名單',icons(o,v.want)):line('名單','請指定 H2 與 D3')):line('推估分工','主坦 '+who(v.mt)+'　液體地獄 '+who(v.carrier)+(v.dual?'　兼中火球':''))
 if(!v.early&&v.interval!=null)desc+=line('第五灘後',(v.interval/1000).toFixed(2)+' 秒判定')
 if(!v.early&&v.roster)desc+=line('建議參與',icons(o,v.want))
 desc+=line('實際分攤',icons(o,v.h.slice().sort((a,b)=>a-b)))
 if(!v.early&&!v.roster)desc+=line('分工待確認','只計人數與倒地')
 if(v.miss.length)desc+=line('存活未吃到',icons(o,v.miss))
 if(v.out.length)desc+=line('判定前倒地',icons(o,v.out))
 if(v.extra.length)desc+=line('額外分攤',icons(o,v.extra))
 if(v.fallen.length)desc+=line('倒地紀錄',v.fallen.map(d=>who(d.who)+' '+html(ffName(o,d)||'致死技待確認')).join('　'))
 const note=v.fallen.length&&v.met?'人數已達標，請核對下方血量、傷害與減傷。':v.dual?'先看第五灘與回團路線，再看隊友集合位置。':!v.met?'先核對隊友是否已倒地，再檢查集合位置。':''
 let buttons=replay(x,v.t-4200,'回看前 4.2 秒')+replay(x,v.t,'判定瞬間')
 if(v.near)buttons+=replay(x,v.near-500,'看五連火',v.carrier)
 if(v.audit)buttons+=button('減傷詳情',()=>openAudit('aoe',v.audit,o.i))
 panel.innerHTML='<div class="fbHead"><b>'+tag(o.i)+'　火球 '+v.n+'　'+fmt(v.t,2)+'</b>'+markAfter(o,v.t)+'<strong class="'+(v.review?'warn':'good')+'">'+v.h.length+' 人分攤 · '+fireTitle(x)+'</strong></div>'+
 '<div class="fbGrid"><div class="fbMap">'+fireMap(o,v,xy,live)+'<div id="fbFrame"></div><small>金圈是火球目標。線條連到職業圖示，距離依快照估計。</small></div><div class="fbInfo">'+desc+
 '<table><thead><tr><th>職業</th><th>距離 m</th><th>判定 HP</th><th>傷害</th><th>結果</th></tr></thead><tbody>'+tb+'</tbody></table><small>距離隨快照切換，血量、傷害及結果固定在判定時。</small></div></div>'+
 (note?'<div class="fbNote">'+note+'</div>':'')+'<div class="fbControls">'+buttons+'</div>'
 ;['前 2 秒','前 1 秒','判定瞬間'].forEach((s,i)=>$('fbFrame').append(fireSwitch(s,()=>{fireFrame=i;actions=[];fireShow(x)},i===fireFrame)))
}

drawTwin=function(scroll=0){
 recalc();actions=[]
 for(let b of tabs.children)b.setAttribute('aria-pressed',b.dataset.type===picked)
 lab.classList.toggle('isFire',picked==='fire')
 let max=Math.max(0,...rows[picked].map(x=>x.v.n)),was=wav.value
 wav.replaceChildren(new Option('全部輪次',''),...Array.from({length:max},(_,j)=>new Option('第 '+(j+1)+' 次',j+1)))
 wav.value=+was<=max?was:''
 $('twOnly').hidden=wav.hidden=picked==='important'
 if(picked==='fire'){
  drawFire(scroll);return
 }
 const list=rows[picked].filter(x=>(pul.value===''||x.o.i===+pul.value)&&(picked==='important'||(!wav.value||x.v.n===+wav.value)&&(!issues.checked||!x.v.ok)))
 const intro=$('twIntro');intro.textContent=list.length+' 筆　'+(pul.value!==''?scoreLine(runs[+pul.value])+'　':'')+hints[picked]
 out.innerHTML=list.map(card).join('')||'<p>目前沒有符合條件的紀錄。</p>'
 $('twScroll').scrollTop=scroll
}
out.onclick=e=>{const b=e.target.closest('button[data-op]');if(b)actions[+b.dataset.op]()}
for(let f of [pul,wav,issues])f.onchange=()=>drawTwin()
function openTwin(back){
 play(false);recalc();lab.showModal()
 let restore=back&&saved&&saved.i===currentIndex
 if(!restore)resetFire()
 picked=restore?saved.tab:'important';pul.value=restore?saved.pull:back?currentIndex:'';issues.checked=restore?saved.issue:false
 wav.value='';drawTwin()
 if(restore){wav.value=saved.n;drawTwin(saved.top)}
}
$('quickFire').onclick=()=>{openTwin(false);picked='fire';fireGroup='late';drawTwin()}
$('openTwin').onclick=()=>openTwin(false)
$('twHere').onclick=()=>openTwin(true)
}

let session
const loading=new Map()
let newest=0
async function ensure(i){
 const version=++newest
 if(storage[i])return true
 try{
  if(!loading.has(i))loading.set(i,session.fetchRun(i))
  const r=await loading.get(i)
  r.offset=runs[i].offset
  storage[i]=r
  return version===newest
 }catch(e){
  alert('無法取得這場站位，請檢查網路或重新開啟復盤。')
  return false
 }finally{loading.delete(i)}
}
// Called only by the authenticated same-origin review page. No URL data or message listener.
window.mountPosition=async data=>{
 if(session)throw Error('已載入')
 session=data
 loadRuns(data.index,[])
 if(data.no){
   const i=runs.findIndex(o=>o.no===data.no)
   if(i>=0&&await ensure(i)){
     setRun(i,Math.max(0,(data.at||0)+links.get(i).offset));viewer()
     if(videoID())ytOpen()
   }
 }
}
if(window===parent)document.querySelector('main').textContent='請從固定團的完整復盤開啟站位。'

Promise.allSettled(Object.values(jobImages).map(im=>im.decode())).then(()=>{if(run)render()})
new ResizeObserver(()=>{render();if(follow)scrollActive()}).observe($('field'))
