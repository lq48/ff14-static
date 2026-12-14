# 飛地動態站位

攻略與減傷軸使用同一套 V20 繪圖和時間軸核心。從減傷軸選圖時，攻略儲存該機制的列 ID 和版本索引。獨立圖會隨文章儲存。取消新圖不會新增區塊。

V21 站位資料以 `fd21:` 開頭，內含壓縮的 `feidi-arena-21`。原本的 `url` 欄位只當作儲存容器。舊資料由 `arena-data.js` 就地解碼，只有主動儲存該圖時才重編碼。讀取過程不會向外站請求資料或回寫資料庫。

地板選單會套用到同一張圖的全部步驟。場地圖僅裁切底圖，機制可以延伸到場外。

| 檔案 | 副本／階段 | 網址 |
|---|---|---|
| fru-p2.svg | 絕伊甸 P2（希瓦·米特隆） | https://lq48.github.io/ff14-static/arena/fru-p2.svg |
| tea-p3.svg | 絕亞歷山大 P3（至尊亞歷山大），簡化版 | https://lq48.github.io/ff14-static/arena/tea-p3.svg |
| ucob-p2.svg | 絕巴哈姆特 P2（奈爾·神·達納斯），深灰碎石地（SVG 雜訊濾鏡） | https://lq48.github.io/ff14-static/arena/ucob-p2.svg |

- 重新產生：`python arena/fru_p2.py`、`python arena/tea_p3.py`、`python arena/ucob_p2.py`（比例依截圖量測，說明寫在程式開頭）。
- 只放自己描的線條圖，不放遊戲拆出來的圖檔或截圖。

## 來源

絕伊甸 P1 的向量地板依 xivplan 的 e11.svg 尺寸與顏色重繪。原始碼採 MIT 授權，Copyright (c) 2021 Joel Spadin。
