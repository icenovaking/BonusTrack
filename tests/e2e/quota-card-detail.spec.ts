import { expect, test, type Page } from '@playwright/test'
import type { Activity, Backup, Purchase, QuotaCycle } from '../../src/domain/models'

test.use({ timezoneId: 'Asia/Taipei', viewport: { width: 320, height: 740 } })

const cardId = 'detail-quota'
const card = { id: cardId, name: '活動期別卡', cycleMode: 'billing-day', closingDay: 15, archived: false } as const

function activity(id: string, name: string, quotaCycle: QuotaCycle): Activity {
  return { id, name, cardId, quotaCycle, note: '', rewardCapMinor: 50000, bonusRateBasisPoints: 1000, archived: false }
}

function purchase(id: string, activityId: string, spentOn: string, amountMinor: number, overridePeriodEnd: string | null = null): Purchase {
  return { id, cardId, activityId, spentOn, amountMinor, note: id, overridePeriodEnd }
}

async function restore(page: Page, activities: Activity[], transactions: Purchase[]) {
  const backup: Backup = { schemaVersion: 1, exportedAt: '2027-01-02T04:00:00.000Z', cards: [card], activities, transactions }
  await page.goto('/#/settings')
  await page.getByLabel('選擇 JSON 備份').setInputFiles({
    name: 'activity-periods.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
  })
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: '確認取代全部資料' }).click()
  await expect(page.getByRole('status').filter({ hasText: '備份已還原' })).toBeVisible()
  await page.goto(`/#/cards/${cardId}`)
}

function panel(page: Page, name: string) {
  return page.locator('.activity-panel').filter({ has: page.getByRole('heading', { name, exact: true }) })
}

test('retroactive weekly correction splits Sunday and Monday and restoring the card rule honors the override', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-30T12:00:00+08:00') })
  const offer = { ...activity('corrected', '週期更正', { mode: 'monthly' }), rewardCapMinor: 10000 }
  await restore(page, [offer], [
    purchase('週日消費', offer.id, '2026-11-29', 30000, '2026-11-15'),
    purchase('週一消費', offer.id, '2026-11-30', 20000),
  ])
  async function correct(mode: 'weekly' | 'card') {
    await page.goto(`/#/cards/${cardId}/activities/${offer.id}/edit`)
    await page.getByRole('button', { name: '更正額度週期' }).click()
    await page.getByLabel('額度週期').selectOption(mode)
    await page.getByRole('button', { name: '預覽更正' }).click()
    await expect(page.getByText('將依新週期重新計算 2 筆消費。')).toBeVisible()
    await page.getByRole('button', { name: '確認更正並儲存' }).click()
    await expect(page.getByRole('heading', { name: offer.name })).toBeVisible()
  }
  const summary = panel(page, offer.name)
  await expect(summary.locator('.amount')).toHaveText('NT$ 500')
  await correct('weekly')
  await expect(summary.locator('.amount')).toHaveText('NT$ 800')
  await summary.getByLabel('週期更正 活動額度期別').selectOption('2026-11-29')
  await expect(summary.locator('.amount')).toHaveText('NT$ 700')
  await page.goto('/#/')
  await expect(page.locator('.amount')).toHaveText('NT$ 800')
  await correct('card')
  await page.reload()
  await expect(summary.locator('.amount')).toHaveText('NT$ 800')
  await page.getByLabel('查看期別').selectOption('2026-11-15')
  await expect(summary.locator('.amount')).toHaveText('NT$ 700')
  await expect(page.locator('.purchase-list')).toContainText('週日消費')
})

