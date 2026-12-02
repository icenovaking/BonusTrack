<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { state, perform } from '../state'
import { previewActivityAllowanceReset, repository } from '../data/repository'
import { calculateRemaining, deriveSpendLimit, money } from '../domain/money'
import { periodEnding, periodLabel, resolvePeriod, purchasePeriod, purchaseQuotaPeriod, resolveQuotaPeriod, type Period } from '../domain/periods'
import type { Activity, Purchase } from '../domain/models'
import Icon from '../components/Icon.vue'
const route = useRoute()
const cardId = String(route.params.cardId)
const card = computed(() => state.data.cards.find(value => value.id === cardId))
const chosenEnd = ref(String(route.query.period ?? ''))
const chosenActivityPeriods = ref(new Map<string, Period>())
const error = ref('')
const activities = computed(() => state.data.activities.filter(value => value.cardId === cardId))
const billingPeriod = computed(() => card.value ? resolvePeriod(card.value, state.today) : null)
const period = computed(() => {
  if (!card.value || !chosenEnd.value) return billingPeriod.value
  try { return periodEnding(card.value, chosenEnd.value) } catch { return billingPeriod.value }
})
const billingEntries = computed(() => {
  const currentCard = card.value
  if (!currentCard) return []
  return state.data.transactions.filter(value => value.cardId === cardId)
    .map(purchase => ({ purchase, period: purchasePeriod(currentCard, purchase) }))
})
const periodOptions = computed(() => {
  if (!billingPeriod.value || !period.value) return []
  const periods = new Map([[billingPeriod.value.end, billingPeriod.value], [period.value.end, period.value]])
  for (const entry of billingEntries.value) periods.set(entry.period.end, entry.period)
  return [...periods.values()].sort((a, b) => b.end.localeCompare(a.end))
})
const purchases = computed(() => billingEntries.value.filter(entry => entry.period.end === period.value?.end)
  .map(entry => entry.purchase)
  .sort((a, b) => b.spentOn.localeCompare(a.spentOn) || b.id.localeCompare(a.id)))

const quotaEntries = computed(() => {
  const entries = new Map<string, Map<string, { period: Period; purchases: Purchase[] }>>()
  const currentCard = card.value
  if (!currentCard) return entries
  const byId = new Map(activities.value.map(activity => [activity.id, activity]))
  for (const entry of billingEntries.value) {
    const { purchase } = entry
    const activity = purchase.activityId === null ? undefined : byId.get(purchase.activityId)
    if (!activity) continue
    const cycle = activity.quotaCycle
    const quotaPeriod = !cycle || cycle.mode === 'card' ? entry.period : purchaseQuotaPeriod(currentCard, cycle, purchase)
    if (!quotaPeriod) continue
    let periods = entries.get(activity.id)
    if (!periods) {
      periods = new Map()
      entries.set(activity.id, periods)
    }
    let group = periods.get(quotaPeriod.end)
    if (!group) {
      group = { period: quotaPeriod, purchases: [] }
      periods.set(quotaPeriod.end, group)
    }
    group.purchases.push(purchase)
  }
  return entries
})

const allowances = computed(() => {
  const currentCard = card.value
  if (!currentCard) return []
  return activities.value.map(activity => {
    const cycle = activity.quotaCycle
    const inherited = !cycle || cycle.mode === 'card'
    const current = inherited ? billingPeriod.value : resolveQuotaPeriod(currentCard, cycle, state.today)
    const selected = chosenActivityPeriods.value.get(activity.id)
    const selectedHistory = selected && selected.end < (current?.end ?? state.today) ? selected : undefined
    const chosen = inherited ? period.value : selectedHistory
    const displayed = chosen ?? current
    const groups = quotaEntries.value.get(activity.id)
    const history = new Map<string, Period>()
    if (!inherited && cycle.mode !== 'date-range' && current) {
      for (const group of groups?.values() ?? []) {
        if (group.period.end < current.end) history.set(group.period.end, group.period)
      }
    }
    const inactiveRange = cycle?.mode === 'date-range' && !current ? cycle : null
    const rangeStatus = inactiveRange ? state.today < inactiveRange.start ? '活動尚未開始' : '活動已結束' : ''
    if (inactiveRange && state.today > inactiveRange.end) history.set(inactiveRange.end, inactiveRange)
    if (!inherited && chosen && chosen.end !== current?.end) history.set(chosen.end, chosen)
    const past = displayed && (!current || displayed.end < current.end)
    const limit = deriveSpendLimit(activity)
    const remaining = displayed ? calculateRemaining(limit, groups?.get(displayed.end)?.purchases ?? []) : null
    return {
      activity, current, displayed, inactiveRange, rangeStatus, limit, remaining,
      chosenEnd: chosen?.end ?? '',
      history: [...history.values()].sort((a, b) => b.end.localeCompare(a.end)),
      historical: Boolean(past),
      canReset: Boolean(current && groups?.get(current.end)?.purchases.length),
      exhausted: remaining === 0 && displayed?.end === current?.end && !activity.archived && !currentCard.archived,
    }
  })
})
function selectActivityPeriod(id: string, history: Period[], selectedEnd: string) {
  const selected = history.find(option => option.end === selectedEnd)
  if (selected) chosenActivityPeriods.value.set(id, selected)
  else chosenActivityPeriods.value.delete(id)
}

