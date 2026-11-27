import { expect, test, type Page } from '@playwright/test'

test.use({ timezoneId: 'Asia/Taipei', viewport: { width: 320, height: 750 } })

async function setLocalDate(page: Page, date: string) {
  await page.clock.setSystemTime(new Date(`${date}T12:00:00+08:00`))
  await page.clock.runFor(30001)
}

test('home resets weekly and monthly quotas independently and ends a one-time offer', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-09-30T12:00:00+08:00') })
  const cardId = 'mixed-card'
  const activity = { cardId, rewardCapMinor: 60000, bonusRateBasisPoints: 1000, archived: false }
  const backup = {
    schemaVersion: 1,
    exportedAt: '2026-11-29T12:00:00+08:00',
    cards: [{ id: cardId, name: '多週期卡', cycleMode: 'billing-day', closingDay: 15, archived: false }],
    activities: [
      { ...activity, id: 'weekly', name: '週加碼', quotaCycle: { mode: 'weekly' } },
      { ...activity, id: 'monthly', name: '月加碼', quotaCycle: { mode: 'monthly' } },
      { ...activity, id: 'seasonal', name: '季節活動', quotaCycle: { mode: 'date-range', start: '2026-10-01', end: '2026-12-31' } },
    ],
    transactions: [
      { id: 'p1', cardId, activityId: 'weekly', spentOn: '2026-11-29', amountMinor: 10000, note: '', overridePeriodEnd: null },
      { id: 'p2', cardId, activityId: 'monthly', spentOn: '2026-11-29', amountMinor: 20000, note: '', overridePeriodEnd: null },
      { id: 'p3', cardId, activityId: 'seasonal', spentOn: '2026-10-01', amountMinor: 400000, note: '', overridePeriodEnd: null },
    ],
  }
  await page.goto('/#/settings')
  await page.getByLabel('選擇 JSON 備份').setInputFiles({
    name: 'mixed-cycles.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
  })
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: '確認取代全部資料' }).click()
  await expect(page.getByRole('status').filter({ hasText: '備份已還原' })).toBeVisible()
  await page.goto('/')

  const link = page.getByRole('link', { name: '查看 多週期卡' })
  const row = (name: string) => link.locator('.allowance-row').filter({ hasText: name })
  const weekly = row('週加碼')
  const monthly = row('月加碼')
  const seasonal = row('季節活動')
  await expect(seasonal).toContainText('活動尚未開始')
  await expect(seasonal.locator('.amount')).toHaveCount(0)

  await setLocalDate(page, '2026-10-01')
  await expect(seasonal.locator('.amount')).toHaveText('NT$ 2,000')
  await setLocalDate(page, '2026-11-01')
  await expect(seasonal.locator('.amount')).toHaveText('NT$ 2,000')
  await setLocalDate(page, '2026-11-29')
  await expect(seasonal.locator('.amount')).toHaveText('NT$ 2,000')
  await expect(weekly).toContainText('2026/11/23 – 2026/11/29')
  await expect(weekly.locator('.amount')).toHaveText('NT$ 5,900')
  await expect(monthly.locator('.amount')).toHaveText('NT$ 5,800')

  await setLocalDate(page, '2026-11-30')
  await expect(weekly.locator('.amount')).toHaveText('NT$ 6,000')
  await expect(monthly.locator('.amount')).toHaveText('NT$ 5,800')
  await setLocalDate(page, '2026-12-01')
  await expect(monthly.locator('.amount')).toHaveText('NT$ 6,000')
  await expect(seasonal.locator('.amount')).toHaveText('NT$ 2,000')
  await expect(link).toHaveAccessibleDescription(/週加碼。\s*活動期別 2026\/11\/30 – 2026\/12\/06/)

  await setLocalDate(page, '2027-01-01')
  await expect(seasonal).toContainText('2026/10/01 – 2026/12/31')
  await expect(seasonal).toContainText('活動已結束')
  await expect(seasonal.locator('.amount')).toHaveCount(0)
  await expect(link).toHaveAccessibleDescription(/季節活動。\s*活動期別 2026\/10\/01 – 2026\/12\/31。\s*活動已結束/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
