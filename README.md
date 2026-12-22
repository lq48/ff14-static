# 光之戰士．飛地

FF14 固定團的線上小據點：大廳（今日飛地）、固定團、BiS、減傷軸、出席調查、自由揪團、請假行事曆、回憶錄。

- 網站：https://lq48.github.io/ff14-static/
- 架構：純靜態網頁（GitHub Pages）＋ Firebase（Firestore、Authentication）＋ Cloudflare Worker（Discord 登入與通知）
- 沒有建置流程：改完檔案推上 `main` 就會上線

## 頁面

| 檔案 | 內容 |
|---|---|
| `index.html` | 大廳、靈魂水晶、固定團（陣容、管理、權限）、BiS 與分裝、工具與推薦網站（`#tools`）。用網址 `?team=` `&mod=bis` 切換畫面 |
| `schedule.html` | 出席時間調查（不登入也能填） |
| `events.html` | 自由揪團：候選時間、回覆、成團判斷、分享到 Discord |
| `away.html` | 請假行事曆 |
| `mit.html` | 減傷軸（完整時間軸／我的減傷） |
| `review.html` | 復盤紀錄：每次團練的檢討與 FFLogs 團滅分析（各階段、滅團原因、首死排行） |
| `memories.html` | 飛地回憶錄（照片存在 Firestore） |
| `news.html` | 飛地最新情報：列表、閱讀、投稿與總團長審核（`?id=` `?new=1` `?edit=`）。資料在 news（文章資訊）、newsBody（內文）、newsImgs（圖片） |
| `moogle.html` | 莫古莫古大收集試算（只存在瀏覽器） |

## 共用檔案

| 檔案 | 內容 |
|---|---|
| `config.js` | Firebase 設定、總團長身分、Worker 網址、團員通訊錄（**改一個地方就好**） |
| `common.js` | 職業表、`esc`／`safeUrl`、揪團成團判斷（`slotTally`、`readyState`）。**同一個數字只在這裡算** |
| `nav.js` | 全站導覽（頂部列＋下拉快捷入口、手機選單與底部導覽、使用者選單）。固定團與置頂工具由大廳存在 localStorage `navCache` |
| `cozy.css` | 設計 tokens（色彩、字級、間距）與共用元件 |
| `skin.js` | 外觀與深淺色設定（放在 `<head>` 最前面） |
| `icons.js` | 線條圖示（24×24、線寬 1.9） |
| `ui.js` | 可以「復原」的提示 |
| `photo.js` | 照片壓縮（WebP） |
| `away-core.js`、`away-mini.js` | 請假資料讀取與大廳的請假預覽 |
| `firestore.rules` | Firestore 權限規則（**改了要到 Firebase 主控台發布才會生效**） |
| `_tests/` | 自動化回歸測試（不會發布到網站），說明見 `_tests/README.md` |

## 登入與權限

- 團員用 **Discord** 登入：Worker 完成 OAuth 後發 Firebase custom token（帳號 ID 是 `dc_` 加 Discord ID，帶 `dc` claim）
- 總團長另外可以用 Google 帳號備用登入（`config.js` 的 `OWNER_EMAIL`）
- **真正的權限在 `firestore.rules`**；頁面上隱藏按鈕只是體驗，不是保護
- Firebase 的 `apiKey` 本來就是公開的，可以放在 GitHub；**Worker 的密鑰（Discord client secret、bot token、服務帳號）絕對不能放進這個 repo**

## 修改時的注意事項

1. **快取版本號**：改了共用檔案（`cozy.css`、`nav.js`、`common.js`…），要把各頁引用的 `?v=` 數字加一，不然團員會拿到舊檔案
2. **輸出到畫面一律 `esc()`**：包含 `data-*`、`value`、`class` 屬性裡的值。資料庫裡的「選項」欄位也可能被改成任何字串
3. **連結用 `safeUrl()`**：只接受 http(s)
4. **新的計算放進 `common.js`**：大廳和功能頁要顯示同一個數字時，不要各算一次
5. **新增 Firestore collection 或欄位**：先改 `firestore.rules`，在主控台的規則模擬器測過再發布
6. **改完跑測試**：`python _tests/run_all.py`；開 PR 時 GitHub 也會自動跑

## 部署 Firestore 規則

1. Firebase 主控台 → Firestore Database → 規則
2. 貼上 `firestore.rules` 的內容 → 用「規則模擬器」試幾個情況（未登入讀取、非作者修改）→ 發布

## 減傷軸的血量檢查（mit-hp.js）
- 純計算模組，不碰畫面和資料庫：傷害文字解析（92,000／9.2萬／80k）、連段疊加、持續傷害、誰最危險（物理看法系、魔法看遠敏、死刑看坦克）。
- 資料欄位（全部選填）：機制 `aoe`；每段傷害 `dot`、`tk`、`iv`；副本 `hp:{tank,ranged,caster}`、`chain`。
- 減傷計算：本團分工裡排的技能，取技能庫 Lv 對應那一頁的「效果」。全隊／敵人→所有人，自身→施放者職能，目標→機制裡選的位置；減傷相乘、護盾依到期先後被吃掉、真實傷害不減、持續傷害用出現當下的減傷；有填「條件」的效果不算。
- `mit-ref.json`：技能效果參考資料（日文 7.11 減傷表 Skill 分頁轉出），技能庫「從參考資料補效果」使用。重新產生：`python _tests/data/build_ref.py 試算表匯出.txt mit-ref.json`（需要 `pip install opencc-python-reimplemented`）。
- 絕光暗未來匯入檔：`python _tests/data/build_fru_seed.py 試算表匯出.txt [譯名對照.csv]`。
- 測試：`_tests/test_mit_hp.py`、`_tests/test_mit_ref.py`（含絕光暗未來的匯入檔 `_tests/data/fru-mit-seed.json`）。

