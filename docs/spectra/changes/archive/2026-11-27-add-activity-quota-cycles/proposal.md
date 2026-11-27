## Why

加碼活動目前都沿用卡片週期，無法反映每週、每月或只在指定日期內提供一次額度的優惠。使用者需要依活動條款追蹤剩餘可刷額度，也要能補登過去的合格消費。

## What Changes

- 每個活動可沿用卡片週期、每週一重置、每月 1 日重置，或設定含起訖日的單次日期區間。
- 依活動所屬期別重新計算剩餘額度。單次活動在期滿後顯示已結束，仍可查閱及補登區間內的消費。
- 首頁顯示各活動目前的額度期間與狀態。卡片詳情可查閱活動的歷史額度與卡片帳單所屬期別。
- 自訂週期依實際消費日期扣額度，手動歸期仍用於卡片帳單紀錄。舊活動與舊備份預設沿用卡片週期。
- 本機儲存、匯出及還原保留週期設定與原有消費紀錄。

## Capabilities

### New Capabilities

### Modified Capabilities

- `bonus-tracking`：每個活動可設定額度週期，依活動期別計算額度、篩選適用消費和查閱歷史。
- `local-data-portability`：本機與備份保留額度週期，支援缺少週期欄位的舊資料。

## Impact

- 額度與本機資料：src/domain/models.ts、src/domain/periods.ts、src/data/repository.ts、src/state.ts、src/App.vue。
- 活動設定、消費與額度顯示：src/views/ActivityForm.vue、src/views/PurchaseForm.vue、src/views/Home.vue、src/views/CardDetail.vue。
- 回歸驗證涵蓋日期邊界、歸期、畫面狀態及備份往返。
