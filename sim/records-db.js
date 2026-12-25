import {FIREBASE_CONFIG,OWNER_EMAIL,OWNER_DISCORD_ID} from '../config.js'
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'
import {getFirestore,collection,doc,getDocFromServer,getDocsFromServer,query,where,setDoc,updateDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js'
import {dashboard} from './records-ui.js?v=2'

export function start({box,info,connect,practiceCatalog,drillID,practice}) {
  const app=initializeApp(FIREBASE_CONFIG), auth=getAuth(app), db=getFirestore(app)
  const id='u9KtGv6Pok9Igs0MwrlB' // 絕巴哈姆特通關團 F
  const runs=collection(db,'statics',id,'practiceRuns')
  async function fetchRows(from) {
    const q=from?query(runs,where('started','>=',new Date(from))):runs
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
    const reminders=practice && typeof mitigation!=='undefined'
    if(reminders)mitigation.connect(null)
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
      const [team,member]=await Promise.all([
        getDocFromServer(doc(db,'statics',id)),
        getDocFromServer(doc(db,'statics',id,'members',uid))
      ])
      if(!active())return
      const data=team.data()
      const eligible=data && !('archivedAt' in data) && member.data()?.status==='active'
      if(reminders && (eligible || owner || Object.hasOwn(data?.leaders||{},uid))){
        const read=async (...path)=>(await getDocFromServer(doc(db,...path))).data()
        const base=['statics',id,'mit','ucob']
        mitigation.connect(async (role,phase)=>{
          const shared = Promise.all([read('mitDuties','ucob'),read('mitSkills','lib'),read(...base)])
          const [[duty,lib,plan],slot]=await Promise.all([shared,read(...base,'slots',role)])
          const stage=duty.stages.find(s=>s.name?.trim().startsWith(phase))
          if(!stage || !active())throw Error('No current phase')
          let job=plan?.comp?.[role]
          const player=data?.roles?.[role]
          if(!job && player){
            job=(await read('statics',id,'members',player))?.job || (await read('users',player))?.job
          }
          const lv=Number(duty.level)||70
          const skills=(lib.jobs?.[job]?.skills||[]).filter(sk=>
            !(+sk.until>0 && lv>=+sk.until) &&
            (!sk.tiers?.length || sk.tiers.some(tier=>+tier.lv<=lv)))
          if(!active())throw Error('Account changed')
          return {rows:stage.rows,slot:slot||{},skills}
        })
      }
      if(!practice && data && (eligible || owner || Object.hasOwn(data.leaders||{},uid))) {
        dashboard(box,practiceCatalog,fetchRows)
      }
      if(!eligible) {
        info.textContent='未取得絕巴哈姆特通關團 F 的現役團員資格，本次不記錄。'
        connect(null)
        return
      }
      info.textContent=''
      connect(partial=>{
        const ref=doc(runs)
        const error=()=>{if(active()) info.textContent='紀錄未同步，仍可繼續練習。'}
        setDoc(ref,{uid,drill:drillID,partial,started:serverTimestamp(),seconds:0,result:'started'}).catch(error)
        return (seconds,result)=>{
          if(active()) updateDoc(ref,{seconds:Math.min(86400,Math.round(seconds)),result}).catch(error)
        }
      })
    } catch {
      if(active()) {
        connect(null)
        info.textContent='無法確認固定團，本次不記錄。'
      }
    }
  })
}

