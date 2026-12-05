/* 外觀設定（放在 <head> 最前面，畫面出現前就套用，避免閃爍）
   - 全站使用溫馨風格（cozy）
   - 深淺色：跟隨系統，或在使用者選單指定（存在這台裝置）
   - 季節主題：期間內自動套用 data-season，使用者選單可關閉（localStorage "seasonPref"="off"）
     網址加 ?season=christmas 可在期間外預覽，?season=off 關閉 */
(function(){
  var d=document.documentElement,theme="",pref="";
  /* 星芒節：2026/12/5 00:00 ～ 2027/1/1 00:00（台北時間） */
  var S={id:"christmas",from:Date.parse("2026-12-05T00:00:00+08:00"),to:Date.parse("2027-01-01T00:00:00+08:00")};
  var now=Date.now(),inWin=now>=S.from&&now<S.to,q="";
  try{
    q=new URLSearchParams(location.search).get("season")||"";
    if(q==="off"||q==="on")localStorage.setItem("seasonPref",q);
    pref=localStorage.getItem("seasonPref")||"";
    theme=localStorage.getItem("themePref")||"";
    localStorage.removeItem("skinPref");
  }catch(e){}
  d.setAttribute("data-skin","cozy");
  if(theme==="light"||theme==="dark")d.setAttribute("data-theme",theme);
  if(inWin||q===S.id)d.setAttribute("data-season-avail",S.id);
  if((inWin&&pref!=="off")||q===S.id)d.setAttribute("data-season",S.id);
})();
