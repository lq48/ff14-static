// brotli-dec-wasm 2.3.2, local distribution under vendor/brotli.
import init, {BrotliDecStream} from './vendor/brotli/brotli_dec_wasm.js';
self.onmessage=async ({data})=>{
 try{await init();await decodeFile(data)}
 catch(e){postMessage({error:e.message||'無法解析紀錄'})}
}
// v29: work in bounded blocks. Preserve partial records across decompressor chunks.
function makeReader(onPull){
function p1Extract(r){
 const first=r.p2||r.duration
 return {life:r.units.slice(0,-2).map(u=>u.life),roles:r.units.slice(0,-2).map(u=>u.role),links:r.zones.filter(z=>z.type==='link'&&z.t<first).map(z=>[z.t,...z.path[0].slice(1,3)]),icons:r.icons.filter(m=>m.icon===118&&m.t<first).map(m=>[m.t,m.who]),buff:r.status.filter(s=>s.sid===344||s.sid===1434).map(s=>[s.who,s.sid,s.t,s.end??r.duration]),events:r.actions.filter(a=>a.end<first&&!a.cut&&[9895,9896,9897,9898,9899,9900,9901,9902,9903,9904].includes(a.aid)).map(a=>[a.end,a.aid,a.target,a.hits,a.x,a.z])}
}

 let foeBuffs,trace,initial,tail=new Uint8Array(),hz,epoch,now=0,r=null,actors=new Map,party=[],way={},ids,casts,slots,zone,objects,lines,count=0
 const four=t=>t.charCodeAt(0)+256*t.charCodeAt(1)+65536*t.charCodeAt(2)+16777216*t.charCodeAt(3)
 const tags=Object.fromEntries('FRAM MOVE ACT+ ACT- COM+ DIRU WAY+ WAY- CST+ CST! CST- ICON TETH STA+ STA- DIE+ DIE- EVTS NYEL ATG+ ATG- ZONE'.split(' ').concat(['PAR ','HP  ']).map(t=>[four(t),t]))
 const jobs='- GLA PGL MRD LNC ARC CNJ THM CRP BSM ARM GSM LTW WVR ALC CUL MIN BTN FSH PLD MNK WAR DRG BRD WHM BLM ACN SMN SCH ROG NIN MCH DRK AST SAM RDM BLU GNB DNC RPR SGE VPR PCT'.split(' ')
 const role=j=>[1,3,19,21,32,37].includes(j)?'T':[6,24,28,33,40].includes(j)?'H':'D'
 const jobSort=[32,19,21,37,33,28,40,24,20,22,30,34,39,41,38,23,31,27,25,35,42]
 const zoneTypes={0x1e8910:'twister',0x1e88fe:'hell',0x1e88ff:'link',0x1e91d4:'cleanse',0x1e91c1:'nova',0x1fe0:'orb',0x1fe3:'火',0x1fe4:'冰',0x1fe5:'雷',0x1fe6:'暗',0x1fe7:'光'}
 const rnd=v=>Math.round(v*100)/100,point=(a,t)=>[t,rnd(a.x),rnd(a.z),Math.round(a.rot*1000)/1000]
 function addPoint(unit,a,dt){
  const path=unit.path,prev=path.at(-1),row=point(a,dt)
  if(prev&&row[1]===prev[1]&&row[2]===prev[2]&&row[3]===prev[3])return
  if(prev&&path.length>1&&Math.floor(prev[0]/40)===Math.floor(dt/40))path[path.length-1]=row
  else path.push(row)
 }
 // Capture status slots before combat as well as during each pull.
 function partyStart(players){
  r.partyFX=players.map(()=>[])
  r.partyCast=players.map(()=>[])
  for(let i=0;i<players.length;i++){
   const a=actors.get(players[i])
   for(let o of a._buffs?.values()||[])if(!o.until||o.until>now)startBuff(o,i,0)
   if(a._read && a._read.time+a._read.full>now)startRead(a._read,i)
  }
 }
 function startBuff(o,i,at){
  o.row=[at,null,o.sid,o.until?o.until-r.offset:0,o.extra,ids.indexOf(o.from)]
  r.partyFX[i].push(o.row)
 }
 function startRead(o,i){
  o.row=[o.time-r.offset,null,o.aid,o.full,ids.indexOf(o.target),null]
  r.partyCast[i].push(o.row)
 }
 function partyFinish(){
  for(let id of ids){
   const a=actors.get(id)
   for(let o of a?._buffs?.values()||[])o.row=null
   if(a?._read)a._read.row=null
  }
 }
 function start(id){
  let players=[...new Set(party.slice(0,8))].filter(x=>actors.has(x)&&x&&actors.get(x).oid===0)
  if(!players.length)return
  players.sort((a,b)=>jobSort.indexOf(actors.get(a).job)-jobSort.indexOf(actors.get(b).job))
  const nael=[...actors.values()].findLast(a=>a.oid===0x1fe1)
  ids=[...players,id,nael?.id||-1]
  const used={}
  r={offset:now,way:{...way},units:ids.map((x,i)=>{
   const a=actors.get(x)||{x:0,z:0,rot:0,hp:[0,0]},job=jobs[a.job]||'?',roleName=role(a.job)
   let label=job
   if(i>=players.length)label=i===players.length?'雙塔':'奈爾'
   else if(players.filter(v=>actors.get(v).job===a.job).length>1)label=job+(used[job]=(used[job]||0)+1)
   if(actors.has(x))a.track=i
   return {job,label,role:i<players.length?roleName:'B',me:x===party[0],path:[point(a,0)],hp:[[0,...a.hp]],life:[]}
  }),actions:[],zones:[],icons:[],status:[],tethers:[],yells:[],deaths:[],p2:0,nael:0,dragons:0,dive:0}
  trace=players.map(x=>[[0,actors.get(x).x,actors.get(x).z]])
  r.enemyFx=[];r.used=[];r.strikes=[];foeBuffs=new Map;r.feed=[];partyStart(players)
  casts=new Map;slots=new Map;objects=new Map;lines=new Map
 }
 function inspectPull(){
  const size=r.partyFX.length,mit=[74,77,82,746,747,810,811,1175,1179,1191,1856,3255],bar=[297,1178,1362,1918,2607,2608,2609,2612,3892],group=[299,317,849,1176,1894,2618,196],ext=[2619,3890]
  const buff={7396:1185,7436:1221,16552:1878,16196:1822,16011:1825,25801:2703,37023:3887,37026:3889,16192:1821}
  const uses={17:74,22:77,3542:1856,7531:1191,3634:746,3636:747,7393:1178,3540:1362,24292:2609,24298:2618,7385:1176,188:299,7535:1193}
  const overlap=(x,t)=>x[0]<=t&&(x[1]===null||t<x[1])&&(!x[3]||x[3]>t)
  const at=(i,t)=>r.partyFX[i].filter(v=>overlap(v,t)).map(v=>v[2])
  const raid=[]
  for(const [time,src,act,target,hit] of r.used){
   let id=buff[act]
   if(!id)continue
   let rows=[]
   if(id===1221){
    for(let [a,b,y,d,owner,oid]of r.enemyFx)if((oid===8159||oid===8161)&&y===id&&owner===src&&a>=time-100&&a<=time+3000)rows.push([oid===8159?size:size+1,a,Math.min(b??Infinity,d>0?d:Infinity,r.duration)])
   }else{
    r.partyFX.forEach((arr,i)=>{
     let x=arr.find(x=>(x[2]===id||id===1821&&x[2]===2105)&&x[5]===src&&x[0]>=time-100&&x[0]<=time+3500)
     if(x)rows.push([i,x[0],Math.min(x[1]??Infinity,x[3]||Infinity,r.duration)])
    })
   }
   raid.push({time,src,id,rows})
  }
  const near=r.used.filter(a=>uses[a[2]]).map(([time,src,act,to,hit])=>[time,src,uses[act],hit])
  const pos=(i,t)=>r.units[i].path.findLast(p=>p[0]<=t)
  const damage=[]
  for(let [time,id,oid,targets,enemy] of r.strikes){
   if(![9897,9910,9900,9912,9917,9904,9920].includes(id))continue
   let pre=near.filter(x=>x[0]<=time&&x[0]>=time-30000)
   let info=targets.map(([i,value,kind,type])=>{
    const unit=r.units[i],hp=unit.hp.findLast(x=>x[0]<=time),active=at(i,time),inSet=arr=>arr.filter(id=>active.includes(id))
    const own=inSet(mit),shields=inSet(bar),other=inSet(ext),area=inSet(group).filter(y=>y!==317||type===5)
    const selfShield=shields.includes(1178)&&r.partyFX[i].some(x=>x[2]===1178&&x[5]===i&&overlap(x,time))
    const cast=r.partyCast[i].findLast(c=>c[0]<=time&&time<(c[1]??c[0]+c[3]))
    const late=r.partyFX[i].filter(x=>x[0]>time&&x[0]<=time+1200&&[...mit,...bar,...group,...ext].includes(x[2])&&!active.includes(x[2])).map(x=>[x[2],x[0]-time])
    const prev=r.partyFX[i].filter(x=>x[1]!==null&&time-x[1]>=0&&time-x[1]<=1500&&[...mit,...bar,...group,...ext].includes(x[2])&&!active.includes(x[2])).map(x=>[x[2],x[1]-time])
    const d=r.deaths.find(d=>d.who===i&&d.t>=time&&d.t<=time+1800)
    return {i,value,kind,hp:hp?.[1],max:hp?.[2],own,shields,other,area,selfShield,cast:cast?.[2],late,prev,death:d?.t,food:active.includes(48),immune:active.includes(418)}
   }).sort((x,y)=>x.i-y.i)
   let cover=[]
   for(const sid of [...group,1362,297,2609]){
    const eligible=info.filter(p=>!p.immune&&!(sid===1176&&r.units[p.i].job==='PLD')&&!(sid===317&&targets[0][3]!==5))
    const got=eligible.filter(p=>p.area.includes(sid)||p.shields.includes(sid))
    if(!got.length)continue
    const missing=eligible.filter(p=>!got.includes(p)).map(p=>{
     const last=pre.findLast(v=>v[2]===sid)
     let z={i:p.i}
     if(last&&[2609,2618,1362].includes(sid)){
      z.cast=last[0];z.caster=last[1];z.named=last[3].includes(p.i)
      const a=pos(p.i,last[0]),b=pos(z.caster,last[0])
      if(a&&b)z.dist=Math.round(Math.hypot(a[1]-b[1],a[2]-b[2])*10)/10
     }
     let lost=r.partyFX[p.i].findLast(x=>x[2]===sid&&x[0]<=time&&x[1]!=null&&x[1]<=time&&time-x[1]<=30000)
     if(lost)z.gone=lost[1]
     return z
    })
    cover.push({sid,n:eligible.length,missing})
   }
   const recent=near.filter(v=>v[0]>=time-2200&&v[0]<=time+1200&&(info.some(z=>z.i===v[1])||[1193,1176,2618,2609].includes(v[2]))).map(v=>v.slice(0,3))
   damage.push({id,time,info,cover,recent,repr:enemy.includes(1193),first:r.deaths[0]?.t??null})
  }
  delete r.used;delete r.strikes;delete r.enemyFx
  return {damage,raid}
 }
 function finish(reason){
  if(!r)return
  r.duration=now-r.offset;r.reason=reason
  for(let a of casts.values())if(a.start<r.duration)r.actions.push({...a,end:r.duration,cut:true,hits:[]})
  r.actions.sort((a,b)=>a.end-b.end)
  for(let m of r.icons){
   let hit=r.actions.find(a=>a.end>=m.t&&!a.cut&&(m.icon===117?a.aid===9900&&a.target===m.who:m.icon===118?a.aid===9903&&a.hits.includes(m.who):false))
   m.end=Math.min(r.duration,m.t+(m.icon===20?5000:m.icon===118?11500:8500),hit?.end??Infinity)
  }
  for(let z of r.zones)z.end??=r.duration
  const n=r.yells.length,stage=r.dive?7:n?Math.min(6,2+n):r.dragons?2:r.p2?1:0
  const first=r.deaths[0]
  const tw=first&&r.actions.find(a=>a.aid===9899&&a.end<=first.t&&a.end>=first.t-1000&&a.hits.includes(first.who))
  const index={tw:tw?.end,i:count++,offset:r.offset,duration:r.duration,stage,p2:r.p2,nael:r.nael,dragons:r.dragons,dive:r.dive,yells:r.yells,first:r.deaths[0],deaths:r.deaths.length,reason,me:r.units.find(a=>a.me)?.label}
  index.epoch=Math.round(initial/10000-62135596800000-28800000)+r.offset
  index.jobs=r.units.slice(0,-2).map(x=>x.label)
  index.loss=r.deaths.map(d=>{
   let a=r.actions.findLast(a=>!a.cut&&a.end<=d.t&&a.end>=d.t-2000&&a.hits.includes(d.who))
   return {...d,aid:a?.aid,hit:a?.end}
  })
  r.feed=r.feed.filter(([t,i])=>r.deaths.some(d=>d.who===i&&d.t>=t&&d.t-t<=10500))
  index.wind=[]
  let cts=r.actions.filter(a=>a.aid===9898&&!a.cut)
  for(let z of r.zones.filter(z=>z.type==='twister')){
   let c=cts.findLast(c=>z.t-c.end>=-200&&z.t-c.end<1500)
   if(!c)continue
   let ct=c.end,[x,y]=z.xy
   let hit=r.actions.find(a=>a.aid===9899&&Math.abs(z.end-a.end)<300&&a.end>=z.t&&Math.hypot(x-a.x,y-a.z)<0.25)
   let dist=p=>Math.hypot(x-p[1],y-p[2])
   function win(rows,start,end){
    let k=rows.findLastIndex(p=>p[0]<=start),out=[]
    for(let j=Math.max(0,k);j<rows.length&&rows[j][0]<=end;j++)out.push(dist(rows[j]))
    return out
   }
   let ds=trace.map((p,i)=>[Math.min(...win(p,ct-200,ct+500)),i]).sort((a,b)=>a[0]-b[0])
   let who=hit?.direct.length===1?hit.direct[0]:-1,owner=ds[0][0]<0.6&&ds[1]?.[0]>1.5?ds[0][1]:-1
   let tr=trace[who>=0?who:owner]
   let at=ms=>tr?rnd(dist(tr.findLast(p=>p[0]<=ct+ms))):null
   let hi=hit&&tr?rnd(Math.max(...win(tr,ct,hit.end))):null
   index.wind.push({ct,w:cts.indexOf(c)+1,x:rnd(x),z:rnd(y),born:z.t,until:z.end,hit:hit?.end,who,owner,near:ds.slice(0,2).map(([d,i])=>[rnd(d),i]),splash:hit?.splash||[],hi,gaps:[at(0),at(300),at(500),at(700)]})
  }
  index.strip=p1Extract(r);index.audit=inspectPull();partyFinish();onPull(index,r)
  for(let id of ids){let a=actors.get(id);if(a)delete a.track}
  r=null
 }
 return function feed(chunk,final=false){
  const b=new Uint8Array(tail.length+chunk.length);b.set(tail);b.set(chunk,tail.length)
  const v=new DataView(b.buffer),u=i=>v.getUint32(i,true),h=i=>v.getUint16(i,true),q=i=>u(i)+4294967296*u(i+4),f=i=>v.getFloat32(i,true)
  let p=0,n=b.length
  if(!hz){
   if(n<50||u(0)!==four('VER ')||u(4)!==29)throw Error('無法辨識這份站位紀錄的版本，請選擇相容的紀錄檔。')
   hz=q(8);p=25+b[16];initial=q(p-8)
  }
  let stop=final?n-12:n-5200
  while(p<=stop){
   const k=tags[u(p)]
   if(!k){p++;continue}
   if(k==='FRAM'&&p+56<=n){
    let tick=q(p+28);epoch??=tick;let next=Math.round((tick-epoch)*1000/hz)
    if(next>=now&&next<now+3600000){now=next;p+=56;continue}
   }
   const id=u(p+4),a=actors.get(id),dt=r?now-r.offset:0,i=a?.track,player=r&&i!==undefined&&i<ids.length-2
   if(r && a && a.oid && (k==='STA+'||k==='STA-')&&p+38<=n){
    const slot=id+':'+u(p+12)
    const prev=foeBuffs.get(slot)
    if(prev){prev[1]=dt;foeBuffs.delete(slot)}
    if(k==='STA+'){
     const until=Math.round((q(p+22)-initial)/10000)-r.offset
     const row=[dt,null,u(p+16),until,ids.indexOf(u(p+30)),a.oid]
     foeBuffs.set(slot,row);r.enemyFx.push(row)
    }
   }
   if(a && a.oid===0){
    if((k==='STA-'&&p+16<=n)||(k==='STA+'&&p+38<=n)){
     const slot=u(p+12),map=a._buffs??=new Map,prev=map.get(slot)
     if(player&&prev?.row)prev.row[1]=dt
     map.delete(slot)
     if(k==='STA+'&&slot<100){
      const left=Math.round((q(p+22)-initial)/10000)-now
      const o={sid:u(p+16),extra:h(p+20),until:left>0&&left<86400000?now+left:0,from:u(p+30)}
      map.set(slot,o)
      if(player)startBuff(o,i,dt)
     }
    }
    if(k==='CST-'||k==='CST+'&&p+49<=n){
     if(player&&a._read?.row)a._read.row[1]=dt
     a._read=null
     if(k==='CST+'){
      const full=Math.round(f(p+40)*1000)
      if(full>0&&full<120000){
       a._read={time:now,aid:u(p+12)&0xffffff,full,target:u(p+16)}
       if(player)startRead(a._read,i)
      }
     }
    }
    if(k==='CST!'&&player&&p+16<=n){
     let last=r.partyCast[i].at(-1)
     if(last&&last[2]===(u(p+12)&0xffffff)&&last[5]==null&&(last[1]==null||dt-last[1]<250))last[5]=dt
    }
   }
   if(r&&k==='CST!'&&p+60<=n&&u(p+56)<=64&&p+60+72*u(p+56)<=n){
    const aid=u(p+12)&0xffffff, hits=[]
    if(player)r.used.push([dt,i,aid,ids.indexOf(u(p+16)),Array.from({length:u(p+56)},(_,idx)=>ids.indexOf(u(p+60+idx*72))).filter(j=>j>=0&&j<trace.length)])
    if(!player){
     for(let j=p+60;j<p+60+72*u(p+56);j+=72){
      const who=ids.indexOf(u(j))
      if(who<0||who>=trace.length)continue
      for(let m=j+8;m<j+72;m+=8){
       if(b[m+5]&128||![3,5,6].includes(b[m]))continue
       hits.push([who,h(m+6)+(b[m+5]&64?b[m+4]*65536:0),b[m],b[m+2]&15,b[m+3],b[m+1],b[m+5]])
      }
     }
     if(hits.length)r.strikes.push([dt,aid,a?.oid??-1,hits,[...foeBuffs.entries()].filter(([key,o])=>key.startsWith(id+':')).map(([_,o])=>o[2])])
    }
    for(let j=p+60;j<p+60+72*u(p+56);j+=72){
     let who=ids.indexOf(u(j))
     if(who<0||who>=trace.length)continue
     for(let m=j+8;m<j+72;m+=8){
      let kind=b[m]
      if(![3,4,5,6].includes(kind)||b[m+5]&128)continue
      let val=h(m+6)+(b[m+5]&64?b[m+4]*65536:0)
      if(val)r.feed.push([dt,who,u(p+12)&0xffffff,i??-1,kind,val])
     }
    }
   }
   if(k==='MOVE'&&p+28<=n){
    if(a){let x=f(p+12),z=f(p+20),rot=f(p+24)
     if(Math.abs(x)<2000&&Math.abs(z)<2000&&Math.abs(rot)<3.15){
      if(player)trace[i].push([dt,x,z]);a.x=x;a.z=z;a.rot=rot
      if(r&&i!==undefined)addPoint(r.units[i],a,dt)
      if(r&&objects.has(id)&&objects.get(id).moving)addPoint(objects.get(id),a,dt)
     }}
    p+=28;continue
   }
   if(k==='ACT+'&&p+25<n){
    let j=p+24,l=b[j++];if(l&128)l=(l&127)+128*b[j++];j+=l
    if(j+51>n){p++;continue}
    let o={id,oid:u(p+12),job:b[j+6],x:f(j+11),z:f(j+19),rot:f(j+23),hp:[u(j+31),u(j+35)]}
    if(Math.abs(o.x)<2000&&Math.abs(o.z)<2000&&Math.abs(o.rot)<3.15){
     actors.set(id,o)
     if(r&&ids.includes(id))o.track=ids.indexOf(id)
     if(r&&zoneTypes[o.oid]){
      const type=zoneTypes[o.oid],obj={type,t:dt,path:[point(o,dt)],moving:type==='orb'||type.length===1}
      if(type==='twister')obj.xy=[o.x,o.z]
      r.zones.push(obj);objects.set(id,obj)
     }
     p=j+51;continue
    }
   }
   if(k==='ACT-'||k==='EVTS'&&b[p+12]===7){
    if(r&&objects.has(id)){objects.get(id).end=dt;objects.delete(id)}
    if(k==='ACT-')actors.delete(id)
   }else if(k==='HP  '&&p+32<=n){
    if(a){a.hp=[u(p+12),u(p+16)]
     if(r&&i!==undefined){let hp=r.units[i].hp,prior=hp.at(-1);if(prior[1]!==a.hp[0]||prior[2]!==a.hp[1])hp.push([dt,...a.hp])}}
    p+=32;continue
   }else if(k==='PAR '&&id<8&&p+26<=n){party[id]=u(p+16);p+=26;continue}
   else if(k==='WAY+'&&b[p+4]<8&&p+17<=n)way[b[p+4]]=[rnd(f(p+5)),rnd(f(p+13))]
   else if(k==='WAY-'&&b[p+4]<8)delete way[b[p+4]]
   else if(k==='COM+'&&a?.oid===0x1fdf&&!r)start(id)
   else if(r&&k==='DIRU'&&u(p+8)===0x40000005)finish('重置')
   else if(r&&k==='DIRU'&&u(p+8)===0x40000003)finish('完成')
   else if(r&&k==='ATG+'&&a?.oid===0x1fe1&&!r.nael)r.nael=dt
   else if(r&&k==='ATG-'&&a?.oid===0x1fdf&&!r.leave)r.leave=dt
   else if(player&&(k==='DIE+'||k==='DIE-')){
    let dead=k==='DIE+';r.units[i].life.push([dt,dead]);if(dead)r.deaths.push({t:dt,who:i,label:r.units[i].label})
   }else if(player&&k==='ICON'&&p+16<=n&&[117,118,20].includes(u(p+12))){
    r.icons.push({t:dt,who:i,icon:u(p+12)})
   }else if(player&&(k==='STA+'||k==='STA-')&&p+30<=n){
    let key=i*1000+u(p+12),old=slots.get(key)
    if(old){old.end=dt;slots.delete(key)}
    let sid=h(p+16)
    if(k==='STA+'&&[210,344,464,465,466,216,1272,1434,783].includes(sid)){
     let remain=Math.round((q(p+22)-initial)/10000)-now
     let status={t:dt,who:i,sid,due:remain>0&&remain<120000?dt+remain:0}
     slots.set(key,status);r.status.push(status)
    }
   }else if(r&&k==='TETH'&&a?.oid===0x1fe3&&p+24<=n){
    if(lines.has(id)){lines.get(id).end=dt;lines.delete(id)}
    let who=ids.indexOf(u(p+16));if(u(p+12)===5&&who>=0){let link={t:dt,who};lines.set(id,link);r.tethers.push(link)}
   }else if(r&&k==='NYEL'&&a?.oid===0x1fe1&&p+14<=n)r.yells.push({t:dt,num:h(p+12)})
   else if(r&&a&&(a.oid===0x18d6||a.oid>=0x1fdf&&a.oid<=0x1fe9)&&(k==='CST+'||k==='CST!')&&p+60<=n){
    let aid=u(p+12)&0xffffff
    if(aid>=9895&&aid<=9991){
     let key=id+'-'+aid,target=ids.indexOf(u(p+16))
     if(k==='CST+'){
      let e={aid,start:dt,x:rnd(f(p+24)),z:rnd(f(p+32)),rot:f(p+45),target}
      if(aid>=9931&&aid<=9935){e.x=rnd(a.x);e.z=rnd(a.z)}
      casts.set(key,e)
     }else{
      let count=u(p+56)
      if(count<=64&&p+60+72*count<=n){
       let ground=[9901,9919,9921].includes(aid)
       let e=casts.get(key)||{aid,start:dt,x:rnd(ground?f(p+32):a.x),z:rnd(ground?f(p+40):a.z),rot:f(p+52),target}
       e.end=dt;e.hits=Array.from({length:count},(_,j)=>ids.indexOf(u(p+60+72*j))).filter(i=>i>=0&&i<ids.length-2)
       if(aid===9899){
        e.direct=[];e.splash=[]
        for(let j=p+60;j<p+60+72*count;j+=72){
         let who=ids.indexOf(u(j))
         if(who<0||who>=trace.length)continue
         if(b[j+8]===54)e.direct.push(who)
         else if(b[j+8]===3&&b[j+16]===31)e.splash.push(who)
        }
       }
       if(aid===9912&&!r.p2)r.p2=dt
       if(aid===9922&&!r.dragons)r.dragons=dt
       if(aid>=9931&&aid<=9935&&!r.dive)r.dive=e.start
       r.actions.push(e);casts.delete(key)
       p+=60+72*count;continue
      }
     }
    }
   }
   p++
  }
  tail=b.slice(p)
  if(final){finish('截尾');if(!count)throw Error('找不到絕巴哈開戰紀錄。');return now}
 }
}
async function decodeFile(file){
 const reader=new FileReaderSync(),bytes=(a,b)=>new Uint8Array(reader.readAsArrayBuffer(file.slice(a,b)))
 if(String.fromCharCode(...bytes(0,4))!=='BLCB')throw Error('請選擇團練站位紀錄檔。')
 const stream=new BrotliDecStream()
 let p=4,size=0,last=-1
 const feed=makeReader((ix,r)=>{delete ix.me; for(const u of r.units) delete u.me; postMessage({ix,r})})
 try{
  while(true){
   const chunk=bytes(p,p+131072)
   let res=stream.dec(chunk,1048576),out=res.buf,code=res.code,used=res.input_offset
   res.free();size+=out.length;p+=used
   if(size>2*1024**3)throw Error('解壓資料超過 2 GiB。')
   if(code===1){feed(out);let duration=feed(new Uint8Array(),true);postMessage({done:true,duration});return}
   if(code===2&&p>=file.size||!used&&!out.length)throw Error('紀錄不完整，請先結束錄製。')
   feed(out)
   let pct=Math.floor(100*p/file.size)
   if(pct!==last){postMessage({pct});last=pct}
  }
 }finally{stream.free()}
}
