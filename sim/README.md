# 3D 機制練習場

從 sim.html 選擇機制，或用 sim.html?drill=ucob-p3-quickmarch&role=H2。這是純靜態頁面，沒有登入要求或資料庫寫入。攻略內的 2D 演練仍使用自己的播放器與資料。

## 增加機制

沿用攻略演練 ID，在 catalog.js 的 practiceCatalog 加入固定路徑和職位。不要依網址或攻略內容拼出程式路徑。每個機制以獨立文件開啟，重新選擇機制會卸載整個場景。只在選擇有效機制後載入 Three.js 和音效。

1. engine.js 共用角色、鏡頭、聲音、移動、疾跑、死亡與地圖。世界座標以場地半徑 300 單位換算，北為正 Y。時間為遊戲秒。
2. ucob/scene.js 建立場地、場標與三王骨架。floor.png 為提供的場地參考圖。音效為 Sound 建立的原創取樣，Three.js 授權見 THREE-LICENSE.txt。
3. 機制腳本定義 steps、randomize、reset、tick、draw、update、recenter。tick 負責時間軸、點名、碰撞與音效，draw 不改判定。使用共用 walk 和 stepSprint。手動跳段呼叫 reset(time,false)，不得刷新冷卻。
4. controls.js 管理職位分享、滑鼠和鍵盤、時間軸及動畫更新。職位參數無效時回到第一個職位。
5. 加入攻略入口時只比對對應的 b.src，保留 na-inline。靜態資源變更後更新載入版本。新機制要驗證八職、跳段、死亡、重來、提示與無效連結。
