## 1. 期別與資料相容

- [x] 1.1 實作「以活動期別推算額度」與「帳單歸期與活動歸期」的共用日期邏輯（Period boundaries and retained history、Remaining spending allowance）。以單元測試驗證週日與週一、月底與月初、閏日、區間起訖及同日區間，並確認僅沿用卡片的活動受手動歸期影響。
- [x] 1.2 [after: 1.1] 實作「本機資料向後相容」（Durable and backward-compatible activity quota rules）。驗證讀取、儲存、匯出及原子還原的週期設定，依活動額度期檢查累計金額。以儲存層測試驗證舊資料與版本 1 備份預設、含封存項目的往返、錯誤週期、區間外消費與超限累計遭拒且原資料保留。

## 2. 活動設定與消費

- [x] 2.1 [after: 1.2] 在活動表單提供四種週期及指定日期欄位，並在表單與儲存層鎖定已有消費的活動週期（Cards and independent bonus activities、Preserve configuration history）。驗證可儲存單日區間、拒絕反向區間、已有消費時拒絕改期且仍可修改備註及封存。
- [x] 2.2 [after: 1.2] 依消費日期更新活動選項並保留手動帳單歸期（Completed purchase maintenance and reassignment）。端對端驗證到期後補登最後一天成功，改成隔日會清除不適用的活動選擇，提交不適用加碼時仍可入帳。另驗證自訂週期消費手動歸期後，卡片紀錄移動且活動扣額留在消費日期所在期。

## 3. 現行額度與歷史

- [x] 3.1 [after: 1.2] 首頁顯示各活動期別、當期餘額與未開始或已結束狀態（Responsive mobile-first operation、Remaining spending allowance）。端對端驗證混合週期在週一及月初各自換期，單次活動跨月延續同一份額度，日期更新後顯示已結束，畫面及輔助技術都可辨識各期。
- [x] 3.2 [after: 1.2] 卡片詳情保留帳單期選擇及沿用卡片的歷史額度，並按各自期間提供自訂活動的目前額度和歷史查閱（Responsive mobile-first operation、Period boundaries and retained history）。端對端驗證切換帳單期不影響自訂活動所選期別，結束的日期區間可查歷史餘額，編輯與刪除消費後可正確重算。
- [x] 3.3 [after: 2.1, 2.2, 3.1, 3.2] 串接驗收從新增活動、跨日換期、到期補登到備份還原的流程。執行 npm run build、npm test -- --run 與 npm run test:e2e，並檢查窄螢幕的週期選項、日期標籤及歷史操作。
