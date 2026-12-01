<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import RiskConsentIllustration from './RiskConsentIllustration.vue'
import { bandStrong } from './shared'

const props = withDefaults(
  defineProps<{
    ownerName?: string
    requesterName: string
    active?: boolean
    durationMs?: number
  }>(),
  {
    ownerName: 'Your company',
    active: true,
    durationMs: 6500,
  },
)

const scene = defineModel<number>('scene', { default: 0 })

// Each scene starts still, then triggers its signature micro-animation once `sceneBeat` flips true.
const sceneBeat = ref(false)
let cycleTimer: number | undefined
let beatTimer: number | undefined

function clearTimers() {
  window.clearTimeout(cycleTimer)
  window.clearTimeout(beatTimer)
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function scheduleCurrentScene() {
  clearTimers()

  if (!props.active) return

  if (prefersReducedMotion()) {
    sceneBeat.value = true
    return
  }

  sceneBeat.value = false

  // Trigger each scene's micro-animation after a calm reading pause
  const beatDelay = scene.value === 2 ? Math.round(props.durationMs * 0.36) : 1700
  beatTimer = window.setTimeout(() => {
    sceneBeat.value = true
  }, beatDelay)

  cycleTimer = window.setTimeout(() => {
    scene.value = (scene.value + 1) % 3
  }, props.durationMs)
}

watch(
  () => [props.active, scene.value],
  ([isActive]) => {
    if (isActive) scheduleCurrentScene()
    else clearTimers()
  },
)

onMounted(() => {
  if (prefersReducedMotion()) {
    scene.value = 1
    sceneBeat.value = true
    return
  }
  if (props.active) scheduleCurrentScene()
})

onBeforeUnmount(() => clearTimers())

const isExpanded = computed(() => scene.value === 0 && sceneBeat.value)
const isShielded = computed(() => scene.value === 1 && sceneBeat.value)
const isRevoked = computed(() => scene.value === 2 && sceneBeat.value)

const requesterInitials = computed(
  () =>
    props.requesterName
      .replace(/^(PT|CV|UD)\s+/i, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'PT',
)

const summaryAreas = [
  {
    label: 'Tax payment discipline',
    score: '4.8',
    pct: '94%',
    indicators: [
      { name: 'On-time tax payment rate', value: '96%' },
      { name: 'Late payment level', value: 'On time' },
    ],
  },
  { label: 'Trade continuity', score: '4.5', pct: '86%' },
  { label: 'Counterparty diversity', score: '4.3', pct: '80%' },
] as const

const privateItems = [
  { tag: 'INV', label: 'Commercial invoices', meta: 'INV-2026-0142', masked: 'Rp 420.000.000' },
  { tag: 'TX', label: 'Bank & transactions', meta: '142 monthly entries', masked: 'Rp 1.850.000.000' },
  { tag: 'SPT', label: 'Tax filings (SPT)', meta: 'e-Faktur · e-Bupot', masked: '010.002-26.819' },
] as const

const pastAccessItems = [
  { initials: 'SL', name: 'PT Sumber Logistik', meta: 'Expired 12 Aug 2026', status: 'Expired' },
  { initials: 'NT', name: 'PT Nusantara Teknologi', meta: 'Revoked 04 Jul 2026', status: 'Revoked' },
] as const
</script>

<template>
  <div class="cdemo" aria-hidden="true">
    <!-- Dedicated swappable painting background layer -->
    <div class="cdemo__bg">
      <slot name="background">
        <img
          src="/images/credor/consent-onboarding-bg.jpg"
          alt=""
          class="cdemo__bg-image"
        />
      </slot>
    </div>

    <!-- Cropped macOS browser window with Liquid Glass toolbar -->
    <div class="cdemo__window">
      <div class="cdemo__macbar">
        <span class="cdemo__dots">
          <span class="cdemo__dot cdemo__dot--red"></span>
          <span class="cdemo__dot cdemo__dot--yellow"></span>
          <span class="cdemo__dot cdemo__dot--green"></span>
        </span>
        <span class="cdemo__url-bar">
          <span class="cdemo__url-lock"></span>
          <span>achilles.id/consent</span>
        </span>
      </div>

      <div class="cdemo__surface">
        <header class="cdemo__chrome">
        <img src="/logo/logo-riskpulse.svg" alt="" class="cdemo__logo" />
        <span class="cdemo__chrome-sep"></span>
        <span class="cdemo__chrome-title">
          {{
            scene === 0
              ? 'Company Health'
              : scene === 1
                ? 'Privacy boundary'
                : 'Access granted'
          }}
        </span>
      </header>

      <Transition name="cdemo-swap" mode="out-in">
        <!-- Scene 0: A 1 to 5 Company Health summary -->
        <div v-if="scene === 0" key="summary" class="cdemo__pane">
          <div class="cdemo__score-card">
            <div class="cdemo__score-head">
              <div class="cdemo__score-top">
                <span class="cdemo__score-num">4.6</span>
                <span class="cdemo__badge cdemo__badge--success">Strong</span>
              </div>
              <span class="cdemo__meta-pill">64 indicators</span>
            </div>

            <div class="cdemo__meter-wrap">
              <div class="cdemo__meter">
                <span
                  v-for="(color, idx) in bandStrong"
                  :key="idx"
                  class="cdemo__meter-seg"
                  :style="{ background: color }"
                ></span>
              </div>
              <span class="cdemo__meter-dot"></span>
            </div>

            <div class="cdemo__range">
              <span>1 · Watch</span>
              <span>Moderate</span>
              <span>5 · Strong</span>
            </div>
          </div>

          <div class="cdemo__section-head">
            <span class="cdemo__section-label">Key areas</span>
            <span class="cdemo__section-meta">Nov 2026</span>
          </div>

          <div class="cdemo__rows">
            <div v-for="area in summaryAreas" :key="area.label" class="cdemo__area-row">
              <div class="cdemo__area-top">
                <span class="cdemo__area-title-wrap">
                  <span
                    class="cdemo__chevron"
                    :class="{ 'cdemo__chevron--open': 'indicators' in area && isExpanded }"
                  ></span>
                  <span class="cdemo__row-label">{{ area.label }}</span>
                </span>
                <span class="cdemo__row-score">{{ area.score }}</span>
              </div>
              <div class="cdemo__area-track">
                <span class="cdemo__area-fill" :style="{ width: area.pct }"></span>
              </div>
              <div
                v-if="'indicators' in area"
                class="cdemo__breakdown-collapse"
                :class="{ 'cdemo__breakdown-collapse--open': isExpanded }"
              >
                <div class="cdemo__breakdown-inner">
                  <div class="cdemo__breakdown">
                    <div
                      v-for="ind in area.indicators"
                      :key="ind.name"
                      class="cdemo__breakdown-row"
                    >
                      <span class="cdemo__breakdown-name">{{ ind.name }}</span>
                      <span class="cdemo__breakdown-val">{{ ind.value }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div class="cdemo__row cdemo__row--filler">
              <span class="cdemo__skel cdemo__skel--lg"></span>
              <span class="cdemo__skel cdemo__skel--sm"></span>
            </div>
          </div>
        </div>

        <!-- Scene 1: Summary score only, never raw data -->
        <div v-else-if="scene === 1" key="privacy" class="cdemo__pane">
          <div class="cdemo__section-label">Shared if approved</div>
          <div class="cdemo__tx-card" :class="{ 'cdemo__tx-card--active': isShielded }">
            <div class="cdemo__tx-entity">
              <span class="cdemo__tx-avatar cdemo__tx-avatar--dark">RP</span>
              <div class="cdemo__tx-meta">
                <span class="cdemo__tx-title">Company Health report</span>
                <span class="cdemo__tx-sub">1 to 5 score · Area summary · PDF</span>
              </div>
            </div>
            <div class="cdemo__tx-right">
              <span class="cdemo__tx-score">4.6</span>
              <span class="cdemo__badge cdemo__badge--success">
                <span class="cdemo__icon cdemo__icon--check"></span>
                Shared
              </span>
            </div>
          </div>

          <div class="cdemo__section-label">Always stays private</div>
          <div class="cdemo__rows">
            <div
              v-for="(item, idx) in privateItems"
              :key="item.label"
              class="cdemo__tx-row"
              :class="{ 'cdemo__tx-row--shielded': isShielded }"
              :style="{ '--shield-delay': `${idx * 130}ms` }"
            >
              <div class="cdemo__tx-entity">
                <span class="cdemo__tx-avatar">{{ item.tag }}</span>
                <div class="cdemo__tx-meta">
                  <span class="cdemo__tx-title">{{ item.label }}</span>
                  <span class="cdemo__tx-sub cdemo__maskable">{{ item.meta }}</span>
                </div>
              </div>
              <div class="cdemo__tx-right">
                <span class="cdemo__blur-bar cdemo__maskable">{{ item.masked }}</span>
                <span class="cdemo__badge cdemo__badge--neutral cdemo__lock-pill">
                  <span class="cdemo__icon cdemo__icon--lock"></span>
                  Private
                </span>
              </div>
            </div>
          </div>

          <div class="cdemo__trust-foot">
            <span class="cdemo__icon cdemo__icon--shield"></span>
            <span>ISO 27001 &amp; DJP-authorized PJAP</span>
          </div>
        </div>

        <!-- Scene 2: Temporary access for 90 days & revoke cuts off live data stream -->
        <div v-else key="control" class="cdemo__pane">
          <div class="cdemo__section-head">
            <span class="cdemo__section-label">Active sharing</span>
            <span class="cdemo__code-pill">39BB-95DC</span>
          </div>

          <div class="cdemo__transfer-stage">
            <div class="cdemo__transfer-scale">
              <RiskConsentIllustration
                :owner="ownerName"
                :requester="requesterName"
                :state="isRevoked ? 'rejected' : 'request'"
              />
            </div>
          </div>

          <div class="cdemo__access-card" :class="{ 'cdemo__access-card--revoked': isRevoked }">
            <div class="cdemo__access-top">
              <div class="cdemo__access-entity">
                <span class="cdemo__avatar">{{ requesterInitials }}</span>
                <div class="cdemo__access-meta">
                  <span class="cdemo__access-name">{{ requesterName }}</span>
                  <span class="cdemo__access-sub">
                    {{ isRevoked ? 'Access ended immediately' : 'Read-only · 90 days left' }}
                  </span>
                </div>
              </div>
              <span
                class="cdemo__revoke-btn"
                :class="{ 'cdemo__revoke-btn--done': isRevoked }"
              >
                <span v-if="isRevoked" class="cdemo__icon cdemo__icon--lock"></span>
                {{ isRevoked ? 'Revoked' : 'Revoke' }}
              </span>
            </div>
          </div>

          <div class="cdemo__section-label">Past access</div>
          <div class="cdemo__rows">
            <div v-for="item in pastAccessItems" :key="item.name" class="cdemo__tx-row cdemo__tx-row--muted">
              <div class="cdemo__tx-entity">
                <span class="cdemo__tx-avatar">{{ item.initials }}</span>
                <div class="cdemo__tx-meta">
                  <span class="cdemo__tx-title">{{ item.name }}</span>
                  <span class="cdemo__tx-sub">{{ item.meta }}</span>
                </div>
              </div>
              <span class="cdemo__badge cdemo__badge--neutral">{{ item.status }}</span>
            </div>
          </div>
        </div>
      </Transition>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cdemo {
  --cdemo-ease: cubic-bezier(0.22, 1, 0.36, 1);
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 460px;
  overflow: hidden;
  user-select: none;
  font-family: var(--primitives-font-families-body), sans-serif;
}

.cdemo__bg {
  position: absolute;
  inset: 0;
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.cdemo__bg-image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center bottom;
}

/* Cropped Credor window bleeding cleanly off right & bottom edges */
.cdemo__window {
  position: absolute;
  top: var(--primitives-padding-7);
  left: var(--primitives-padding-6);
  right: -24px;
  bottom: -24px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-lg) 0 0 0;
  background: var(--component-card-background);
  box-shadow: var(--semantic-elevation-ach-elevation-3);
}

.cdemo__macbar {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-5);
  padding: var(--primitives-padding-2) var(--primitives-padding-4);
  border-bottom: var(--primitives-border-width-default) solid var(--component-card-border);
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.cdemo__surface {
  display: flex;
  flex: 1;
  flex-direction: column;
  background: var(--component-card-background);
}

.cdemo__dots {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 5px;
}

.cdemo__dot {
  width: 8px;
  height: 8px;
  border-radius: var(--primitives-border-radius-infinite);
}

.cdemo__dot--red {
  background: var(--component-risk-score-meter-low-strong);
}

.cdemo__dot--yellow {
  background: var(--component-risk-score-meter-good-strong);
}

.cdemo__dot--green {
  background: var(--component-risk-score-meter-excellent-strong);
}

.cdemo__url-bar {
  display: inline-flex;
  flex: 0 0 260px;
  align-items: center;
  justify-content: center;
  gap: 5px;
  margin-left: var(--primitives-padding-4);
  padding: 3px var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--component-card-background);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-2xs);
  white-space: nowrap;
}

