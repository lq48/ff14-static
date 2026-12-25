import {FIREBASE_CONFIG,OWNER_EMAIL,OWNER_DISCORD_ID} from '../config.js'
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'
import {getFirestore,collection,doc,getDocFromServer,getDocsFromServer,query,where,setDoc,updateDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js'
import {select,dashboard} from './records-ui.js?v=1'

export function start({box,info,connect,practiceCatalog,drillID,practice}) {
  const app=initializeApp(FIREBASE_CONFIG), auth=getAuth(app), db=getFirestore(app)
  const runs=id=>collection(db,'statics',id,'practiceRuns')
  async function fetchRows(id,from) {
    const q=from?query(runs(id),where('started','>=',new Date(from))):runs(id)
    const rows=(await getDocsFromServer(q)).docs.map(d=>d.data())
    const names=new Map()
    const roster=await getDocsFromServer(collection(db,'statics',id,'members'))
    const ids=new Set(roster.docs.filter(m=>m.data().status==='active').map(m=>m.id))
    for(const row of rows)ids.add(row.uid)
    await Promise.all([...ids].map(async uid=>{
      const u=(await getDocFromServer(doc(db,'users',uid))).data()
      names.set(uid,u?.nick||u?.dcName||'成員 '+uid.slice(-4))
    }))
    return {rows,names}
  }
  let generation=0
  onAuthStateChanged(auth,async user=>{
    const seq=++generation
    const active=()=>generation===seq && auth.currentUser?.uid===user?.uid
    box.replaceChildren(info)
    if(seq>1)connect(null)
    if(!user) {
      connect(null)
      info.textContent='訪客練習不記錄。'
      return
    }
    info.textContent='正在確認固定團…'
    try {
      const uid=user.uid, token=await user.getIdTokenResult()
      const owner=token.claims.dc===OWNER_DISCORD_ID || (user.emailVerified && user.email===OWNER_EMAIL)
      const teams=(await getDocsFromServer(collection(db,'statics'))).docs
      const leaders=[], memberships=[]
      for(const team of teams) {
        const data=team.data(), item=[team.id,data.name||'固定團']
        if(owner || Object.hasOwn(data.leaders||{},uid)) leaders.push(item)
        if(!('archivedAt' in data)) memberships.push(getDocFromServer(doc(team.ref,'members',uid))
          .then(m=>m.data()?.status==='active'?item:null))
      }
      const choices=(await Promise.all(memberships)).filter(Boolean)
      if(!active())return
      const reports=[...new Map([...choices,...leaders])]
      if(reports.length && !practice) dashboard(box,reports,practiceCatalog,fetchRows)
      if(!choices.length) {
        info.textContent='未加入進行中的固定團，本次不記錄。'
        connect(null)
        return
      }
      const key='sim-record-team:'+uid
      let choice=choices.length===1?choices[0][0]:''
      if(choices.length>1) {
        const picker=select('練習紀錄歸屬',[['','選擇紀錄團隊'],...choices])
        try {picker.value=sessionStorage.getItem(key)||''} catch {}
        if(picker.selectedIndex<0)picker.selectedIndex=0
        choice=picker.value
        picker.onchange=()=>{
          choice=picker.value
          try {sessionStorage.setItem(key,choice)}catch{}
          picker.blur()
          apply()
        }
        box.prepend(picker)
      }
      function apply(){
        const team=choices.find(([id])=>id===choice)
        if(!team){
          info.textContent='未選團隊不記錄。選擇後從下一次開始計算。'
          connect(null)
          return
        }
        const [id]=team
        info.textContent=''
        connect(partial=>{
          const ref=doc(runs(id))
          const error=()=>{if(active()) info.textContent='紀錄未同步，仍可繼續練習。'}
          setDoc(ref,{uid,drill:drillID,partial,started:serverTimestamp(),seconds:0,result:'started'}).catch(error)
          return (seconds,result)=>{
            if(active()) updateDoc(ref,{seconds:Math.min(86400,Math.round(seconds)),result}).catch(error)
          }
        })
      }
      apply()
    } catch {
      if(active()) {
        connect(null)
        info.textContent='無法確認固定團，本次不記錄。'
      }
    }
  })
}

