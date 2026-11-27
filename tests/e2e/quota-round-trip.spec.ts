import { expect, test, type Page } from '@playwright/test'

test.use({ timezoneId: 'Asia/Taipei', viewport: { width: 320, height: 750 } })

async function createActivity(page: Page, name: string, mode: 'weekly' | 'date-range') {
  await page.getByRole('link', { name: '新增活動', exact: true }).click()
  await page.getByLabel('活動名稱').fill(name)
  await page.getByLabel('回饋上限（台幣）').fill('500')
  await page.getByLabel('加碼百分比（%）').fill('10')
  await page.getByLabel('額度週期').selectOption(mode)
  if (mode === 'date-range') {
    await page.getByLabel('開始日期').fill('2026-11-01')
    await page.getByLabel('結束日期').fill('2026-11-29')
  }
  await page.getByRole('button', { name: '儲存活動' }).click()
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
}

async function recordPurchase(page: Page, name: string, amount: string) {
  await page.getByRole('link', { name: '新增消費', exact: true }).click()
  await page.getByLabel('消費日期').fill('2026-11-29')
  await page.getByLabel('消費金額（台幣）', { exact: true }).fill(amount)
  await page.getByLabel('適用加碼活動').selectOption({ label: `${name} · +10%` })
  await page.getByRole('button', { name: '儲存消費' }).click()
  await expect(page.locator('.purchase-list')).toContainText(name)
}

async function restore(page: Page, file: string | { name: string; mimeType: string; buffer: Buffer }) {
  await page.getByLabel('選擇 JSON 備份').setInputFiles(file)
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: '確認取代全部資料' }).click()
  await expect(page.getByRole('status').filter({ hasText: '備份已還原' })).toBeVisible()
}

test('creates quota rules, rolls over periods and restores an ended offer with its backdated purchase', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-29T12:00:00+08:00') })
  await page.goto('/#/cards/new')
  await page.getByLabel('卡片名稱').fill('週期往返卡')
  await page.getByRole('button', { name: '儲存卡片' }).click()
  await createActivity(page, '每週優惠', 'weekly')
  await createActivity(page, '單次優惠', 'date-range')
  await recordPurchase(page, '每週優惠', '200')
  const weekly = page.locator('.activity-panel').filter({ has: page.getByRole('heading', { name: '每週優惠' }) })
  const seasonal = page.locator('.activity-panel').filter({ has: page.getByRole('heading', { name: '單次優惠' }) })
  await expect(weekly.locator('.amount')).toHaveText('NT$ 4,800')
  await expect(seasonal.locator('.amount')).toHaveText('NT$ 5,000')

  await page.clock.setSystemTime(new Date('2026-11-30T12:00:00+08:00'))
  await page.clock.runFor(30001)
  await expect(weekly.locator('.amount')).toHaveText('NT$ 5,000')
  await expect(seasonal).toContainText('活動已結束')
  await expect(seasonal.locator('.amount')).toHaveCount(0)
  await recordPurchase(page, '單次優惠', '350')
  const detailUrl = page.url()

  await page.goto('/#/settings')
  const pendingDownload = page.waitForEvent('download')
  await page.getByRole('button', { name: '匯出 JSON 備份' }).click()
  const download = await pendingDownload
  await restore(page, {
    name: 'empty.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ schemaVersion: 1, exportedAt: '2026-11-30T04:00:00.000Z', cards: [], activities: [], transactions: [] })),
  })
  await page.goto('/')
  await expect(page.getByRole('link', { name: '查看 週期往返卡' })).toHaveCount(0)
  await page.goto('/#/settings')
  await restore(page, (await download.path())!)

  await page.goto(detailUrl)
  await expect(weekly.locator('.amount')).toHaveText('NT$ 5,000')
  await expect(seasonal).toContainText('活動已結束')
  await seasonal.getByLabel('活動額度期別').selectOption('2026-11-29')
  await expect(seasonal).toContainText('2026/11/01 – 2026/11/29')
  await expect(seasonal.locator('.amount')).toHaveText('NT$ 4,650')
  await expect(page.locator('.purchase-list')).toContainText('NT$ 350')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
