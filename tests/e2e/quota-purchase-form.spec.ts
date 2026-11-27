import { expect, test, type Page } from '@playwright/test'
import type { QuotaCycle } from '../../src/domain/models'

test.use({ timezoneId: 'Asia/Taipei' })

const cardId = 'quota-purchase-card'
const cardPath = `/#/cards/${cardId}`
const activityName = '通路加碼'

async function restoreActivity(page: Page, quotaCycle: QuotaCycle, additionalCycle?: QuotaCycle) {
  const activity = { id: 'offer', cardId, name: activityName, rewardCapMinor: 50000, bonusRateBasisPoints: 500, archived: false, quotaCycle }
  const data = {
    schemaVersion: 1,
    exportedAt: '2026-10-01T04:00:00.000Z',
    cards: [{ id: cardId, name: '活動消費測試卡', cycleMode: 'billing-day', closingDay: 15, archived: false }],
    activities: [
      activity,
      ...(additionalCycle ? [{ ...activity, id: 'seasonal', name: '限期加碼', quotaCycle: additionalCycle }] : []),
    ],
    transactions: [],
  }
  await page.goto('/#/settings')
  await page.getByLabel('選擇 JSON 備份').setInputFiles({
    name: 'quota-purchases.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(data)),
  })
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: '確認取代全部資料' }).click()
  await expect(page.getByRole('status').filter({ hasText: '備份已還原' })).toBeVisible()
  await page.goto(cardPath)
}

test('preselects the sole eligible activity when a new purchase date narrows the choices', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-01T12:00:00+08:00') })
  await restoreActivity(page, { mode: 'weekly' }, { mode: 'date-range', start: '2027-01-01', end: '2027-01-10' })
  await page.getByRole('link', { name: '新增消費', exact: true }).click()
  const activity = page.getByLabel('適用加碼活動')
  const date = page.getByLabel('消費日期', { exact: true })
  const seasonal = page.getByRole('option', { name: '限期加碼 · +5%', exact: true })

  await expect(seasonal).toHaveCount(1)
  await expect(activity).toHaveValue('')
  await date.fill('2026-12-31')
  await expect(seasonal).toHaveCount(0)
  await expect(activity).toHaveValue('activity:offer')

  await activity.selectOption('unassigned')
  await date.fill('2027-01-01')
  await expect(seasonal).toHaveCount(1)
  await date.fill('2026-12-31')
  await expect(seasonal).toHaveCount(0)
  await expect(activity).toHaveValue('unassigned')

  await date.fill('2027-01-01')
  await activity.selectOption('activity:seasonal')
  await date.fill('2026-12-31')
  await expect(seasonal).toHaveCount(0)
  await expect(activity).toHaveValue('')
  await expect(page.getByText('原選活動不適用於這個消費日期，請重新選擇。')).toBeVisible()
})

test('backdates a purchase into an ended activity and clears attribution outside the range', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-01T12:00:00+08:00') })
  await restoreActivity(page, { mode: 'date-range', start: '2026-10-01', end: '2026-12-31' })
  const addPurchase = page.getByRole('link', { name: '新增消費', exact: true })
  const date = page.getByLabel('消費日期', { exact: true })
  const activity = page.getByLabel('適用加碼活動')
  const activityOption = page.getByRole('option', { name: `${activityName} · +5%`, exact: true })
  const amount = page.getByLabel('消費金額（台幣）', { exact: true })
  const save = page.getByRole('button', { name: '儲存消費', exact: true })
  const purchases = page.locator('.purchase-list')

  await addPurchase.click()
  await expect(activityOption).toHaveCount(0)
  await date.fill('2026-12-31')
  await expect(activityOption).toHaveCount(1)
  await expect(activity).toHaveValue('activity:offer')
  await amount.fill('100')
  await save.click()
  await expect(purchases.locator('li')).toHaveCount(1)
  await expect(purchases).toContainText('2026/12/31')
  await expect(purchases).toContainText(activityName)

  await addPurchase.click()
  await date.fill('2026-12-31')
  await expect(activity).toHaveValue('activity:offer')
  await date.fill('2027-01-01')
  await expect(activityOption).toHaveCount(0)
  await expect(activity).toHaveValue('')
  await expect(page.getByText('原選活動不適用於這個消費日期，請重新選擇。')).toBeVisible()
  await amount.fill('50')
  await save.click()
  await expect(page.getByRole('heading', { name: '新增消費', exact: true })).toBeVisible()
  await activity.selectOption('unassigned')
  await date.fill('2026-12-31')
  await expect(activityOption).toHaveCount(1)
  await expect(activity).toHaveValue('unassigned')
  await date.fill('2027-01-01')
  await save.click()
  await expect(purchases.locator('li')).toHaveCount(2)
  await expect(purchases.locator('li').filter({ hasText: '2027/01/01' })).toContainText('不適用加碼')
})

test('a manual billing override moves purchase history without moving a weekly quota deduction', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-29T12:00:00+08:00') })
  await restoreActivity(page, { mode: 'weekly' })
  const weeklyAmount = page.locator('.activity-panel').filter({ has: page.getByRole('heading', { name: activityName, exact: true }) }).locator('.amount')
  const purchases = page.locator('.purchase-list')

  await page.getByRole('link', { name: '新增消費', exact: true }).click()
  await page.getByLabel('消費金額（台幣）', { exact: true }).fill('100')
  await page.getByText('調整所屬期別', { exact: true }).click()
  await page.getByRole('combobox', { name: '所屬期別', exact: true }).selectOption('1')
  await expect(page.getByText(/活動額度依消費日期計算/)).toBeVisible()
  await page.getByRole('button', { name: '儲存消費', exact: true }).click()
  await expect(page).toHaveURL(/period=2027-01-15$/)
  await expect(purchases).toContainText('手動歸期')
  await expect(purchases).toContainText('2026/11/29')
  await expect(weeklyAmount).toHaveText('NT$ 9,900')

  await page.goto(`${cardPath}?period=2026-12-15`)
  await expect(purchases.locator('li')).toHaveCount(0)
  await expect(weeklyAmount).toHaveText('NT$ 9,900')
  await page.clock.setSystemTime(new Date('2026-11-30T12:00:00+08:00'))
  await page.clock.runFor(30001)
  await expect(weeklyAmount).toHaveText('NT$ 10,000')
})
