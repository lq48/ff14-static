"""照 firestore.rules 的 news / newsBody / newsImgs 規則，逐筆檢查頁面送出的寫入"""
import re
OWNER_UIDS={"u2"}  # 測試資料裡的總團長
P=10000000000000
KEYS={'title','cat','summary','cover','thumb','src','tid','status','pinned','pubAt','rank','by','createdAt','updatedAt'}
def is_img(s):return isinstance(s,str) and s.split(',')[0] in ('data:image/webp;base64','data:image/jpeg;base64')
num=lambda v:isinstance(v,(int,float)) and not isinstance(v,bool)
def valid_news(d):
    e=[]
    if not set(d)<=KEYS:e.append("多出欄位 %s"%(set(d)-KEYS))
    if not(isinstance(d.get('title'),str) and 0<len(d['title'])<=60):e.append("title")
    if d.get('cat') not in ('ver','recruit','plan','notice'):e.append("cat")
    if not(isinstance(d.get('summary'),str) and len(d['summary'])<=160):e.append("summary")
    if not(isinstance(d.get('cover'),str) and len(d['cover'])<=40):e.append("cover")
    th=d.get('thumb')
    if not(th=='' or (is_img(th) and len(th)<=60000)):e.append("thumb")
    src=d.get('src')
    if not(isinstance(src,str) and len(src)<=300 and (src=='' or re.fullmatch(r'https?://[^ ]+',src))):e.append("src")
    if not(isinstance(d.get('tid',''),str) and len(d.get('tid',''))<=40):e.append("tid")
    st=d.get('status')
    if st not in ('draft','pending','published','rejected'):e.append("status")
    if not(isinstance(d.get('pinned'),bool) and num(d.get('pubAt')) and num(d.get('rank'))):e.append("型別")
    else:
        if st!='published':
            if not(d['pubAt']==0 and d['rank']==0 and d['pinned'] is False):e.append("未發布卻有 pubAt/rank/置頂")
        else:
            if not(d['pubAt']>0 and ((not d['pinned'] and d['rank']==d['pubAt']) or (d['pinned'] and d['rank']==d['pubAt']+P))):e.append("rank 不一致")
    if not isinstance(d.get('by'),str):e.append("by")
    for k in('createdAt','updatedAt'):
        if not num(d.get(k)):e.append(k)
    return e
def check(w,db_news=None):
    op,path,data,prev,uid=w['op'],w['path'],w.get('data'),w.get('prev'),w.get('uid')
    owner=uid in OWNER_UIDS;op=op.replace("batch.","")
    op={"set":"setDoc","update":"updateDoc","delete":"deleteDoc"}.get(op,op)
    if path.startswith('news/'):
        if op=='deleteDoc':return(owner or ((prev or {}).get('by')==uid and prev.get('status')!='published'),"刪除")
        new={**(prev or {}),**data} if op=='updateDoc' else data
        e=valid_news(new)
        if not owner:
            if new.get('by')!=uid or new.get('status') not in('draft','pending'):e.append("一般成員只能存草稿或送審")
            if prev is not None and (prev.get('by')!=uid or prev.get('status') not in('draft','pending','rejected')):e.append("不能改別人的或已發布的")
        return(not e,"、".join(e) or "ok")
    if path.startswith('newsBody/'):
        if op=='deleteDoc':return(owner or (prev or {}).get('by')==uid,"刪除內文")
        e=[]
        if not set(data)<={'body','by','updatedAt'}:e.append("多出欄位")
        if not(isinstance(data.get('body'),str) and len(data['body'])<=30000):e.append("body")
        if prev is None:
            if not(owner or data.get('by')==uid):e.append("by")
        else:
            if data.get('by')!=prev.get('by'):e.append("改了作者")
            if not owner and prev.get('by')!=uid:e.append("不是作者")
        return(not e,"、".join(e) or "ok")
    if path.startswith('newsImgs/'):
        if op=='deleteDoc':return(owner or (prev or {}).get('by')==uid,"刪除圖片")
        e=[]
        if prev is not None:e.append("不允許修改圖片")
        if not set(data)<={'nid','data','w','h','by','createdAt'}:e.append("多出欄位")
        if data.get('by')!=uid:e.append("by")
        if not is_img(data.get('data')) or len(data.get('data',''))>950000:e.append("data")
        return(not e,"、".join(e) or "ok")
    return(True,"其他")
