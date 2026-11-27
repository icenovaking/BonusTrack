<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { state, perform } from '../state'
import { previewQuotaCorrection, repository } from '../data/repository'
import { parseMoney, parseRate, deriveSpendLimit, money, inputMoney } from '../domain/money'
import type { QuotaCycle } from '../domain/models'
import { useForm } from '../composables/form'
import Icon from '../components/Icon.vue'
const route = useRoute(), router = useRouter()
const cardId = String(route.params.cardId), id = String(route.params.activityId ?? '')
const card = state.data.cards.find(value => value.id === cardId)
const savedActivity = computed(() => state.data.activities.find(value => value.id === id && value.cardId === cardId))
const existing = savedActivity.value
const name = ref(existing?.name ?? ''), cap = ref(existing ? inputMoney(existing.rewardCapMinor) : ''), rate = ref(existing ? inputMoney(existing.bonusRateBasisPoints) : '')
const note = ref(existing?.note ?? '')
const currentCycle = existing?.quotaCycle
const quotaMode = ref<QuotaCycle['mode']>(currentCycle?.mode ?? 'card')
const quotaStart = ref(currentCycle?.mode === 'date-range' ? currentCycle.start : '')
const quotaEnd = ref(currentCycle?.mode === 'date-range' ? currentCycle.end : '')
const locked = computed(() => state.data.transactions.some(value => value.activityId === id))
const preview = computed(() => { try { return money(deriveSpendLimit({ rewardCapMinor: parseMoney(cap.value), bonusRateBasisPoints: parseRate(rate.value) })) } catch { return '—' } })
const { error, dirty, submit } = useForm()
const correcting = ref(false)
const review = shallowRef<ReturnType<typeof previewQuotaCorrection>>()
const unlinkIds = ref<string[]>([])
const rule = computed<QuotaCycle>(() => quotaMode.value === 'date-range'
  ? { mode: 'date-range', start: quotaStart.value, end: quotaEnd.value }
  : { mode: quotaMode.value })
const needsReview = computed(() => correcting.value && JSON.stringify(rule.value) !== JSON.stringify(savedActivity.value?.quotaCycle ?? { mode: 'card' }))
function resetReview() {
  review.value = undefined
  unlinkIds.value = []
}
watch([name, note, cap, rate, rule], resetReview, { flush: 'sync' })
async function save() {
  await submit(async () => {
    if (!card || (id && !existing)) throw new Error('找不到卡片或活動。')
    if (needsReview.value && !review.value) {
      review.value = previewQuotaCorrection(state.data, id, rule.value)
      return
    }
    const latest = savedActivity.value
    const draft = { id: existing?.id ?? crypto.randomUUID(), cardId,
      name: existing && name.value === existing.name ? latest?.name ?? name.value : name.value,
      note: existing && note.value === existing.note ? latest?.note ?? note.value : note.value,
      rewardCapMinor: parseMoney(cap.value), bonusRateBasisPoints: parseRate(rate.value),
      quotaCycle: rule.value, archived: latest?.archived ?? false }
    const confirmation = review.value && { snapshot: review.value.snapshot, unlinkIds: unlinkIds.value }
    try {
      if (await perform(() => repository.saveActivity(draft, confirmation), '加碼活動已儲存')) await router.push(`/cards/${cardId}`)
    } catch (cause) {
      if (confirmation) {
        resetReview()
        state.data = await repository.load()
      }
      throw cause
    }
  })
}
</script>
<template>
  <section class="form-page">
    <div class="title-row"><h1>{{ existing ? '編輯加碼活動' : '新增加碼活動' }}</h1><RouterLink class="text-button back-link" :to="`/cards/${cardId}`"><Icon name="back" />返回卡片</RouterLink></div>
    <p class="lead">{{ card?.name }}</p>
    <form class="form-sheet activity-form" @submit.prevent="save" @input="dirty">
      <label>活動名稱<input v-model="name" required maxlength="100" placeholder="例如：日本指定商店" /></label>
      <label for="activity-note">備註（選填）<textarea id="activity-note" v-model="note" rows="3" aria-describedby="activity-note-help" /></label>
      <p id="activity-note-help" class="field-help activity-note-help">會顯示在首頁此活動下方</p>
      <div class="field-grid"><label>回饋上限（台幣）<input v-model="cap" :disabled="locked" required inputmode="decimal" placeholder="例如：500" /></label><label>加碼百分比（%）<input v-model="rate" :disabled="locked" required inputmode="decimal" placeholder="例如：6" /></label></div>
      <label>額度週期
        <select v-model="quotaMode" :disabled="locked && !correcting">
          <option value="card">沿用卡片週期</option>
          <option value="weekly">每週一重置</option>
          <option value="monthly">每月 1 日重置</option>
          <option value="date-range">指定日期區間</option>
        </select>
      </label>
      <template v-if="quotaMode === 'date-range'">
        <div class="field-grid">
          <label>開始日期<input v-model="quotaStart" type="date" min="1900-01-01" max="9998-12-31" :disabled="locked && !correcting" required /></label>
          <label>結束日期<input v-model="quotaEnd" type="date" min="1900-01-01" max="9998-12-31" :disabled="locked && !correcting" required /></label>
        </div>
        <p class="field-help">起訖日都計入，整段期間共用一份額度。</p>
      </template>
      <div class="calculation"><span>{{ quotaMode === 'date-range' ? '活動可刷上限' : '每期可刷上限' }}</span><strong>NT$ {{ preview }}</strong><p>回饋上限 ÷ 加碼百分比，無條件捨去至整元。</p></div>
      <p class="field-help">只填「加碼」百分比，不包含基本回饋。</p>
      <button v-if="locked && !correcting" type="button" class="text-button" @click="correcting = true">更正額度週期</button>
      <p v-if="locked" class="notice">已有消費紀錄，回饋上限與加碼百分比已鎖定。若優惠條件變更，請封存舊活動並新增活動。</p>
      <template v-if="review">
        <p role="status">將依新週期重新計算 {{ review.count }} 筆消費。</p>
        <fieldset v-if="review.outside.length">
          <legend>區間外消費（{{ review.outside.length }} 筆）</legend>
          <p class="field-help">可調整活動日期，或逐筆勾選以解除活動關聯。消費會保留在卡片紀錄。</p>
          <label v-for="item in review.outside" :key="item.id" class="radio-row"><input v-model="unlinkIds" type="checkbox" :value="item.id" />
            <span>{{ item.spentOn }} · NT$ {{ money(item.amountMinor) }} {{ item.note }}</span>
          </label>
        </fieldset>
        <button type="button" class="text-button" @click="resetReview">取消預覽</button>
      </template>
      <p v-if="error" role="alert" class="error">{{ error }}</p>
      <div class="form-actions"><button class="button primary" :disabled="state.busy || (!!review && unlinkIds.length !== review.outside.length)">{{ state.busy ? '儲存中…' : review ? '確認更正並儲存' : needsReview ? '預覽更正' : '儲存活動' }}</button></div>
    </form>
  </section>
</template>