.cdemo__url-lock {
  width: 10px;
  height: 10px;
  flex: 0 0 10px;
  background: var(--semantic-text-ach-color-text-secondary);
  mask: url('/icons/common-actions/lock.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/common-actions/lock.svg') center / contain no-repeat;
}

.cdemo__chrome {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  border-bottom: var(--primitives-border-width-default) solid var(--component-card-border);
}

.cdemo__logo {
  height: 15px;
  width: auto;
}

.cdemo__chrome-sep {
  width: 1px;
  height: 12px;
  background: var(--component-card-border);
}

.cdemo__chrome-title {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
}

.cdemo__pane {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4) var(--primitives-padding-8) var(--primitives-padding-4)
    var(--primitives-padding-4);
}

.cdemo__section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
}

.cdemo__section-label {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.cdemo__section-meta {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-variant-numeric: tabular-nums;
}

/* Scene 0: Score summary */
.cdemo__score-card {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.cdemo__score-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
}

.cdemo__score-top {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.cdemo__score-num {
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-2xl);
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.cdemo__meta-pill {
  padding: 2px 6px;
  border-radius: var(--primitives-border-radius-xs);
  background: var(--component-card-background);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
}

.cdemo__meter-wrap {
  position: relative;
  padding: 3px 0;
}

.cdemo__meter {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 3px;
}

.cdemo__meter-seg {
  height: 6px;
  border-radius: var(--primitives-border-radius-xs);
}

.cdemo__meter-dot {
  position: absolute;
  top: 50%;
  left: 88%;
  width: 10px;
  height: 10px;
  border: 2px solid var(--semantic-text-ach-color-text-default);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-card-background);
  transform: translate(-50%, -50%);
}

.cdemo__range {
  display: flex;
  justify-content: space-between;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-variant-numeric: tabular-nums;
}

/* Area rows with mini score bars */
.cdemo__rows {
  display: flex;
  flex-direction: column;
}

.cdemo__area-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: var(--primitives-padding-2) 0;
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
}

