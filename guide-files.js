/* ===== 匯入文章 =====
   檔案格式：{type:"guide-article", v:1, title, stage:"階段名稱或 id（可省略）", blocks:[…], images:{名稱: "data:image/…;base64,…"}}
   區塊格式同文章；圖片區塊寫 {t:"img", file:"名稱", cap} → 匯入時先把圖片上傳，再換成圖片 id
   減傷軸站位圖寫 {t:"xpref", at:"0:56", mech:"暴風破", v:版本} → 換成那一列的 id
   同名文章已存在時，可以選「取代那篇」（要有權限改它）或「另存新文章」 */
export function parseImport(txt, LIM, stages, rowStages) {
  let o; try { o = JSON.parse(txt); } catch (e) { throw new Error("檔案不是正確的格式"); }
  if (!o || o.type !== "guide-article" || !Array.isArray(o.blocks)) throw new Error("這不是攻略文章的匯入檔");
  const imgs = o.images && typeof o.images === "object" ? o.images : {};
  const need = o.blocks.filter(b => b && b.t === "img" && b.file).map(b => String(b.file));
  need.forEach(k => { if (!/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(String(imgs[k] || ""))) throw new Error("找不到圖片「" + k + "」或格式不對"); });
  if (o.blocks.length > LIM.blocks) throw new Error("區塊太多（最多 " + LIM.blocks + " 個）");
  /* 減傷軸站位圖可以用時間＋機制名稱指定：{t:"xpref", at:"0:56", mech:"暴風破", v} → 換成那一列的 id，和減傷軸連動 */
  const allRows = rowStages.flatMap(s => (s.rows || []).filter(r => r.kind !== "head"));
  o.blocks = o.blocks.map(b => {
    if (!b || b.t !== "xpref" || b.row) return b;
    const r = allRows.find(r => String(r.t || "") === String(b.at || "") && String(r.mech || "") === String(b.mech || ""));
    if (!r) throw new Error("減傷軸找不到「" + String(b.at || "") + " " + String(b.mech || "") + "」");
    const { at, mech, ...rest } = b; return { ...rest, row: r.id };
  });
  const sg = String(o.stage || ""), stg = stages.find(x => x.id === sg || x.name === sg);
  return { title: String(o.title || "未命名").trim().slice(0, LIM.title) || "未命名", stage: stg ? stg.id : "", blocks: o.blocks, imgs, need: [...new Set(need)] };
}
/* 圖片太大時重新壓縮（data URL → Blob → 壓縮） */
export async function fitImg(data) {
  if (data.length <= 880000) return data;
  const blob = await (await fetch(data)).blob();
  return compress(blob);
}

export function compress(f) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(img.src); let scale = Math.min(1, 1800 / Math.max(img.width, img.height)), q = .84, out = "";
      for (let i = 0; i < 8; i++) {
        const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.width * scale)); c.height = Math.max(1, Math.round(img.height * scale));
        const x = c.getContext("2d"); x.fillStyle = "#FFFFFF"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
        out = c.toDataURL("image/webp", q); if (!out.startsWith("data:image/webp")) out = c.toDataURL("image/jpeg", q); if (out.length <= 880000) break; if (q > .55) q -= .12; else scale *= .8;
      }
      out.length <= 880000 ? res(out) : rej(new Error("too big"));
    };
    img.onerror = () => rej(new Error("decode")); img.src = URL.createObjectURL(f);
  });
}
