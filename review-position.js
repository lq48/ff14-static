// A recording can contain resets which FFLogs classifies as trash. Never zip by row number.
export function matchPulls(ana, records) {
  const fights = ana.pulls.map((p,i)=>({p,no:i+1,key:ana.reps[p.r].c+'_'+p.f}))
    .filter(({p})=>Number(p.e)>0 && p.d>0);
  const seen = new Map();
  const options = fights.map(({p}) => records.filter(({ix}) => {
    if (Math.abs(ix.epoch-p.s)>12000 || Math.abs(ix.duration-p.d)>25000) return false;
    seen.set(ix, (seen.get(ix)||0)+1);
    return true;
  }));
  return fights.map((fight,i) => {
    const a = options[i], record = a.length===1 && seen.get(a[0].ix)===1 ? a[0] : null;
    return {...fight,record,ambiguous:!record&&a.length>0};
  });
}

export function readLog(file, progress) {
  return new Promise((resolve,reject)=>{
    const worker = new Worker(new URL('./review-reader.js?v=1',import.meta.url),{type:'module'});
    const data = [];
    const fail = text => {worker.terminate();reject(Error(text))};
    worker.onerror=()=>fail('無法啟動站位解析，請重新整理或改用最新版 Chrome／Edge。');
    worker.onmessage=({data:m})=>{
      if(m.error) fail(m.error);
      else if(m.ix) data.push(m);
      else if(m.done){worker.terminate();resolve(data)}
      else if(m.pct!=null) progress(m.pct);
    };
    worker.postMessage(file);
  });
}

// Summary contains analysis inputs and only the position samples used by P1/P2.
// Movement, casts and status timelines are downloaded only for the selected fight.
function summary(r) {
  const {dragons,way,deaths,duration}=r;
  const status=r.status.filter(s=>s.sid===466||s.sid===210);
  const zones=r.zones.filter(z=>z.type==='cleanse');
  const actions=r.actions.filter(a=>[9925,9928,9930].includes(a.aid));
  const times=[...new Set([...status.map(s=>s.end??duration),...actions.map(a=>a.end),
    ...r.actions.filter(a=>a.aid===9900).flatMap(a=>[0,1000,2000].map(t=>Math.max(0,a.end-t)))])].sort((a,b)=>a-b);
  const units=r.units.map(({life,hp,path})=>({life,hp,path:[...new Set(times.map(t=>path.findLast(p=>p[0]<=t)).filter(Boolean))]}));
  return {units,dragons,way,deaths,duration,status,zones,actions};
}
async function encode(obj) {
  const stream=new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream('gzip'));
  const data=new Uint8Array(await new Response(stream).arrayBuffer());
  const chunks=[];
  for(let start=0;start<data.length;start+=450000){
    let s='';
    for(let i=start;i<Math.min(start+450000,data.length);i+=10000)
      s+=String.fromCharCode(...data.subarray(i,i+10000));
    chunks.push(btoa(s));
  }
  return chunks;
}
export async function decode(parts) {
  const stream=new Blob(parts.map(s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)))).stream()
    .pipeThrough(new DecompressionStream('gzip'));
  return JSON.parse(await new Response(stream).text());
}
export async function prepare(ana,records) {
  const pairs=matchPulls(ana,records), matched=pairs.filter(x=>x.record);
  if(!matched.length) throw Error('沒有可唯一配對的首領戰，請確認日期、FFLogs 報告和站位紀錄是否相符。');
  const rows=[], entries=[], list=[];
  for(const {record:{ix,r},no,key,p} of matched) {
    const chunks=await encode(r), i=entries.length;
    entries.push({key,no,start:rows.length,count:chunks.length,s:p.s,d:p.d});
    rows.push(...chunks);
    list.push({...ix,i,no,preview:summary(r)});
  }
  const start=rows.length;
  rows.push(...await encode(list));
  return {meta:{v:1,entries,start,size:rows.length},rows,
    skipped:records.length-matched.length,missing:pairs.filter(x=>!x.record).map(x=>x.no)};
}
export function compatible(meta,ana) {
  return meta?.v===1 && meta.entries.every(({key,no,s,d})=>{
    const p=ana.pulls[no-1];
    return p?.e>0 && p.s===s && p.d===d && key===ana.reps[p.r].c+'_'+p.f;
  });
}

// Each unpublished generation has distinct IDs. The existing team ACL checks rev
// against the published review, so partially written data is not visible.
export const generation=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>String(v).padStart(3,'0')).join('');
export const partName=(id,i)=>'h9'+id+String(i);
export async function blocks(count,fn,limit=5) {
  const result=[];
  for(let i=0;i<count;i+=limit) result.push(...await Promise.all(
    Array.from({length:Math.min(limit,count-i)},(_,j)=>fn(i+j))));
  return result;
}
