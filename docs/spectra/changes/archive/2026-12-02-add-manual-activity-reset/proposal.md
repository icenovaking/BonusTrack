## Why

當使用者要重新使用某個活動的本期額度，目前得逐筆刪除歸入該活動本期的消費。活動管理需要提供一次重置整期的操作，並在刪除前讓使用者核對範圍。

## What Changes

- 在信用卡詳情的活動卡片中，當該活動本期有消費時，在「管理活動」顯示「重置本期額度」。
- 開啟確認提示時列出活動名稱、本期額度期別和將刪除的消費筆數。
- 使用者確認後刪除該活動本期的消費。儲存成功後，首頁與卡片詳情從同一份資料顯示本期上限。

## Capabilities

### New Capabilities

沿用既有的加碼額度追蹤能力。

### Modified Capabilities

- `bonus-tracking` — 新增活動本期額度的手動重置與確認流程。

## Impact

- src/views/CardDetail.vue 的活動管理與消費紀錄。
- src/domain/periods.ts 的期別判定與 src/data/repository.ts 的本機單次交易寫入。
- src/state.ts 和 src/views/Home.vue 的共用資料與額度顯示。
- tests/repository.test.ts 與瀏覽器流程測試的刪除範圍和畫面驗證。
