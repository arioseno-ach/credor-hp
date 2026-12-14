<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    active?: boolean
    autoAdvance?: boolean
    durationMs?: number
  }>(),
  {
    active: true,
    autoAdvance: true,
    durationMs: 4500,
  },
)

const scene = defineModel<number>('scene', { default: 0 })
const emit = defineEmits<{
  interact: []
}>()

// Scene 0 ticks items 1..3 one by one; Scenes 1 & 2 use beat -> subBeat.
const tickCount = ref(0)
const beat = ref(false)
const subBeat = ref(false)
const timers: number[] = []

function clearTimers() {
  while (timers.length) {
    window.clearTimeout(timers.pop())
  }
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function scheduleCurrentScene() {
  clearTimers()
  if (!props.active) return

  if (prefersReducedMotion()) {
    tickCount.value = 3
    beat.value = true
    subBeat.value = true
    return
  }

  tickCount.value = 0
  beat.value = false
  subBeat.value = false

  if (scene.value === 0) {
    timers.push(window.setTimeout(() => (tickCount.value = 1), 650))
    timers.push(window.setTimeout(() => (tickCount.value = 2), 1450))
    timers.push(window.setTimeout(() => (tickCount.value = 3), 2250))
  } else {
    timers.push(window.setTimeout(() => (beat.value = true), 1000))
    timers.push(window.setTimeout(() => (subBeat.value = true), 2300))
  }

  if (props.autoAdvance) {
    timers.push(
      window.setTimeout(() => {
        scene.value = (scene.value + 1) % 3
      }, props.durationMs),
    )
  }
}

function selectScene(index: number) {
  emit('interact')
  scene.value = index
}

watch(
  () => [props.active, scene.value, props.autoAdvance],
  ([isActive]) => {
    if (isActive) scheduleCurrentScene()
    else clearTimers()
  },
)

onMounted(() => {
  if (prefersReducedMotion()) {
    tickCount.value = 3
    beat.value = true
    subBeat.value = true
    return
  }
  if (props.active) scheduleCurrentScene()
})

onBeforeUnmount(() => clearTimers())

const checklistItems = [
  { name: 'Company legal documents', sub: 'NPWP, NIB & deed' },
  { name: 'Director & shareholder ID', sub: 'Identity verification' },
  { name: 'Financial & tax records', sub: 'RiskPulse & Coretax' },
] as const
</script>

<template>
  <div class="fin-stage" aria-hidden="true">
    <div class="fin-stage__canvas">
      <!-- Scene 1: Document checklist — items get ticked one by one -->
      <div v-if="scene === 0" class="fin-card">
        <div class="fin-card__head">
          <span class="fin-card__eyebrow">Step 1 · Documents</span>
          <span class="fin-card__title">Company checklist</span>
        </div>

        <div class="fin-checklist">
          <div
            v-for="(item, idx) in checklistItems"
            :key="item.name"
            class="fin-check-row"
            :class="{ 'fin-check-row--done': tickCount > idx }"
          >
            <span class="fin-check-dot"></span>
            <div class="fin-check-copy">
              <span class="fin-check-name">{{ item.name }}</span>
              <span class="fin-check-sub">{{ item.sub }}</span>
            </div>
            <span class="fin-tag" :class="{ 'fin-tag--success': tickCount > idx }">
              {{ tickCount > idx ? 'Done' : 'Pending' }}
            </span>
          </div>
        </div>
      </div>

      <!-- Scene 2: Invoice stack with AR and AP labels + Create invoice button -->
      <div v-else-if="scene === 1" class="fin-card">
        <div class="fin-card__head fin-card__head--row">
          <div>
            <span class="fin-card__eyebrow">Step 2 · Invoices</span>
            <span class="fin-card__title">AR &amp; AP invoices</span>
          </div>
          <span class="fin-create-btn" :class="{ 'fin-create-btn--active': beat && !subBeat }">
            + Create invoice
          </span>
        </div>

        <div class="fin-card__list">
          <div
            class="fin-inv fin-inv--new"
            :class="{
              'fin-inv--visible': beat,
              'fin-inv--lifted': subBeat,
            }"
          >
            <div class="fin-inv__top">
              <div class="fin-inv__id-group">
                <span class="fin-type-pill fin-type-pill--ar">AR</span>
                <span class="fin-inv__id">INV-2026-1048</span>
              </div>
              <span class="fin-inv__amount">Rp 320 jt</span>
            </div>
            <div class="fin-inv__meta">
              <span>PT Graha Niaga Mandiri</span>
              <span>Unpaid · 45 days</span>
            </div>
          </div>

          <div class="fin-inv">
            <div class="fin-inv__top">
              <div class="fin-inv__id-group">
                <span class="fin-type-pill fin-type-pill--ap">AP</span>
                <span class="fin-inv__id">BILL-2026-0891</span>
              </div>
              <span class="fin-inv__amount">Rp 180 jt</span>
            </div>
            <div class="fin-inv__meta">
              <span>PT Sumber Logistik</span>
              <span>Unpaid · 30 days</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Scene 3: Offer card, then bank account (offer selected, funds drop into account) -->
      <div v-else class="fin-card">
        <div class="fin-card__head">
          <span class="fin-card__eyebrow">Step 3 · Offer &amp; disbursement</span>
          <span class="fin-card__title">Choose offer &amp; get disbursed</span>
        </div>

        <div class="fin-disburse">
          <div class="fin-offer" :class="{ 'fin-offer--selected': beat }">
            <div class="fin-offer__top">
              <span class="fin-offer__lender">OJK-licensed Partner</span>
              <span class="fin-tag" :class="{ 'fin-tag--info': beat }">
                {{ beat ? 'Selected' : 'Offer' }}
              </span>
            </div>
            <div class="fin-offer__rate">Rp 256 jt <span>· 1.0% / mo</span></div>
            <div class="fin-offer__meta">
              <span>Total cost: Rp 259.8 jt</span>
              <span>Due 28 Nov</span>
            </div>
          </div>

          <div class="fin-drop-arrow" :class="{ 'fin-drop-arrow--active': subBeat }">
            <span class="fin-drop-line"></span>
            <span class="fin-drop-pill">{{ subBeat ? '+Rp 256 jt disbursed' : 'Ready to disburse' }}</span>
          </div>

          <div class="fin-bank" :class="{ 'fin-bank--funded': subBeat }">
            <span class="fin-bank__icon"></span>
            <div class="fin-bank__copy">
              <span class="fin-bank__name">Bank BCA ···· 4821</span>
              <span class="fin-bank__sub">{{ subBeat ? 'Funds received' : 'Disbursement account' }}</span>
            </div>
            <span v-if="subBeat" class="fin-tag fin-tag--success">Credited</span>
          </div>
        </div>
      </div>
    </div>

    <div class="fin-stage__dots">
      <button
        v-for="idx in 3"
        :key="idx"
        type="button"
        class="fin-stage__dot"
        :class="{ 'fin-stage__dot--active': scene === idx - 1 }"
        :aria-label="`Scene ${idx}`"
        @click="selectScene(idx - 1)"
      ></button>
    </div>
  </div>