## 技能庫匯入（mit-lib-tc.json）
- 繁中技能表（Lv100、135 個技能）：減傷 %、護盾、可存次數、對象、官方圖示網址（xivapi v2，載不到時顯示文字方塊）。
- 技能庫「匯入完整技能庫」是**合併**：同名技能保留代碼與圖示、只加入／更新同等級分頁；新技能加在最後；可選類別；可復原。
- 重新產生：`python _tests/data/build_lib.py 日文減傷表匯出.txt mit-lib-tc.json`（資料在 `_tests/data/tc_lib.py`）。
- 血量計算另有：坦克自帶減傷（預設 20%，副本設定可改）、無敵（效果「其他：無敵」，最多打到剩 1）、可存次數（CD 檢查）。

## 復盤紀錄的團滅分析（review-core.js、review-replay.js、fflogs.js）
- **分析和影片只有總團長看得到，隊友只看總團長發布的結論**（避免變成找戰犯）。資料分兩份：`statics/{tid}/reviews/{rid}` 放結論與全隊進度，`shared == true` 才給團長和「功能開放」的成員讀；`reviews/{rid}/private/main` 放分析、FFLogs 代碼、影片、筆記，只有總團長讀得到。團員端的功能一律不要去讀 private，也不要把隊員名字寫進外層。
- 在「逐場復盤」選一場後，影片與 FFLogs 共用場內時間。沒有影片也能查事件與做筆記。「比較同一招」依副本、階段、技能與該階段受擊順序比對。沒有任何受擊紀錄的機制無法比對，次序也可能受缺漏影響。絕巴哈開場兩顆火球按 27 和 55 秒切分，依本團 5 人規則提示。低於四人的火球另存於 `small`，不改團減習慣的樣本。舊檔重跑分析後才有受擊名單與少人火球。
- 點選死亡時若 FFLogs 已連結，按需查該場死亡前 10 秒的受傷、治療與血量，結果只在本次檢視中快取。手動判定 `verdicts` 和筆記依 report code 與 fight ID 對回場次，僅存於私人文件。結論草稿優先使用已確認主因分類，發布仍須手動操作。
- 影片同步（`review-replay.js`）：`影片秒數 = (每場開打的真實時間 + 場內毫秒 − t0) / 1000`，t0 是影片 0:00 的真實時間，整部影片對一次就好。`YOUTUBE_API_KEY` 可不填，填了就用直播開始時間自動對齊。
- 結論草稿（`conclusionDraft`）只講機制不提人名；文字裡出現隊員名字會提醒，發布要再按一次。
- 分析時在總團長的瀏覽器裡直接查 FFLogs（OAuth 授權碼＋PKCE，不經過 Worker、沒有密鑰）。token 存在那台電腦的 localStorage。
- FFLogs client：到 <https://www.fflogs.com/api/clients/> 建立，勾 **Public Client**，Redirect URL 填 `https://lq48.github.io/ff14-static/review.html`，把 client ID 填進 `config.js` 的 `FFLOGS_CLIENT_ID`。
- `review-core.js`（純函式）：查詢字串、死亡表分批（一次最多 200 筆，剛好滿就拆開重查）、壓縮成存檔資料（`normalize`）、即時統計（`analyze`）。分析結果存在 `reviews/{rid}/private/main` 的 `ana`，改統計方式不用重抓。
- 團滅線索（不代表已確認主因）：10 秒內倒下 3 人以上的那一波取最多人中的技能，否則用第一個死亡。首死：每次滅團最早倒下的人，300 毫秒內同時倒下的都算。
- 絕巴哈在 FFLogs 沒有階段資料，用 `PHASE_MARKERS` 的標誌技能自己切 P1～P5（技能編號取自 cactbot 時間軸，P2 以後尚待實際 report 驗證）。
- 各階段 Boss 血量：每場最後 60 秒隊員打出的傷害帶 `targetResources`，取每隻 Boss 最後的血量（FFLogs 的 `target.*` 篩選會回傳 0 筆，所以全抓再篩）。絕巴哈依遊戲內編號（雙塔 8159、奈爾 8161）比對。
- 死亡時減傷：致死那一下的 `multiplier`（<1 有減傷、>1 易傷）與 `absorbed`（盾）。
- 減傷習慣（`review-mit.js`）：從隊員受到的傷害找出全體 AOE（1.5 秒內打到 4 人以上），讀當下生效的團減 buff 與 Boss 身上的雪仇類 debuff；某人的減傷在打到那一招的場次有 60% 以上都有 → 習慣，沒放（在場且活著）→ 漏放，漏放後 20 秒內滅團列為重點。雪仇、昏亂、牽制整晚 0 次會提醒。
- 測試：`_tests/test_review.py`（實際資料 `_tests/data/ucob-report-sample.json`，前 24 場的完整資料）。
