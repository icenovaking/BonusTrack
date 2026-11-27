<script setup lang="ts">
import { computed, ref } from 'vue'
import { state } from '../state'
import { calculateRemaining, deriveSpendLimit, money } from '../domain/money'
import { periodLabel, purchaseQuotaPeriod, resolvePeriod, resolveQuotaPeriod } from '../domain/periods'
import type { Purchase } from '../domain/models'
import Icon from '../components/Icon.vue'
const showArchived = ref(false)
const purchasesByActivity = computed(() => {
  const groups = new Map<string, Purchase[]>()
  for (const purchase of state.data.transactions) {
    if (purchase.activityId === null) continue
    const purchases = groups.get(purchase.activityId)
    if (purchases) purchases.push(purchase)
    else groups.set(purchase.activityId, [purchase])
  }
  return groups
})
const cards = computed(() => state.data.cards.filter(card => card.archived === showArchived.value).map(card => {
  const billingPeriod = resolvePeriod(card, state.today)
  const activities = state.data.activities.filter(activity => activity.cardId === card.id && !activity.archived).map(activity => {
    const cycle = activity.quotaCycle
    const independent = cycle !== undefined && cycle.mode !== 'card'
    const period = independent ? resolveQuotaPeriod(card, cycle, state.today) : billingPeriod
    const limit = deriveSpendLimit(activity)
    const remaining = period && calculateRemaining(limit, (purchasesByActivity.value.get(activity.id) ?? [])
      .filter(purchase => purchaseQuotaPeriod(card, cycle, purchase)?.end === period.end))
    const dates = period ?? (cycle?.mode === 'date-range' ? cycle : billingPeriod)
    const status = !period && cycle?.mode === 'date-range'
      ? (state.today < cycle.start ? '活動尚未開始' : '活動已結束')
      : ''
    return { activity, independent, dates, status, limit, remaining }
  })
  return { card, billingPeriod, activities, hasIndependentQuota: activities.some(row => row.independent) }
}))
</script>
<template>
  <section>
    <div class="page-heading">
      <div><h1>活動加碼追蹤</h1></div>
      <RouterLink v-if="showArchived || cards.length" class="button primary" to="/cards/new"><Icon name="plus" />新增卡片</RouterLink>
    </div>
    <div class="list-toolbar"><span>{{ showArchived ? '已封存' : '使用中' }} <span class="count">{{ cards.length }}</span></span><button class="text-button" @click="showArchived = !showArchived">{{ showArchived ? '查看使用中卡片' : '查看已封存卡片' }}</button></div>
    <div v-if="!cards.length" class="empty-state" :class="{ 'home-empty-active': !showArchived }">
      <span class="empty-icon"><Icon :name="showArchived ? 'archive' : 'wallet'" /></span>
      <template v-if="showArchived">
        <h2>還沒有封存卡片</h2>
        <p>封存後的卡片與消費紀錄會留在這裡。</p>
      </template>
      <RouterLink v-else class="button primary" to="/cards/new"><Icon name="plus" />新增卡片</RouterLink>
    </div>
    <div v-else class="card-grid">
      <RouterLink v-for="({ card, billingPeriod, activities, hasIndependentQuota }, index) in cards" :key="card.id" :to="`/cards/${card.id}`" class="credit-card" :aria-label="`查看 ${card.name}`" :aria-describedby="`card-description-${index}`">
        <span class="sr-only" :id="`card-description-${index}`">
          帳單期別 {{ periodLabel(billingPeriod) }}。
          <template v-for="{ activity, independent, dates, status, remaining, limit } in activities" :key="activity.id">
            {{ activity.name }}<template v-if="activity.note">，備註：{{ activity.note }}</template>。
            <template v-if="independent">活動期別 {{ periodLabel(dates) }}。</template>
            <template v-if="remaining !== null">剩餘可刷台幣 {{ money(remaining) }} 元，本期上限 {{ money(limit) }} 元。{{ remaining === 0 ? '已用完，建議換卡。' : '' }}</template>
            <template v-else>{{ status }}。</template>
          </template>
        </span>
        <div class="card-heading"><span class="card-symbol"><Icon name="cards" /></span><h2>{{ card.name }}</h2><Icon name="arrow" /></div>
        <p class="period-caption"><template v-if="hasIndependentQuota">帳單期別 </template>{{ periodLabel(billingPeriod) }}</p>
        <div v-if="!activities.length" class="card-no-activity">{{ card.archived ? '查看保留的活動與消費紀錄' : '還沒有加碼活動，點此開始設定' }}</div>
        <div v-for="{ activity, independent, dates, status, remaining, limit } in activities" :key="activity.id" class="allowance-row">
          <div class="activity-name"><span>{{ activity.name }}</span><span class="rate">+{{ activity.bonusRateBasisPoints / 100 }}%</span></div>
          <p v-if="activity.note" class="activity-note">{{ activity.note }}</p>
          <p v-if="independent || hasIndependentQuota" class="field-help">活動期別 {{ periodLabel(dates) }}</p>
          <template v-if="remaining !== null">
            <span class="amount-label">剩餘可刷</span><div class="amount" :class="{ exhausted: remaining === 0 }"><span>NT$</span> {{ money(remaining) }}</div>
            <div class="allowance-foot"><span>本期上限 NT$ {{ money(limit) }}</span><span v-if="remaining === 0" class="exhausted">已用完，建議換卡</span></div>
          </template>
          <p v-else>{{ status }}</p>
        </div>
      </RouterLink>
    </div>
    <p class="local-note"><Icon name="shield" />定期備份</p>
  </section>
</template>
