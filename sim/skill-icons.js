// Use same-origin, user-supplied PNGs. Normalize Roman numerals and full-width forms.
const skillIcons=(()=>{
  const normalize=name=>String(name??'').normalize('NFKC').replace(/\s+/g,'').toUpperCase()
  const names=["不屈不撓之策", "世界樹之幹", "中療傷", "中間學派", "乙太契約", "乙太超流", "仙光的低語", "偽裝", "先天稟賦", "光之心", "全大赦", "再生", "剛玉之心", "即興表演結束", "原初的勇猛", "原初的直覺", "原初的血氣", "吉星", "吉星相位", "命運之輪", "地星", "均衡診斷", "均衡預後", "均衡預後II", "坦培拉塗層", "堅角清汁", "壁壘", "士氣高揚之策", "大地神的抒情戀歌", "大宇宙", "大星雲", "大療傷", "天宮圖", "天星交錯", "天星衝日", "天賜祝福", "太陽星座", "安慰之心", "寄生清汁", "展開戰術", "干預", "庇護所", "建築神之塔", "復仇", "意氣軒昂之策", "慰藉", "戮罪", "戰慄", "抗死", "擢升", "擺脫", "放浪神之箭", "整體論", "日光普照", "昏亂", "星極抽卡", "星雲", "智慧之愛", "暗影牆", "暗影衛", "暗黑佈道", "根素", "棄明投暗", "極光", "極致防禦", "武裝戍衛", "武裝解除", "死鬥", "水流幕", "河流神之瓶", "油性坦培拉塗層", "治療之華爾滋", "法令", "泛輸血", "泰然自若", "活化", "消化", "深謀遠慮之策", "熾天召喚", "熾天附體", "牽制", "狂喜之心", "獻奉", "王冠之貴婦", "生命回生法", "生命活性法", "異想的幻光", "異想的祥光", "疾風怒濤之計", "療傷", "白牛清汁", "盾陣", "真言", "石之心", "神名", "神愛撫", "神祝禱", "神聖領域", "福星", "禮儀之鈴", "秘策", "策動", "節制", "聖光幕簾", "聖盾陣", "自生II", "至黑之夜", "行吟", "行屍走肉", "診斷", "超火流星", "輸血", "轉化", "醫治", "醫濟", "醫術", "醫養", "野戰治療陣", "鐵壁", "防守之桑巴", "降臨之章", "陽星", "陽星合相", "陽星相位", "雪仇", "靈極抽卡", "靈橡清汁", "預後", "預警", "顯靈之章", "魂靈風息", "鼓舞激勵之策"]
  const paths=new Map(names.map(name=>[normalize(name),'sim/skill-icons/'+encodeURIComponent(name)+'.png']))
  const embedded=value=>typeof value==='string'&&/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(value)
  const sources=({name,img})=>[embedded(img)?img:null,paths.get(normalize(name))].filter(Boolean)
  const cache=new Map()
  function preload(list){
    for(const skill of list){
      const src=sources(skill)[0]
      if(!src||cache.has(src))continue
      const image=new Image()
      image.src=src
      cache.set(src,image)
    }
  }
  function render(frame,skill,fallback){
    const choices=sources(skill)
    function tryNext(){
      const src=choices.shift()
      if(!src){frame.innerHTML=fallback(skill.name);return}
      const img=new Image()
      img.alt=skill.name
      img.onerror=tryNext
      img.src=src
      frame.replaceChildren(img)
    }
    tryNext()
  }
  return {names,preload,render}
})()