.cdemo__area-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
}

.cdemo__area-title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.cdemo__chevron {
  width: 12px;
  height: 12px;
  flex: 0 0 12px;
  background: var(--semantic-icon-ach-color-icon-subtle);
  mask: url('/icons/ui-actions/chevron-right.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/chevron-right.svg') center / contain no-repeat;
  transition:
    transform 420ms var(--cdemo-ease),
    background-color 320ms ease;
}

.cdemo__chevron--open {
  background: var(--semantic-text-ach-color-text-default);
  transform: rotate(90deg);
}

.cdemo__breakdown-collapse {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows 480ms var(--cdemo-ease),
    opacity 360ms ease;
}

.cdemo__breakdown-collapse--open {
  grid-template-rows: 1fr;
  opacity: 1;
}

.cdemo__breakdown-inner {
  overflow: hidden;
}

.cdemo__breakdown {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 4px;
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  border-radius: var(--primitives-border-radius-xs);
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.cdemo__breakdown-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
  font-size: var(--primitives-font-sizes-2xs);
  line-height: var(--primitives-line-heights-2xs);
}

.cdemo__breakdown-name {
  color: var(--semantic-text-ach-color-text-secondary);
}

.cdemo__breakdown-val {
  color: var(--semantic-text-ach-color-text-default);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.cdemo__area-track {
  height: 4px;
  width: 100%;
  overflow: hidden;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.cdemo__area-fill {
  display: block;
  height: 100%;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-risk-score-meter-excellent-strong);
}

.cdemo__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2) 0;
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
}

