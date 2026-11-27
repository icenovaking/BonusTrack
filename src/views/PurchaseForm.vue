<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { state, perform } from '../state'
import { repository } from '../data/repository'
import { parseMoney, inputMoney } from '../domain/money'
import { periodLabel, resolvePeriod } from '../domain/periods'
import { useForm } from '../composables/form'
import Icon from '../components/Icon.vue'
const route = useRoute(), router = useRouter()
const cardId = String(route.params.cardId), id = String(route.params.purchaseId ?? '')
const card = state.data.cards.find(value => value.id === cardId)
const existing = state.data.transactions.find(value => value.id === id && value.cardId === cardId)
const spentOn = ref(existing?.spentOn ?? state.today), amount = ref(existing ? inputMoney(existing.amountMinor) : ''), note = ref(existing?.note ?? '')
const activities = computed(() => state.data.activities.filter(activity => {
  if (activity.cardId !== cardId || (activity.archived && activity.id !== existing?.activityId)) return false
  const cycle = activity.quotaCycle
  return cycle?.mode !== 'date-range' || (cycle.start <= spentOn.value && spentOn.value <= cycle.end)
}))
function defaultActivitySelection() {
  if (activities.value.length === 0) return 'unassigned'
  if (activities.value.length === 1) return `activity:${activities.value[0]!.id}`
  return ''
}
const activitySelection = ref(existing ? existing.activityId === null ? 'unassigned' : `activity:${existing.activityId}` : defaultActivitySelection())
const selectedActivity = computed(() => activities.value.find(activity => `activity:${activity.id}` === activitySelection.value))
const selectionExpired = ref(false)
let defaultedToUnassigned = !existing && activities.value.length === 0
watch(activities, () => {
  if (defaultedToUnassigned && activities.value.length) {
    activitySelection.value = defaultActivitySelection()
    defaultedToUnassigned = false
  } else if (activitySelection.value.startsWith('activity:') && !selectedActivity.value) {
    activitySelection.value = ''
    selectionExpired.value = true
  } else if (!activitySelection.value && !selectionExpired.value && activities.value.length === 1) {
    activitySelection.value = defaultActivitySelection()
  }
})
function chooseActivity() {
  defaultedToUnassigned = false
  selectionExpired.value = false
}
const offset = ref(existing?.overridePeriodEnd && card ? [-1, 0, 1].find(value => resolvePeriod(card, existing.spentOn, value).end === existing.overridePeriodEnd) ?? 0 : 0)
const periods = computed(() => {
  try { return card ? [-1, 0, 1].map(value => ({ offset: value, period: resolvePeriod(card, spentOn.value, value) })) : [] } catch { return [] }
})
const { error, dirty, submit } = useForm()
async function save() {
  await submit(async () => {
    if (!card || (id && !existing)) throw new Error('找不到卡片或消費紀錄。')
    if (!activitySelection.value) throw new Error('請選擇一個加碼活動，或選擇不適用加碼。')
    const assignedPeriod = resolvePeriod(card, spentOn.value, offset.value)
    if (await perform(() => repository.saveTransaction({ id: existing?.id ?? crypto.randomUUID(), cardId, activityId: activitySelection.value === 'unassigned' ? null : activitySelection.value.slice('activity:'.length), spentOn: spentOn.value, amountMinor: parseMoney(amount.value, true), note: note.value.trim(), overridePeriodEnd: offset.value === 0 ? null : assignedPeriod.end }), existing ? '消費已更新，額度已重新計算' : '消費已記錄，額度已更新')) await router.push({ path: `/cards/${cardId}`, query: { period: assignedPeriod.end } })
  })
}
</script>
<template>
  <section class="form-page">
    <div class="title-row"><h1>{{ existing ? '編輯消費' : '新增消費' }}</h1><RouterLink class="text-button back-link" :to="`/cards/${cardId}`"><Icon name="back" />返回卡片</RouterLink></div>
    <p class="lead">{{ card?.name }}</p>
    <form class="form-sheet purchase-form" @submit.prevent="save" @input="dirty" @change="dirty">
      <label class="amount-field">消費金額（台幣）<div class="money-input"><span>NT$</span><input v-model="amount" inputmode="decimal" required placeholder="0" autocomplete="off" aria-label="消費金額（台幣）" /></div></label>
      <label>消費日期<input type="date" v-model="spentOn" :max="state.today" min="1900-01-01" required /></label>
      <label for="purchase-activity">適用加碼活動
        <select id="purchase-activity" v-model="activitySelection" required aria-describedby="purchase-activity-help" @change="chooseActivity">
          <option disabled value="">請選擇活動</option>
          <option v-for="activity in activities" :key="activity.id" :value="`activity:${activity.id}`">{{ activity.name }} · +{{ activity.bonusRateBasisPoints / 100 }}%{{ activity.archived ? '（已封存）' : '' }}</option>
          <option value="unassigned">不適用加碼</option>
        </select>
        <span id="purchase-activity-help" class="field-help" aria-live="polite">{{ selectionExpired ? '原選活動不適用於這個消費日期，請重新選擇。' : '每筆最多選一個活動，不適用加碼的消費不扣額度。' }}</span>
      </label>
      <label>備註（選填）<input v-model="note" placeholder="例如：藥妝店、晚餐" maxlength="1000" /></label>
      <details class="period-adjust"><summary>調整所屬期別</summary><p class="field-help">依消費日期自動歸期。若銀行列入前一期或下一期，可在此調整。</p><label>所屬期別<select v-model="offset"><option v-for="option in periods" :key="option.offset" :value="option.offset">{{ option.offset === 0 ? '自動' : option.offset === -1 ? '前一期' : '下一期' }} · {{ periodLabel(option.period) }}</option></select></label></details>
      <p class="field-help" v-if="periods.length">帳單期別：{{ periodLabel(resolvePeriod(card!, spentOn, offset)) }}<template v-if="selectedActivity?.quotaCycle && selectedActivity.quotaCycle.mode !== 'card'">。活動額度依消費日期計算。</template></p>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <div class="form-actions"><button class="button primary" :disabled="state.busy || !card || (!existing && card.archived)"><Icon name="check" />{{ state.busy ? '儲存中…' : existing ? '儲存變更' : '儲存消費' }}</button></div>
    </form>
  </section>
</template>
