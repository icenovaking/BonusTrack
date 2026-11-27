import { expect, test, type Page } from '@playwright/test'
import type { Activity, Backup } from '../../src/domain/models'

const cardId = 'quota-form-card'
const cardName = '額度測試卡'
const activityName = '單日活動'
const date = '2026-12-31'
const offer: Activity = {
  id: 'single-day', cardId, name: activityName, note: '',
  rewardCapMinor: 50000, bonusRateBasisPoints: 1000, archived: false,
  quotaCycle: { mode: 'date-range', start: date, end: date },
}

async function restore(page: Page, withPurchase = false) {
  const backup: Backup = {
    schemaVersion: 1,
    exportedAt: '2026-12-31T12:00:00Z',
    cards: [{ id: cardId, name: cardName, cycleMode: 'calendar-month', closingDay: null, archived: false }],
    activities: withPurchase ? [offer] : [],
    transactions: withPurchase
      ? [{ id: 'purchase', activityId: offer.id, cardId, spentOn: date, amountMinor: 10000, note: '', overridePeriodEnd: null }]
      : [],
  }
  await page.goto('/#/settings')
  await page.getByLabel('選擇 JSON 備份').setInputFiles({
    name: 'quota.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
  })
  await expect(page.getByRole('heading', { name: '備份已通過驗證' })).toBeVisible()
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: '確認取代全部資料' }).click()
  await expect(page.getByRole('status').filter({ hasText: '備份已還原' })).toBeVisible()
}

test('creates a single-day activity after rejecting reversed quota dates', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await restore(page)
  await page.goto(`/#/cards/${cardId}/activities/new`)
  await page.getByLabel('活動名稱').fill(activityName)
  await page.getByLabel('回饋上限（台幣）').fill('500')
  await page.getByLabel('加碼百分比（%）').fill('10')
  const cycle = page.getByLabel('額度週期')
  await expect(cycle).toHaveValue('card')
  await expect(cycle.getByRole('option')).toHaveText(['沿用卡片週期', '每週一重置', '每月 1 日重置', '指定日期區間'])
  await expect(page.getByLabel('開始日期')).toHaveCount(0)
  await cycle.selectOption('date-range')
  await page.getByLabel('開始日期').fill(date)
  await page.getByLabel('結束日期').fill('2026-12-30')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)

  const save = page.getByRole('button', { name: '儲存活動', exact: true })
  await save.click()
  await expect(page.getByRole('alert')).toHaveText('活動開始日期須早於或等於結束日期。')
  await expect(page.getByLabel('結束日期')).toHaveValue('2026-12-30')
  await page.getByLabel('結束日期').fill(date)
  await save.click()
  await expect(page.getByRole('heading', { name: activityName })).toBeVisible()
  await page.getByText('管理活動', { exact: true }).click()
  await page.getByRole('link', { name: '編輯', exact: true }).click()
  await expect(cycle).toHaveValue('date-range')
  await expect(page.getByLabel('開始日期')).toHaveValue(date)
  await expect(page.getByLabel('結束日期')).toHaveValue(date)
})

test('locks a referenced activity quota while retaining note editing and archive controls', async ({ page }) => {
  await restore(page, true)
  await page.goto(`/#/cards/${cardId}/activities/${offer.id}/edit`)
  const cycle = page.getByLabel('額度週期')
  await expect(cycle).toBeDisabled()
  await expect(page.getByText(/回饋上限與加碼百分比已鎖定。若優惠條件變更，請封存舊活動並新增活動。/)).toBeVisible()
  await expect(cycle).toHaveValue('date-range')
  await expect(page.getByLabel('開始日期')).toBeDisabled()
  await expect(page.getByLabel('結束日期')).toBeDisabled()
  await page.getByLabel('備註（選填）').fill('已登錄')
  await page.getByRole('button', { name: '儲存活動', exact: true }).click()
  await expect(page.getByRole('heading', { name: activityName })).toBeVisible()
  await page.getByText('管理活動', { exact: true }).click()
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: '封存', exact: true }).click()
  await expect(page.getByRole('button', { name: '恢復使用', exact: true })).toBeVisible()
  await page.getByRole('link', { name: '編輯', exact: true }).click()
  await expect(page.getByLabel('備註（選填）')).toHaveValue('已登錄')
  await expect(page.getByLabel('開始日期')).toHaveValue(date)
  await expect(page.getByLabel('結束日期')).toHaveValue(date)
})