.cdemo__row--filler {
  opacity: 0.55;
}

.cdemo__row-label {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
}

.cdemo__row-score {
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

/* Scene 1: Privacy boundary (Credor transaction-row style) */
.cdemo__tx-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--component-card-background);
  box-shadow: var(--semantic-elevation-ach-elevation-1);
  transition:
    box-shadow 480ms var(--cdemo-ease),
    transform 480ms var(--cdemo-ease);
}

.cdemo__tx-card--active {
  box-shadow: var(--semantic-elevation-ach-elevation-2);
  transform: translateY(-1px);
}

.cdemo__tx-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2) 0;
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
}

.cdemo__tx-row--muted {
  opacity: 0.72;
}

.cdemo__tx-entity {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  min-width: 0;
}

.cdemo__tx-avatar {
  display: grid;
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  place-items: center;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
}

.cdemo__tx-avatar--dark {
  background: var(--semantic-bg-ach-color-bg-inverse);
  color: var(--semantic-text-ach-color-text-inverse);
}

.cdemo__tx-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cdemo__tx-title {
  overflow: hidden;
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cdemo__tx-sub {
  overflow: hidden;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  line-height: var(--primitives-line-heights-2xs);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cdemo__maskable {
  filter: blur(0);
  opacity: 0.9;
  transition:
    filter 520ms var(--cdemo-ease) var(--shield-delay, 0ms),
    opacity 420ms ease var(--shield-delay, 0ms);
}

.cdemo__tx-row--shielded .cdemo__maskable {
  filter: blur(4px);
  opacity: 0.65;
}

.cdemo__lock-pill {
  opacity: 0.55;
  transform: scale(0.94);
  transition:
    opacity 380ms var(--cdemo-ease) var(--shield-delay, 0ms),
    transform 420ms var(--cdemo-ease) var(--shield-delay, 0ms);
}

.cdemo__tx-row--shielded .cdemo__lock-pill {
  opacity: 1;
  transform: scale(1);
}

.cdemo__tx-right {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.cdemo__tx-score {
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.cdemo__blur-bar {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.cdemo__trust-foot {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-1);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 500;
}

/* Scene 2: Access granted & live data-transfer cut-off */
.cdemo__transfer-stage {
  position: relative;
  height: 112px;
  overflow: hidden;
}

.cdemo__transfer-scale {
  width: 145%;
  transform: scale(0.69);
  transform-origin: top left;
}

.cdemo__code-pill {
  padding: 2px 6px;
  border-radius: var(--primitives-border-radius-xs);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--semantic-text-ach-color-text-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
}

.cdemo__access-card {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--component-card-background);
  transition:
    background-color 420ms var(--cdemo-ease),
    border-color 420ms var(--cdemo-ease);
}

.cdemo__access-card--revoked {
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.cdemo__access-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
}

.cdemo__access-entity {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  min-width: 0;
}

.cdemo__avatar {
  display: grid;
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  place-items: center;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-inverse);
  color: var(--semantic-text-ach-color-text-inverse);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
}

.cdemo__access-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cdemo__access-name {
  overflow: hidden;
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cdemo__access-sub {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
}

.cdemo__revoke-btn {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-card-background);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  transition:
    background-color 360ms var(--cdemo-ease),
    color 360ms var(--cdemo-ease),
    border-color 360ms var(--cdemo-ease),
    transform 240ms var(--cdemo-ease);
}

.cdemo__revoke-btn--done {
  border-color: var(--component-badge-neutral-border);
  background: var(--component-badge-neutral-background);
  color: var(--component-badge-neutral-text);
  transform: scale(0.96);
}

.cdemo__ttl-track {
  height: 4px;
  width: 100%;
  overflow: hidden;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-progress-bar-track);
}

.cdemo__ttl-fill {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-progress-bar-fill);
  transform-origin: left center;
  transition: transform 520ms var(--cdemo-ease);
}