const activityName = (purchase: Purchase) => activities.value.find(value => value.id === purchase.activityId)?.name ?? '不適用加碼'
async function action(operation: () => Promise<boolean | void>) { error.value = ''; try { await operation() } catch (cause) { error.value = cause instanceof Error ? cause.message : '操作失敗，請重試。' } }
async function archiveActivity(activity: Activity) { if (confirm(activity.archived ? '恢復使用此活動？' : '封存此活動並保留歷史紀錄？')) await action(() => perform(() => repository.saveActivity({ ...activity, archived: !activity.archived }), '活動狀態已更新')) }
async function removeActivity(activity: Activity) { if (confirm('確定刪除此活動？')) await action(() => perform(() => repository.deleteActivity(activity.id), '活動已刪除')) }
async function removePurchase(purchase: Purchase) { if (confirm(`刪除 ${purchase.spentOn} 的 NT$ ${money(purchase.amountMinor)} 消費？`)) await action(() => perform(() => repository.deleteTransaction(purchase.id), '消費已刪除，額度已更新')) }
async function resetActivityAllowance(activity: Activity, event: MouseEvent) {
  const target = previewActivityAllowanceReset(state.data, cardId, activity.id, state.today)
  if (!target || state.busy) return
  const message = `要重置「${target.activityName}」的本期額度嗎？\n` +
    `${periodLabel(target.period)} 期間共 ${target.purchaseIds.length} 筆消費將永久刪除，剩餘可刷金額會恢復為本期上限。`
  if (!confirm(message)) return

  const button = event.currentTarget as HTMLButtonElement
  const summary = button.closest('details')?.querySelector('summary')
  await action(async () => {
    const saved = await perform(() => repository.resetActivityAllowance(target), '本期額度已重置')
    if (!saved) return
    if (!activity.quotaCycle || activity.quotaCycle.mode === 'card') chosenEnd.value = ''
    else chosenActivityPeriods.value.delete(activity.id)
    if (document.activeElement === button || document.activeElement === document.body) summary?.focus()
  })
}
</script>
<template>
  <section v-if="card && period">
    <div class="page-heading detail-heading">
      <div class="title-row"><h1>{{ card.name }}</h1><RouterLink class="text-button back-link" to="/"><Icon name="back" />我的卡片</RouterLink></div>
      <p v-if="card.archived" class="lead">已封存</p>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <div class="section-heading allowance-heading"><h2>加碼額度</h2><div class="card-detail-actions"><RouterLink class="text-button" :to="`/cards/${cardId}/edit`"><Icon name="edit" />卡片設定</RouterLink><RouterLink v-if="!card.archived" class="text-button" :to="`/cards/${cardId}/activities/new`"><Icon name="plus" />新增活動</RouterLink></div></div>
    <label class="period-select">帳單期間（查看期別）<select :value="period.end" @change="chosenEnd = ($event.target as HTMLSelectElement).value"><option v-for="option in periodOptions" :key="option.end" :value="option.end">{{ periodLabel(option) }}</option></select></label>
    <div class="detail-allowances" v-if="activities.length">
      <section class="activity-panel" v-for="{ activity, current, displayed, inactiveRange, rangeStatus, limit, remaining, chosenEnd: activityEnd, history, historical, canReset, exhausted } in allowances" :key="activity.id">
        <div class="activity-name"><h3>{{ activity.name }}</h3><span class="rate">{{ activity.archived ? '已封存' : `+${activity.bonusRateBasisPoints / 100}%` }}</span></div>
        <label v-if="history.length" class="period-select">
          活動額度期別
          <select :aria-label="`${activity.name} 活動額度期別`" :value="activityEnd"
            @change="selectActivityPeriod(activity.id, history, ($event.target as HTMLSelectElement).value)">
            <option value="">{{ current ? '目前活動期間' : rangeStatus }}</option>
            <option v-for="option in history" :key="option.end" :value="option.end">{{ periodLabel(option) }}</option>
          </select>
        </label>
        <p v-if="inactiveRange" class="muted">{{ rangeStatus }} · {{ periodLabel(inactiveRange) }}</p>
        <p v-else-if="displayed" class="muted">活動期間 {{ periodLabel(displayed) }}</p>
        <template v-if="remaining !== null">
          <span class="amount-label">{{ historical ? '歷史剩餘額度' : '剩餘可刷' }}</span>
          <div class="amount" :class="{ exhausted: remaining === 0 }"><span>NT$</span> {{ money(remaining) }}</div>
          <p class="muted">{{ historical ? '該期上限' : '本期上限' }} NT$ {{ money(limit) }}</p>
          <p class="notice" v-if="exhausted">本期加碼已用完，下一筆建議換卡。</p>
        </template>
        <details class="management">
          <summary>管理活動</summary>
          <div class="management-actions">
            <RouterLink class="text-button" :to="`/cards/${cardId}/activities/${activity.id}/edit`">編輯</RouterLink>
            <button class="text-button" :disabled="state.busy" @click="archiveActivity(activity)">{{ activity.archived ? '恢復使用' : '封存' }}</button>
            <button v-if="canReset" class="text-button danger" :disabled="state.busy" @click="resetActivityAllowance(activity, $event)">重置本期額度</button>
            <button v-if="!state.data.transactions.some(p => p.activityId === activity.id)" class="text-button danger" :disabled="state.busy" @click="removeActivity(activity)">刪除活動</button>
          </div>
        </details>
      </section>
    </div>
    <div class="empty-inline" v-else><h3>先加入一個加碼活動</h3><RouterLink v-if="!card.archived" class="button secondary" :to="`/cards/${cardId}/activities/new`">新增加碼活動</RouterLink></div>
    <div class="section-heading history-heading"><h2>消費紀錄 <span class="count">{{ purchases.length }}</span></h2><span class="muted">依消費日期排序</span></div>
    <div class="empty-inline" v-if="!purchases.length"><Icon name="wallet" /><h3>這一期還沒有消費</h3></div>
    <ul class="purchase-list" v-else><li v-for="purchase in purchases" :key="purchase.id"><div class="purchase-info"><span class="purchase-date">{{ purchase.spentOn.replaceAll('-', '/') }}<span v-if="purchase.overridePeriodEnd" class="manual-tag">手動歸期</span></span><strong>{{ activityName(purchase) }}</strong><p v-if="purchase.note">{{ purchase.note }}</p></div><div class="purchase-value"><strong>NT$ {{ money(purchase.amountMinor) }}</strong><div class="purchase-actions"><RouterLink class="text-button" :to="`/cards/${cardId}/purchases/${purchase.id}/edit`" :aria-label="`編輯 ${purchase.spentOn} 消費`">編輯</RouterLink><button class="text-button danger" :disabled="state.busy" @click="removePurchase(purchase)" :aria-label="`刪除 ${purchase.spentOn} 消費`">刪除</button></div></div></li></ul>
    <div class="mobile-action" v-if="!card.archived"><RouterLink class="button primary" :to="`/cards/${cardId}/purchases/new`"><Icon name="plus" />新增消費</RouterLink></div>
  </section>
  <section class="empty-state" v-else><div class="title-row"><h1>找不到卡片</h1><RouterLink class="text-button back-link" to="/" aria-label="返回我的卡片"><Icon name="back" />我的卡片</RouterLink></div></section>
</template>