</template>

<style scoped>
.fin-stage {
  position: relative;
  display: flex;
  width: 100%;
  height: 100%;
  flex-direction: column;
  justify-content: space-between;
  padding: var(--primitives-padding-6);
  background:
    radial-gradient(
      ellipse 110% 80% at 60% 20%,
      var(--semantic-bg-info-ach-color-bg-info-surface) 0%,
      var(--semantic-bg-ach-color-bg-illustration-tint) 55%,
      var(--semantic-bg-ach-color-bg-canvas) 100%
    );
  font-family: var(--primitives-font-families-body), sans-serif;
}

.fin-stage__canvas {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
}

.fin-card {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-lg);
  background: var(--component-card-background);
  box-shadow: var(--semantic-elevation-ach-elevation-2);
}

.fin-card__head {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.fin-card__head--row {
  flex-direction: row;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
}

.fin-card__head--row > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.fin-card__eyebrow {
  color: var(--semantic-text-ach-color-text-link);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.fin-card__title {
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 700;
}

.fin-create-btn {
  padding: 4px var(--primitives-padding-2);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-card-background);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  white-space: nowrap;
  transition:
    border-color var(--semantic-motion-duration-fast) ease,
    background-color var(--semantic-motion-duration-fast) ease,
    color var(--semantic-motion-duration-fast) ease;
}

.fin-create-btn--active {
  border-color: var(--semantic-text-ach-color-text-link);
  background: var(--semantic-text-ach-color-text-link);
  color: var(--semantic-text-ach-color-text-inverse);
}

.fin-card__list,
.fin-checklist,
.fin-disburse {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
}

.fin-inv,
.fin-offer {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--component-card-background);
  transition:
    transform var(--semantic-motion-duration-base) ease,
    opacity var(--semantic-motion-duration-base) ease,
    box-shadow var(--semantic-motion-duration-base) ease,
    border-color var(--semantic-motion-duration-base) ease,
    background-color var(--semantic-motion-duration-base) ease;
}

.fin-inv--new {
  opacity: 0.35;
  transform: translateY(6px);
}

