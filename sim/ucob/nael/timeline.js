const base={
 "clock": "P2",
 "start": 30.8,
 "endExclusive": 131.3,
 "roles": [
  "MT",
  "ST",
  "H1",
  "H2",
  "H3",
  "D1",
  "D2",
  "D3"
 ],
 "clockwiseFromNorth": [
  "ST",
  "H3",
  "D2",
  "H2",
  "MT",
  "H1",
  "D1",
  "D3"
 ],
 "sample": "事件骨架。每局抽選一次，角色欄為空的狀態由練習頁分配。解圈時間為成功處理示例。",
 "events": [
  {
   "t": 30.8,
   "name": "雙雷 ①",
   "action": "獨立抽選兩名不同隊員。",
   "aid": 9927,
   "kind": "state"
  },
  {
   "t": 30.9,
   "name": "台詞1  ·  6492 / 6493",
   "action": "月環 → 鋼鐵／分攤。兩種都去 3 號。",
   "aid": null,
   "kind": "quote",
   "yellIds": [
    6492,
    6493
   ]
  },
  {
   "t": 32.8,
   "name": "寒冰球 1/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 34.8,
   "name": "寒冰球 2/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 35.9,
   "name": "雷炸 1",
   "action": "維持三角站位，再等月環。",
   "aid": 9928,
   "kind": "state"
  },
  {
   "t": 36,
   "name": "月環",
   "action": "進王心 6 m 內，判定後全員往南跑到 3。",
   "aid": 9916,
   "kind": "state"
  },
  {
   "t": 36.7,
   "name": "火線 1",
   "action": "跟隊往 3，定位後回 4。",
   "aid": null,
   "kind": "estimate",
   "tetherId": 5
  },
  {
   "t": 36.8,
   "name": "寒冰球 3/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 38.8,
   "name": "寒冰球 4/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 39.1,
   "name": "鋼鐵／分攤",
   "action": "在 3 號疊緊，離王超過 8.55 m，等第一圈定位。",
   "aid": [
    9915,
    9917
   ],
   "kind": "state"
  },
  {
   "t": 39.8,
   "name": "死亡風暴 1",
   "action": "記住初始秒數，依次踩圈。",
   "aid": 9929,
   "kind": "state"
  },
  {
   "t": 39.8,
   "name": "大白圈定位 · 3",
   "action": "全員立刻回 4 吃火。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 41.8,
   "name": "火球 1",
   "action": "八人在 4 疊緊，留到第二圈定位。",
   "aid": 9925,
   "kind": "state"
  },
  {
   "t": 42.7,
   "name": "大白圈爆炸 · 3",
   "action": "避開 4 m。約一秒後才出現可解死宣的小圈。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 43.7,
   "name": "小白圈生效 · 3",
   "action": "示意生效時點。留給 6 秒死宣。",
   "aid": null,
   "kind": "estimate"
  },
  {
   "t": 43.9,
   "name": "大白圈定位 · 4",
   "action": "6 秒回踩 3，其餘去 A，10 秒稍後回踩 4。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 45.2,
   "name": "解死宣",
   "action": "示例踩第1個小白圈，確認圖示消失。",
   "aid": null,
   "kind": "sample"
  },
  {
   "t": 46.9,
   "name": "大白圈爆炸 · 4",
   "action": "避開 4 m。約一秒後才出現可解死宣的小圈。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 47.9,
   "name": "小白圈生效 · 4",
   "action": "示意生效時點。留給 10 秒死宣。",
   "aid": null,
   "kind": "estimate"
  },
  {
   "t": 48.1,
   "name": "寒冰球 5/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 48.8,
   "name": "解死宣",
   "action": "示例踩第2個小白圈，確認圖示消失。",
   "aid": null,
   "kind": "sample"
  },
  {
   "t": 50.1,
   "name": "寒冰球 6/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 50.2,
   "name": "巴哈姆特之爪 1/5",
   "action": "一仇承傷，補師跟血。不要踩走別人的小白圈。",
   "aid": 9909,
   "kind": "state"
  },
  {
   "t": 51,
   "name": "巴哈姆特之爪 2/5",
   "action": "一仇承傷，補師跟血。不要踩走別人的小白圈。",
   "aid": 9909,
   "kind": "estimate"
  },
  {
   "t": 51.8,
   "name": "巴哈姆特之爪 3/5",
   "action": "一仇承傷，補師跟血。不要踩走別人的小白圈。",
   "aid": 9909,
   "kind": "estimate"
  },
  {
   "t": 51.8,
   "name": "火線 2",
   "action": "前往 A，仍有冰者跟去解冰。",
   "aid": null,
   "kind": "state",
   "tetherId": 5
  },
  {
   "t": 52.2,
   "name": "寒冰球 7/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 52.6,
   "name": "巴哈姆特之爪 4/5",
   "action": "一仇承傷，補師跟血。不要踩走別人的小白圈。",
   "aid": 9909,
   "kind": "estimate"
  },
  {
   "t": 53.4,
   "name": "巴哈姆特之爪 5/5",
   "action": "一仇承傷，補師跟血。不要踩走別人的小白圈。",
   "aid": 9909,
   "kind": "state"
  },
  {
   "t": 54,
   "name": "寒冰球 8/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 55.9,
   "name": "雙雷 ②",
   "action": "獨立抽選兩名不同隊員。",
   "aid": 9927,
   "kind": "state"
  },
  {
   "t": 56.9,
   "name": "火球 2",
   "action": "連線者在 A 單吃，若兼雷則留到雷炸。",
   "aid": 9925,
   "kind": "state"
  },
  {
   "t": 59.2,
   "name": "台詞2  ·  6494 / 6495",
   "action": "分攤 → 鋼鐵／月環。二雷還沒炸，別急著回 4。",
   "aid": null,
   "kind": "quote",
   "yellIds": [
    6494,
    6495
   ]
  },
  {
   "t": 61,
   "name": "雷炸 2",
   "action": "兩雷回 4 準備八人分攤。",
   "aid": 9928,
   "kind": "state"
  },
  {
   "t": 64.3,
   "name": "熱離子光束",
   "action": "八人含二火單吃者在 4 號疊緊。傷害出現才動。",
   "aid": 9917,
   "kind": "state"
  },
  {
   "t": 67.4,
   "name": "鋼鐵／月環",
   "action": "鋼鐵往 3 退到範圍外即停，判定後回 4。月環貼王留 4。",
   "aid": [
    9915,
    9916
   ],
   "kind": "state"
  },
  {
   "t": 68.1,
   "name": "大白圈定位 · 4",
   "action": "全員先到 A，6 秒也跟。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 68.9,
   "name": "死亡風暴 2",
   "action": "記住初始秒數，依次踩圈。",
   "aid": 9929,
   "kind": "state"
  },
  {
   "t": 71.1,
   "name": "大白圈爆炸 · 4",
   "action": "避開 4 m。約一秒後才出現可解死宣的小圈。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 72.1,
   "name": "小白圈生效 · 4",
   "action": "示意生效時點。留給 6 秒死宣。",
   "aid": null,
   "kind": "estimate"
  },
  {
   "t": 72.3,
   "name": "大白圈定位 · A",
   "action": "6 秒回踩 4 再追隊，其他人去 2。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 73.8,
   "name": "解死宣",
   "action": "示例踩第1個小白圈，確認圖示消失。",
   "aid": null,
   "kind": "sample"
  },
  {
   "t": 74.4,
   "name": "寒冰球 9/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 75.1,
   "name": "雙雷 ③",
   "action": "獨立抽選兩名不同隊員。",
   "aid": 9927,
   "kind": "state"
  },
  {
   "t": 75.3,
   "name": "大白圈爆炸 · A",
   "action": "避開 4 m。約一秒後才出現可解死宣的小圈。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 76.3,
   "name": "小白圈生效 · A",
   "action": "示意生效時點。留給 10 秒死宣。",
   "aid": null,
   "kind": "estimate"
  },
  {
   "t": 76.5,
   "name": "大白圈定位 · 2",
   "action": "10 秒回踩 A，雷分流，主隊回 4。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 76.5,
   "name": "寒冰球 10/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 77.9,
   "name": "解死宣",
   "action": "示例踩第2個小白圈，確認圖示消失。",
   "aid": null,
   "kind": "sample"
  },
  {
   "t": 78.2,
   "name": "火線 3",
   "action": "先處理雷與死宣，不提前回隊。",
   "aid": null,
   "kind": "estimate",
   "tetherId": 5
  },
  {
   "t": 78.5,
   "name": "寒冰球 11/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 79.5,
   "name": "大白圈爆炸 · 2",
   "action": "避開 4 m。約一秒後才出現可解死宣的小圈。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 80.3,
   "name": "雷炸 3",
   "action": "16 秒死宣等小圈生效，踩 2 後依二火身分決定是否回 4。",
   "aid": 9928,
   "kind": "state"
  },
  {
   "t": 80.5,
   "name": "小白圈生效 · 2",
   "action": "示意生效時點。留給 16 秒死宣。",
   "aid": null,
   "kind": "estimate"
  },
  {
   "t": 80.7,
   "name": "寒冰球 12/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 81.1,
   "name": "解死宣",
   "action": "示例踩第3個小白圈，確認圖示消失。",
   "aid": null,
   "kind": "sample"
  },
  {
   "t": 83.3,
   "name": "火球 3",
   "action": "二火者留外，其餘七人在 4 吃火。之後轉八方。",
   "aid": 9925,
   "kind": "state"
  },
  {
   "t": 86.7,
   "name": "巴哈姆特之爪 1/5",
   "action": "MT 承傷，補師跟血。保持八方，鄰位距離超過 3 m。",
   "aid": 9909,
   "kind": "state"
  },
  {
   "t": 87.5,
   "name": "巴哈姆特之爪 2/5",
   "action": "MT 承傷，補師跟血。保持八方，鄰位距離超過 3 m。",
   "aid": 9909,
   "kind": "estimate"
  },
  {
   "t": 88.3,
   "name": "巴哈姆特之爪 3/5",
   "action": "MT 承傷，補師跟血。保持八方，鄰位距離超過 3 m。",
   "aid": 9909,
   "kind": "estimate"
  },
  {
   "t": 89.1,
   "name": "巴哈姆特之爪 4/5",
   "action": "MT 承傷，補師跟血。保持八方，鄰位距離超過 3 m。",
   "aid": 9909,
   "kind": "estimate"
  },
  {
   "t": 89.9,
   "name": "巴哈姆特之爪 5/5",
   "action": "MT 承傷，補師跟血。保持八方，鄰位距離超過 3 m。",
   "aid": 9909,
   "kind": "state"
  },
  {
   "t": 92.7,
   "name": "台詞3  ·  6496 / 6497",
   "action": "凶鳥衝 → 鋼鐵／月環。保持八方，等王落地。",
   "aid": null,
   "kind": "quote",
   "yellIds": [
    6496,
    6497
   ]
  },
  {
   "t": 95.7,
   "name": "寒冰球 13/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 97.7,
   "name": "寒冰球 14/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 97.9,
   "name": "凶鳥衝",
   "action": "跳一人。其他人在落點 3 m 內會被擊飛。更新王心。",
   "aid": 9918,
   "kind": "state"
  },
  {
   "t": 99.3,
   "name": "火線 4",
   "action": "先看王的新落點，等進退判定再回 4。",
   "aid": null,
   "kind": "state",
   "tetherId": 5
  },
  {
   "t": 99.8,
   "name": "寒冰球 15/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 101,
   "name": "鋼鐵／月環",
   "action": "以新王心進退。月環盡量在 4、鋼鐵盡量在 3 誘導首圈。",
   "aid": [
    9915,
    9916
   ],
   "kind": "state"
  },
  {
   "t": 101.9,
   "name": "寒冰球 16/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 102.4,
   "name": "雙雷 ④",
   "action": "獨立抽選兩名不同隊員。",
   "aid": 9927,
   "kind": "state"
  },
  {
   "t": 104.5,
   "name": "火球 4",
   "action": "全員吃四火，兩雷立刻分頭離隊。",
   "aid": 9925,
   "kind": "state"
  },
  {
   "t": 104.7,
   "name": "大白圈定位 · 實際首圈",
   "action": "鎖定實際位置，未中雷者往 A。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 105.2,
   "name": "死亡風暴 3",
   "action": "記住初始秒數，依次踩圈。",
   "aid": 9929,
   "kind": "state"
  },
  {
   "t": 107.5,
   "name": "雷炸 4",
   "action": "兩雷從外繞回 A，避開第一個大圈。",
   "aid": 9928,
   "kind": "state"
  },
  {
   "t": 107.7,
   "name": "大白圈爆炸 · 實際首圈",
   "action": "避開 4 m。約一秒後才出現可解死宣的小圈。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 108.7,
   "name": "小白圈生效 · 實際首圈",
   "action": "示意生效時點。留給 6 秒死宣。",
   "aid": null,
   "kind": "estimate"
  },
  {
   "t": 108.9,
   "name": "大白圈定位 · A",
   "action": "6 秒回踩首圈，其他人往 2。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 110.1,
   "name": "寒冰球 17/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 110.3,
   "name": "解死宣",
   "action": "示例踩第1個小白圈，確認圖示消失。",
   "aid": null,
   "kind": "sample"
  },
  {
   "t": 111.2,
   "name": "寒冰球 18/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 111.9,
   "name": "大白圈爆炸 · A",
   "action": "避開 4 m。約一秒後才出現可解死宣的小圈。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 112.3,
   "name": "寒冰球 19/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 112.9,
   "name": "小白圈生效 · A",
   "action": "示意生效時點。留給 10 秒死宣。",
   "aid": null,
   "kind": "estimate"
  },
  {
   "t": 113,
   "name": "大白圈定位 · 2",
   "action": "10 秒回 A，16 秒等第三個小圈，其他人回 4。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 113.5,
   "name": "寒冰球 20/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 114.3,
   "name": "解死宣",
   "action": "示例踩第2個小白圈，確認圖示消失。",
   "aid": null,
   "kind": "sample"
  },
  {
   "t": 114.6,
   "name": "寒冰球 21/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 115.7,
   "name": "寒冰球 22/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 116,
   "name": "大白圈爆炸 · 2",
   "action": "避開 4 m。約一秒後才出現可解死宣的小圈。",
   "aid": 9930,
   "kind": "state"
  },
  {
   "t": 116.8,
   "name": "寒冰球 23/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 117,
   "name": "小白圈生效 · 2",
   "action": "示意生效時點。留給 16 秒死宣。",
   "aid": null,
   "kind": "estimate"
  },
  {
   "t": 117.7,
   "name": "解死宣",
   "action": "示例踩第3個小白圈，確認圖示消失。",
   "aid": null,
   "kind": "sample"
  },
  {
   "t": 117.9,
   "name": "寒冰球 24/24",
   "action": "單人受冰，照原路走。",
   "aid": 9926,
   "kind": "comment"
  },
  {
   "t": 122.1,
   "name": "凶鳥尖喙讀條",
   "action": "鎖定 MT。ST 讀條中挑釁，MT 交仇，補師先保 MT。",
   "aid": 9910,
   "kind": "state"
  },
  {
   "t": 126.1,
   "name": "尖喙命中",
   "action": "MT 吃傷害及突刺耐性下降，ST 接王。全員回 4，確認死宣清空。",
   "aid": 9910,
   "kind": "state"
  }
 ],
 "statuses": [
  {
   "role": null,
   "label": "雷",
   "sid": 466,
   "start": 30.8,
   "end": 35.9,
   "note": "到期爆炸"
  },
  {
   "role": null,
   "label": "雷",
   "sid": 466,
   "start": 30.8,
   "end": 35.9,
   "note": "到期爆炸"
  },
  {
   "role": null,
   "label": "火線",
   "sid": null,
   "start": 36.7,
   "end": 41.8,
   "note": "連線 5，非減益"
  },
  {
   "role": null,
   "label": "死宣",
   "sid": 210,
   "start": 39.8,
   "end": 45.2,
   "note": "踩圈示例",
   "expires": 45.8
  },
  {
   "role": null,
   "label": "死宣",
   "sid": 210,
   "start": 39.8,
   "end": 48.8,
   "note": "踩圈示例",
   "expires": 49.8
  },
  {
   "role": null,
   "label": "火線",
   "sid": null,
   "start": 51.8,
   "end": 56.9,
   "note": "連線 5，非減益"
  },
  {
   "role": null,
   "label": "雷",
   "sid": 466,
   "start": 55.9,
   "end": 61,
   "note": "到期爆炸"
  },
  {
   "role": null,
   "label": "雷",
   "sid": 466,
   "start": 55.9,
   "end": 61,
   "note": "到期爆炸"
  },
  {
   "role": null,
   "label": "死宣",
   "sid": 210,
   "start": 68.9,
   "end": 73.8,
   "note": "踩圈示例",
   "expires": 74.9
  },
  {
   "role": null,
   "label": "死宣",
   "sid": 210,
   "start": 68.9,
   "end": 77.9,
   "note": "踩圈示例",
   "expires": 78.9
  },
  {
   "role": null,
   "label": "死宣",
   "sid": 210,
   "start": 68.9,
   "end": 81.1,
   "note": "踩圈示例",
   "expires": 84.9
  },
  {
   "role": null,
   "label": "雷",
   "sid": 466,
   "start": 75.1,
   "end": 80.3,
   "note": "到期爆炸"
  },
  {
   "role": null,
   "label": "雷",
   "sid": 466,
   "start": 75.1,
   "end": 80.3,
   "note": "到期爆炸"
  },
  {
   "role": null,
   "label": "火線",
   "sid": null,
   "start": 78.2,
   "end": 83.3,
   "note": "連線 5，非減益"
  },
  {
   "role": null,
   "label": "火線",
   "sid": null,
   "start": 99.3,
   "end": 104.5,
   "note": "連線 5，非減益"
  },
  {
   "role": null,
   "label": "雷",
   "sid": 466,
   "start": 102.4,
   "end": 107.5,
   "note": "到期爆炸"
  },
  {
   "role": null,
   "label": "雷",
   "sid": 466,
   "start": 102.4,
   "end": 107.5,
   "note": "到期爆炸"
  },
  {
   "role": null,
   "label": "死宣",
   "sid": 210,
   "start": 105.2,
   "end": 110.3,
   "note": "踩圈示例",
   "expires": 111.2
  },
  {
   "role": null,
   "label": "死宣",
   "sid": 210,
   "start": 105.2,
   "end": 114.3,
   "note": "踩圈示例",
   "expires": 115.2
  },
  {
   "role": null,
   "label": "死宣",
   "sid": 210,
   "start": 105.2,
   "end": 117.7,
   "note": "踩圈示例",
   "expires": 121.2
  },
  {
   "role": "MT",
   "label": "突耐↓",
   "sid": null,
   "start": 126.1,
   "end": null,
   "note": "片段結束仍追蹤，時長未核"
  }
 ],
 "practice": {
  "default": "random",
  "lightning": {
   "draw": 2,
   "from": "roles",
   "replacement": false,
   "independentRounds": true,
   "allowOverlap": true
  },
  "modes": {
   "random": [
    "自然隨機",
    null,
    30.8
   ],
   "fire2": [
    "二火兼雷",
    1,
    51.8
   ],
   "doom10": [
    "台詞二 · 10 秒死宣兼雷",
    2,
    68.9
   ],
   "doom16": [
    "台詞二 · 16 秒死宣兼雷",
    2,
    68.9
   ],
   "fire4": [
    "四火兼雷",
    3,
    99.3
   ],
   "last6": [
    "台詞三 · 6 秒死宣兼雷",
    3,
    102.4
   ],
   "last10": [
    "台詞三 · 10 秒死宣兼雷",
    3,
    102.4
   ],
   "last16": [
    "台詞三 · 16 秒死宣兼雷",
    3,
    102.4
   ]
  },
  "firstCircle": {
   "6496": {
    "action": "鋼鐵",
    "marker": 3
   },
   "6497": {
    "action": "月環",
    "marker": 4
   },
   "lock": 104.7,
   "blast": 107.7,
   "active": 108.7,
   "offset": "以誘導者位置鎖定。預覽採示意偏移，非實測分布。"
  }
 }
}
function generate(base,mode,me,branch){
 const d=structuredClone(base), roles=d.roles, rule=d.practice, events=d.events
 const one=pool=>pool[Math.floor(Math.random()*pool.length)]
 function draw(n,force,index=0){
   const pool=roles.filter(r=>!force||r!==force),out=[]
   while(out.length<n)out.push(force&&out.length===index?force:pool.splice(Math.floor(Math.random()*pool.length),1)[0])
   return out
 }
 const pair=[30.8,55.9,75.1,102.4].map((start,i)=>{
   const targets=draw(2,rule.modes[mode][1]===i?me:null).sort((a,b)=>roles.indexOf(a)-roles.indexOf(b))
   d.statuses.filter(s=>s.start===start&&s.sid===466).forEach((s,k)=>s.role=targets[k])
   return targets
 })
 const fires=[one(roles),mode==='fire2'?me:one(roles)]
 fires.push(one(roles.filter(r=>r!==fires[1])),mode==='fire4'?me:one(roles))
 const f=fires[1],line=fires[3]
 const atTime=t=>events.find(e=>e.t===t)
 d.statuses.filter(s=>s.label==='火線').forEach((s,i)=>{
   s.role=fires[i];events.find(e=>e.t===s.start&&e.tetherId).name+=' · '+s.role
 })
 const doom=[draw(2),draw(3,mode.startsWith('doom')?me:null,mode==='doom10'?1:2),draw(3,mode.startsWith('last')?me:null,['last6','last10','last16'].indexOf(mode))]
 events.filter(e=>e.aid===9929).forEach((e,i)=>{
   const group=d.statuses.filter(s=>s.sid===210&&s.start===e.t)
   e.action=group.map((s,j)=>{
     s.role=doom[i][j];atTime(s.end).name=s.role+' 解死宣'
     return s.role+' '+[6,10,16][j]+' 秒'+(i===2&&pair[3].includes(s.role)?'兼雷':'')
   }).join('、')+'。記住初始秒數。'
 })
 d.iceOrder=[draw(8),draw(8),draw(8)]
 const ice=d.iceOrder.flat(),open={},fireHits=[roles,[f],roles.filter(r=>r!==f),roles]
 let a=0,b=0
 for(const e of events){
   if(e.aid===9926){e.hits=[ice[a++]];e.action=e.hits[0]+' '+e.action}
   if(e.aid===9925)e.hits=fireHits[b++]
   for(const role of e.hits||[]){
     const sid=e.aid===9925?464:465
     if(open[role]){if(open[role].sid===sid)throw Error('元素重複');open[role].end=e.t;delete open[role]}
     else {open[role]={role,sid,label:sid===464?'火':'冰',start:e.t,end:null};d.statuses.push(open[role])}
   }
 }
 const p=pair.map(rs=>rs.join('、'))
 const overlap=pair[1].includes(f)
 atTime(30.8).action=pair[0][0]+' 王左上，'+pair[0][1]+' 王右上，其餘六人在 4。'
 atTime(55.9).action=overlap?f+' 二火兼雷留 A，'+pair[1].find(r=>r!==f)+' 外放避開 A。':p[1]+' 直接離隊，避開 A。'+f+' 只有火線。'
 atTime(56.9).action=f+' 在 A 單吃。'+(overlap?'等雷炸完再回。':'避開兩雷，準備回 4。')
 atTime(75.1).action=pair[2].map(r=>r+(r===doom[1][1]?' 10 秒兼雷，先踩 A 再外放。':r===doom[1][2]?' 16 秒兼雷，先放雷再踩 2。':' 無死宣，避開踩圈動線。')).join(' ')
 atTime(80.3).action=doom[1][2]+' 等小圈生效再踩 2。'+f+' 不吃三火。'
 atTime(83.3).action=f+' 留外，其餘七人在 4 吃火。之後轉八方。'
 const id=branch==='random'?one([6496,6497]):Number(branch)
 const {action,marker}=rule.firstCircle[id], bait=one(roles), dir=pair[3].indexOf(bait)
 const desc=marker+' 號附近'
 d.run={mode,me,pair,fires,doom,id,marker,action,bait,desc}
 const q=atTime(92.7);q.name='台詞三 · '+id;q.yellIds=[id];q.action='凶鳥衝 → '+action+'。八方等王落地。'
 d.run.jump=one(roles);atTime(97.9).action='奈爾跳向 '+d.run.jump+'。落地後以新王心判斷進退。'
 Object.assign(atTime(101),{aid:id===6497?9916:9915,name:action,action:(id===6497?'貼新王心':'遠離新王心')+'，判定後集合吃火，首圈盡量往 '+marker+' 號帶。'})
 atTime(102.4).action=p[3]+' 中雷。'+line+(pair[3].includes(line)?' 四火兼雷':' 帶四火，沒有雷')+'。先集合吃火。'
 atTime(104.5).action='八人吃火後 '+p[3]+' 立刻離隊。首圈目標 '+marker+' 號。'
 for(const t of [104.7,107.7,108.7])atTime(t).name=atTime(t).name.split(' ·')[0]+' · '+desc
 atTime(104.7).action='首圈跟到 '+bait+' 的位置，'+desc+'。其餘人往 A，雷往外。'
 atTime(108.9).action=doom[2][0]+' 回踩首圈（'+desc+'），其餘去 2。'
 return d
}