test('reviews a range correction, revises dates and invalidates earlier consent', async ({ page }) => {
  await restore(page, true)
  const edit = `/#/cards/${cardId}/activities/${offer.id}/edit`
  await page.goto(edit)
  await page.getByRole('button', { name: '更正額度週期' }).click()
  await page.getByLabel('開始日期').fill('2026-10-01')
  const end = page.getByLabel('結束日期')
  const preview = page.getByRole('button', { name: '預覽更正', exact: true })
  const confirm = page.getByRole('button', { name: '確認更正並儲存' })
  await end.fill('2026-12-30')
  await preview.click()
  await expect(page.getByText('將依新週期重新計算 1 筆消費。')).toBeVisible()
  await expect(confirm).toBeDisabled()
  await page.getByRole('checkbox', { name: /2026-12-31.*100/ }).check()
  await expect(confirm).toBeEnabled()
  await page.getByRole('button', { name: '取消預覽' }).click()
  await preview.click()
  await expect(page.getByRole('checkbox')).not.toBeChecked()
  await end.fill(date)
  await expect(confirm).toHaveCount(0)
  await preview.click()
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  await confirm.click()
  await expect(page.getByRole('heading', { name: activityName })).toBeVisible()
  await page.goto(edit)
  await expect(page.getByLabel('開始日期')).toHaveValue('2026-10-01')
  await expect(page.getByLabel('回饋上限（台幣）')).toBeDisabled()
})

test('retries a stale preview and retains the unlinked purchase after reload', async ({ page, context }) => {
  await page.clock.install({ time: new Date('2026-12-31T12:00:00+08:00') })
  await restore(page, true)
  const edit = `/#/cards/${cardId}/activities/${offer.id}/edit`
  await page.goto(edit)
  await page.getByRole('button', { name: '更正額度週期' }).click()
  await page.getByLabel('開始日期').fill('2026-10-01')
  await page.getByLabel('結束日期').fill('2026-12-30')
  const preview = page.getByRole('button', { name: '預覽更正', exact: true })
  const confirm = page.getByRole('button', { name: '確認更正並儲存' })
  await preview.click()
  await page.getByRole('checkbox').check()
  const other = await context.newPage()
  await other.goto(edit)
  await other.getByLabel('備註（選填）').fill('另一分頁更新')
  await other.getByRole('button', { name: '儲存活動' }).click()
  await expect(other.getByRole('heading', { name: activityName })).toBeVisible()
  await confirm.click()
  await expect(page.getByRole('alert')).toContainText('重新預覽')
  await expect(page.getByLabel('結束日期')).toHaveValue('2026-12-30')
  await preview.click()
  await expect(confirm).toBeDisabled()
  await page.getByRole('checkbox').check()
  await confirm.click()
  await expect(page.getByRole('heading', { name: activityName })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('link', { name: '編輯 2026-12-31 消費' })).toBeVisible()
  await page.goto(edit)
  await expect(page.getByLabel('備註（選填）')).toHaveValue('另一分頁更新')
  await expect(page.getByLabel('回饋上限（台幣）')).toBeEnabled()
})

test('reviews the original range against the cycle just saved by another tab', async ({ page, context }) => {
  await restore(page, true)
  const edit = `/#/cards/${cardId}/activities/${offer.id}/edit`
  async function preview(tab: Page, mode: string) {
    await tab.goto(edit)
    await tab.getByRole('button', { name: '更正額度週期' }).click()
    await tab.getByLabel('額度週期').selectOption(mode)
    await tab.getByRole('button', { name: '預覽更正', exact: true }).click()
  }
  await preview(page, 'monthly')
  const other = await context.newPage()
  await preview(other, 'weekly')
  await other.getByRole('button', { name: '確認更正並儲存' }).click()
  await expect(other.getByRole('heading', { name: activityName })).toBeVisible()
  await page.getByRole('button', { name: '確認更正並儲存' }).click()
  await expect(page.getByRole('alert')).toContainText('重新預覽')
  await page.getByLabel('額度週期').selectOption('date-range')
  const review = page.getByRole('button', { name: '預覽更正', exact: true })
  await expect(review).toBeVisible()
  await review.click()
  await expect(page.getByText('將依新週期重新計算 1 筆消費。')).toBeVisible()
  await page.getByRole('button', { name: '確認更正並儲存' }).click()
  await expect(page.getByRole('heading', { name: activityName })).toBeVisible()
  await page.goto(edit)
  await expect(page.getByLabel('額度週期')).toHaveValue('date-range')
  await expect(page.getByLabel('開始日期')).toHaveValue(date)
  await expect(page.getByLabel('結束日期')).toHaveValue(date)
})