.cdemo__ttl-fill--empty {
  transform: scaleX(0);
}

.cdemo__access-note {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-1);
  padding-top: var(--primitives-padding-2);
  border-top: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
}

/* Badges & icons */
.cdemo__badge {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 3px;
  padding: 2px 7px;
  border: var(--primitives-border-width-default) solid transparent;
  border-radius: var(--primitives-border-radius-infinite);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
}

.cdemo__badge--success {
  border-color: var(--component-badge-success-border);
  background: var(--component-badge-success-background);
  color: var(--component-badge-success-text);
}

.cdemo__badge--neutral {
  border-color: var(--component-badge-neutral-border);
  background: var(--component-badge-neutral-background);
  color: var(--component-badge-neutral-text);
}

.cdemo__icon {
  display: inline-block;
  width: 11px;
  height: 11px;
  flex: 0 0 11px;
  background: currentColor;
  mask-position: center;
  mask-repeat: no-repeat;
  mask-size: contain;
  -webkit-mask-position: center;
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-size: contain;
}

.cdemo__icon--check {
  mask-image: url('/icons/ui-actions/check.svg');
  -webkit-mask-image: url('/icons/ui-actions/check.svg');
}

.cdemo__icon--lock {
  mask-image: url('/icons/common-actions/lock.svg');
  -webkit-mask-image: url('/icons/common-actions/lock.svg');
}