.fin-inv--visible {
  opacity: 1;
  transform: translateY(0);
}

.fin-inv--lifted {
  opacity: 1;
  transform: translateY(-4px);
  border-color: var(--semantic-text-ach-color-text-link);
  background: var(--semantic-bg-info-ach-color-bg-info-surface-subtle);
  box-shadow: var(--semantic-elevation-ach-elevation-2);
}

.fin-offer--selected {
  border-color: var(--semantic-text-ach-color-text-link);
  background: var(--semantic-bg-info-ach-color-bg-info-surface-subtle);
}

.fin-inv__top,
.fin-offer__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
}

.fin-inv__id-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.fin-type-pill {
  padding: 1px 6px;
  border-radius: var(--primitives-border-radius-xs);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 700;
}

.fin-type-pill--ar {
  background: var(--semantic-bg-info-ach-color-bg-info-surface);
  color: var(--semantic-text-info-ach-color-text-info);
}

.fin-type-pill--ap {
  background: var(--semantic-bg-warning-ach-color-bg-warning-surface);
  color: var(--semantic-text-warning-ach-color-text-warning);
}

.fin-inv__id,
.fin-offer__lender {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
}

.fin-inv__amount {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.fin-inv__meta,
.fin-offer__meta {
  display: flex;
  justify-content: space-between;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
}

.fin-offer__rate {
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-base);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.fin-offer__rate span {
  color: var(--semantic-text-ach-color-text-secondary);
  font-family: var(--primitives-font-families-body), sans-serif;
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 400;
}

.fin-drop-arrow {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  opacity: 0.65;
  transition: opacity var(--semantic-motion-duration-base) ease, transform var(--semantic-motion-duration-base) ease;
}

.fin-drop-arrow--active {
  opacity: 1;
  transform: translateY(2px);
}

.fin-drop-line {
  width: 1px;
  height: 10px;
  background: var(--component-card-border);
}

.fin-drop-pill {
  padding: 2px var(--primitives-padding-2);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.fin-drop-arrow--active .fin-drop-pill {
  background: var(--semantic-bg-success-ach-color-bg-success-surface);
  color: var(--semantic-text-success-ach-color-text-success);
}

.fin-bank {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--component-card-background);
  transition:
    border-color var(--semantic-motion-duration-base) ease,
    background-color var(--semantic-motion-duration-base) ease;
}

.fin-bank--funded {
  border-color: var(--semantic-text-success-ach-color-text-success);
  background: var(--semantic-bg-success-ach-color-bg-success-surface);
}

.fin-bank__icon {
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  background: var(--semantic-icon-ach-color-icon-subtle);
  mask: url('/icons/business-payments/account-balance.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/business-payments/account-balance.svg') center / contain no-repeat;
}

.fin-bank--funded .fin-bank__icon {
  background: var(--semantic-text-success-ach-color-text-success);
}

.fin-bank__copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
}

.fin-bank__name {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
}

.fin-bank__sub {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
}

.fin-check-row {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2);
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
  border-radius: var(--primitives-border-radius-md);
}

.fin-check-dot {
  width: 16px;
  height: 16px;
  flex: 0 0 16px;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  transition: background-color var(--semantic-motion-duration-base) ease;
}

.fin-check-row--done .fin-check-dot {
  background: var(--semantic-text-success-ach-color-text-success);
  mask: url('/icons/ui-actions/check-circle.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/check-circle.svg') center / contain no-repeat;
}

.fin-check-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
}

.fin-check-name {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
}

.fin-check-sub {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
}

.fin-tag {
  padding: 2px var(--primitives-padding-2);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  white-space: nowrap;
}

.fin-tag--success {
  background: var(--semantic-bg-success-ach-color-bg-success-surface);
  color: var(--semantic-text-success-ach-color-text-success);
}

.fin-tag--info {
  background: var(--semantic-bg-info-ach-color-bg-info-surface);
  color: var(--semantic-text-info-ach-color-text-info);
}

.fin-stage__dots {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding-top: var(--primitives-padding-3);
}

.fin-stage__dot {
  width: 6px;
  height: 6px;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-progress-bar-track);
  cursor: pointer;
  transition: width var(--semantic-motion-duration-fast) ease, background-color var(--semantic-motion-duration-fast) ease;
}

.fin-stage__dot--active {
  width: 18px;
  background: var(--semantic-text-ach-color-text-link);
}

@media (prefers-reduced-motion: reduce) {
  .fin-inv,
  .fin-offer,
  .fin-check-dot,
  .fin-create-btn,
  .fin-drop-arrow,
  .fin-bank,
  .fin-stage__dot {
    transition: none;
  }
}
</style>
