export const icons={雷:215597,冰:215596,死宣:215503,火:215595};
export const templateUrl="./data/drills/ucob-p2-nael1.json?v=3";

// 舊版自訂 JSON 沒有呈現設定。只為原有的奈爾資料補上範本外觀，不改寫區塊。
export function oldScene(data) {
  const ids = new Set(data.draws.flatMap(d=>d.ids));
  return !data.meta && !data.options && !data.widgets &&
    ["雷L","雷R","雷2a","雷2b","冰#8","短死","長死","火1","火2"].every(id=>ids.has(id));
}

export function presentLegacy(data, template) {
  if (!template) return data;
  const effects = data.effects.map(e=>{
    const match = template.effects.find(v=>v.visual && v.type===e.type && v.time===e.time &&
      JSON.stringify(v.at)===JSON.stringify(e.at));
    return match ? {...e,visual:match.visual} : e;
  });
  return {...data,meta:template.meta,widgets:template.widgets,
    effects:effects.concat(template.effects.filter(e=>e.type==="tether"))};
}

// 保留既有 targeting() 輸出的欄位，播放器一律用 ids。
export function legacyTargets(ids) {
  if (!Object.hasOwn(ids,"雷L")) return {};
  return {first:[ids.雷L,ids.雷R],last:[ids.雷2a,ids.雷2b],
    ice:Array.from({length:8},(_,i)=>ids["冰#"+(i+1)]),
    doom:[ids.短死,ids.長死],fire1:ids.火1,fire2:ids.火2};
}