.cdemo__icon--shield {
  width: 12px;
  height: 12px;
  flex: 0 0 12px;
  color: var(--semantic-text-ach-color-text-link);
  mask-image: url('/icons/privacy-security/security.svg');
  -webkit-mask-image: url('/icons/privacy-security/security.svg');
}

/* Skeletons */
.cdemo__skel-stack {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.cdemo__skel {
  display: block;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.cdemo__skel--lg {
  width: 120px;
  height: 7px;
}

.cdemo__skel--md {
  width: 92px;
  height: 7px;
}

.cdemo__skel--sub {
  width: 64px;
  height: 5px;
}

.cdemo__skel--sm {
  width: 24px;
  height: 7px;
}

.cdemo__skel--pill {
  width: 48px;
  height: 16px;
}

/* Smooth scene transitions */
.cdemo-swap-enter-active {
  transition:
    opacity 420ms var(--cdemo-ease),
    transform 460ms var(--cdemo-ease);
}

.cdemo-swap-leave-active {
  transition:
    opacity 260ms var(--cdemo-ease),
    transform 280ms var(--cdemo-ease);
}

.cdemo-swap-enter-from {
  opacity: 0;
  transform: translateY(10px);
}

.cdemo-swap-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (prefers-reduced-motion: reduce) {
  .cdemo__chevron,
  .cdemo__breakdown-collapse,
  .cdemo__tx-card,
  .cdemo__maskable,
  .cdemo__lock-pill,
  .cdemo__access-card,
  .cdemo__revoke-btn,
  .cdemo__ttl-fill,
  .cdemo-swap-enter-active,
  .cdemo-swap-leave-active {
    transition: none;
  }
}
</style>