test('selects weekly and monthly allowance history independently of the billing period', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-02T12:00:00+08:00') })
  await restore(page, [
    activity('card-cycle', '沿用帳單', { mode: 'card' }),
    activity('weekly', '每週優惠', { mode: 'weekly' }),
    activity('monthly', '每月優惠', { mode: 'monthly' }),
  ], [
    purchase('舊帳單消費', 'card-cycle', '2026-11-14', 10000),
    purchase('手動移到舊帳單的消費', 'weekly', '2026-11-29', 30000, '2026-11-15'),
    purchase('新的一週消費', 'weekly', '2026-11-30', 15000),
    purchase('十一月優惠消費', 'monthly', '2026-11-20', 20000),
  ])

  const billing = page.getByLabel('查看期別')
  const weekly = panel(page, '每週優惠')
  const monthly = panel(page, '每月優惠')
  const inherited = panel(page, '沿用帳單')
  const weeklyPeriod = weekly.getByLabel('每週優惠 活動額度期別', { exact: true })
  const monthlyPeriod = monthly.getByLabel('每月優惠 活動額度期別', { exact: true })
  await expect(billing).toHaveValue('2026-12-15')
  await expect(weeklyPeriod).toHaveValue('')
  await expect(weekly).toContainText('2026/11/30 – 2026/12/06')
  await expect(weekly.locator('.amount')).toHaveText('NT$ 4,850')
  await expect(monthly.locator('.amount')).toHaveText('NT$ 5,000')
  await expect(inherited.locator('.amount')).toHaveText('NT$ 5,000')

  await weeklyPeriod.selectOption('2026-11-29')
  await monthlyPeriod.selectOption('2026-11-30')
  await expect(weekly.getByText('歷史剩餘額度', { exact: true })).toBeVisible()
  await expect(weekly.locator('.amount')).toHaveText('NT$ 4,700')
  await expect(monthly.locator('.amount')).toHaveText('NT$ 4,800')
  await expect(page.locator('.purchase-list')).not.toContainText('手動移到舊帳單的消費')

  await billing.selectOption('2026-11-15')
  await expect(page.locator('.purchase-list')).toContainText('手動移到舊帳單的消費')
  await expect(weeklyPeriod).toHaveValue('2026-11-29')
  await expect(monthlyPeriod).toHaveValue('2026-11-30')
  await expect(weekly.locator('.amount')).toHaveText('NT$ 4,700')
  await expect(monthly.locator('.amount')).toHaveText('NT$ 4,800')
  await expect(inherited.locator('.amount')).toHaveText('NT$ 4,900')
})

test('opens an ended offer as history and recalculates its allowance after purchase edits and deletion', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-02T12:00:00+08:00') })
  await restore(page, [
    activity('season', '年末優惠', { mode: 'date-range', start: '2026-10-01', end: '2026-12-31' }),
    activity('upcoming', '下月優惠', { mode: 'date-range', start: '2027-02-01', end: '2027-02-28' }),
  ], [
    purchase('年底消費', 'season', '2026-12-31', 500000),
    purchase('十月消費', 'season', '2026-10-01', 20000),
  ])

  const season = panel(page, '年末優惠')
  const period = season.getByLabel('年末優惠 活動額度期別', { exact: true })
  await expect(season.getByText('活動已結束 · 2026/10/01 – 2026/12/31', { exact: true })).toBeVisible()
  await expect(season.locator('.amount')).toHaveCount(0)
  const upcoming = panel(page, '下月優惠')
  await expect(upcoming).toContainText('活動尚未開始 · 2027/02/01 – 2027/02/28')
  await expect(upcoming.locator('.amount')).toHaveCount(0)

  await period.selectOption('2026-12-31')
  await expect(season.getByText('歷史剩餘額度', { exact: true })).toBeVisible()
  await expect(season.locator('.amount')).toHaveText('NT$ 0')
  await expect(season.getByText('本期加碼已用完，下一筆建議換卡。')).toHaveCount(0)

  await page.getByRole('link', { name: '編輯 2026-12-31 消費', exact: true }).click()
  await page.getByLabel('消費金額（台幣）', { exact: true }).fill('150')
  await page.getByRole('button', { name: '儲存變更', exact: true }).click()
  await expect(page.locator('.purchase-list')).toContainText('NT$ 150')
  await period.selectOption('2026-12-31')
  await expect(season.locator('.amount')).toHaveText('NT$ 4,650')

  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: '刪除 2026-12-31 消費', exact: true }).click()
  await expect(page.locator('.purchase-list li')).toHaveCount(0)
  await expect(period).toHaveValue('2026-12-31')
  await expect(season.locator('.amount')).toHaveText('NT$ 4,800')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
