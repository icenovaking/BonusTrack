## Why

已有消費的活動一旦選錯額度週期，只能另建活動並逐筆調整消費歸屬。使用者需要在原活動更正設定，並在儲存前知道哪些消費會受到影響。

## What Changes

- 允許更正既有活動的額度週期及指定區間起訖日，顯示將重新計算的關聯消費筆數，再由使用者確認。
- 列出指定區間外的每筆消費，允許修改日期區間或明確同意解除關聯，將更正與解除關聯一次儲存。
- 依更正後的規則重新計算目前及歷史各期的已用與剩餘額度，保留消費及其帳單歸屬。

## Capabilities

### New Capabilities

無。

### Modified Capabilities

- `bonus-tracking`: 調整已有消費活動的設定保護，加入回溯更正、影響預覽與區間外消費的處理。

## Impact

涉及 src/views/ActivityForm.vue 的活動編輯流程、src/data/repository.ts 的儲存驗證，以及 tests/repository.test.ts 與 tests/e2e/quota-activity-form.spec.ts 的回歸案例。沿用現有週期與備份資料格式。
