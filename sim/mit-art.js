function mitigationArt(name){
  const star='<path d="M24 4Q26 21 44 24Q26 27 24 44Q22 27 4 24Q22 21 24 4" fill="#fff"/>'
  const sun='<circle cx="24" cy="24" r="8" fill="#fff"/>'+Array.from({length:12},(_,i)=>'<path transform="rotate('+i*30+' 24 24)" d="M22 14L24 3L26 14Z" fill="#fff6b4"/>').join('')
  const card='<rect x="12" y="7" width="24" height="34" rx="3" transform="rotate(15 24 24)" fill="#261e56" stroke="#fff6c0" stroke-width="2"/>'
  const ring='<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="13" stroke-dasharray="4 2"/>'
  const [color,shape]=({
   命運之輪:['#20daca',ring+star+'<path d="M6 6L42 42M6 42L42 6"/>'],
   陽星:['#ff8522',sun],陽星相位:['#e45480',sun+'<ellipse cx="24" cy="24" rx="23" ry="8" transform="rotate(-35 24 24)"/>'],
   王冠之貴婦:['#da4cb5','<path d="M7 16L16 23L24 9L32 23L41 16L36 33H12ZM13 37H35" fill="#ffe7a3"/><path d="M24 20L28 26L24 31L20 26Z" fill="#be1868"/>'],
   星極抽卡:['#b78729',card+sun],靈極抽卡:['#6594ee',card+star],
   世界樹之幹:['#1db575',card+'<path d="M24 13L17 24H21L15 31H33L27 24H31ZM24 31V36" fill="#65efb1"/>'],
   河流神之瓶:['#4d9bfc',card+'<path d="M24 13Q10 33 24 34Q38 33 24 13" fill="#74eaff"/>'],
   建築神之塔:['#d6975a',card+'<path d="M16 14V20L20 24L18 34H30L28 24L32 20V14L27 17L24 14L21 17Z" fill="#ffdb87"/>'],
   放浪神之箭:['#a8ba47',card+'<path d="M15 33L33 15M23 15H33V25" stroke-width="3"/>'],
   地星:['#677eff',star+'<ellipse cx="24" cy="30" rx="20" ry="8"/>'],
   天星衝日:['#fbac2e',star+ring],
   野戰治療陣:['#4fc683','<path d="M5 32A19 19 0 0 1 43 32ZM24 14V28M17 21H31"/><ellipse cx="24" cy="32" rx="20" ry="6"/>'],
   展開戰術:['#4dc6df','<path d="M6 15L24 23L42 15V33L24 41L6 33ZM24 23V41"/>'+star]
  })[name]||['#ae82ff',star]
  return '<svg viewBox="0 0 48 48" aria-hidden="true" style="background:radial-gradient(circle at 45% 40%,'+color+',#101631 85%)"><g stroke="#fff4cf" stroke-width="1.4" stroke-linejoin="round" fill="none">'+shape+'</g></svg>'
}
