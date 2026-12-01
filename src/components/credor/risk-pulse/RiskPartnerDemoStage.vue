<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { bandStrong } from './shared'

const props = withDefaults(
  defineProps<{
    active?: boolean
    durationMs?: number
  }>(),
  {
    active: true,
    durationMs: 6500,
  },
)

const scene = defineModel<number>('scene', { default: 0 })

// Each scene starts still, then triggers its micro-animation once `beat` flips true (subBeat for 2nd step).
const beat = ref(false)
const subBeat = ref(false)
let cycleTimer: number | undefined
let beatTimer: number | undefined
let subBeatTimer: number | undefined

function clearTimers() {
  window.clearTimeout(cycleTimer)
  window.clearTimeout(beatTimer)
  window.clearTimeout(subBeatTimer)
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function scheduleCurrentScene() {
  clearTimers()

  if (!props.active) return

  if (prefersReducedMotion()) {
    beat.value = true
    subBeat.value = true
    return
  }

  beat.value = false
  subBeat.value = false

  beatTimer = window.setTimeout(() => {
    beat.value = true
  }, 1500)

  if (scene.value === 0) {
    subBeatTimer = window.setTimeout(() => {
      subBeat.value = true
    }, 2350)
  } else if (scene.value === 1) {
    subBeatTimer = window.setTimeout(() => {
      subBeat.value = true
    }, 3200)
  }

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
    scene.value = 2
    beat.value = true
    subBeat.value = true
    return
  }
  if (props.active) scheduleCurrentScene()
})

onBeforeUnmount(() => clearTimers())

const isRequestPressed = computed(() => scene.value === 0 && beat.value && !subBeat.value)
const isLinkSent = computed(() => scene.value === 0 && subBeat.value)
const consentChecked = computed(() => scene.value === 1 && beat.value)
const consentApproved = computed(() => scene.value === 1 && subBeat.value)
const isReportExpanded = computed(() => scene.value === 2 && beat.value)

const otherPartners = [
  { initials: 'SL', name: 'PT Sumber Logistik', npwp: '21.345.678.9-012.000' },
  { initials: 'CD', name: 'PT Cipta Digital', npwp: '31.827.364.5-091.000' },
  { initials: 'NT', name: 'PT Nusantara Teknologi', npwp: '74.536.271.8-290.000' },
] as const

const reportAreas = [
  { label: 'Tax payment discipline', score: '4.8', pct: '94%' },
  { label: 'Trade continuity', score: '4.5', pct: '86%' },
  { label: 'Counterparty diversity', score: '4.3', pct: '80%' },
] as const
</script>

<template>
  <div class="demo" aria-hidden="true">
    <!-- Swappable painting background layer -->
    <div class="demo__bg">
      <slot name="background">
        <img
          src="/images/credor/partner-onboarding-bg.jpg"
          alt=""
          class="demo__bg-image"
        />
      </slot>
    </div>

    <!-- Single consistent cropped macOS browser window across all 3 scenes -->
    <div class="demo__window">
      <div class="demo__macbar">
        <span class="demo__dots">
          <span class="demo__dot demo__dot--red"></span>
          <span class="demo__dot demo__dot--yellow"></span>
          <span class="demo__dot demo__dot--green"></span>
        </span>
        <span class="demo__url-bar">
          <span class="demo__url-lock"></span>
          <span>{{ scene === 1 ? 'achilles.id/consent' : 'achilles.id/credor/partners' }}</span>
        </span>
      </div>

      <div class="demo__surface">
        <header class="demo__chrome">
          <img src="/logo/logo-riskpulse.svg" alt="" class="demo__logo" />
          <span class="demo__chrome-sep"></span>
          <span class="demo__chrome-title">
            {{ scene === 1 ? 'Consent request' : 'Partners' }}
          </span>
        </header>

        <Transition name="demo-swap" mode="out-in">
          <!-- Scene 0: Check any business partner -->
          <div v-if="scene === 0" key="partners-request" class="demo__pane">
            <div class="demo__toolbar">
              <span class="demo__search-pill">
                <span class="demo__icon demo__icon--search"></span>
                <span>Search partner or NPWP…</span>
              </span>
              <span class="demo__npwp-pill">By NPWP</span>
            </div>

            <div class="demo__table-head">
              <span>Company</span>
              <span>Score</span>
            </div>

            <div class="demo__rows">
              <div class="demo__row">
                <div class="demo__entity">
                  <span class="demo__avatar demo__avatar--focal">DE</span>
                  <div class="demo__entity-meta">
                    <span class="demo__name">PT Delta Energi</span>
                    <span
                      class="demo__status"
                      :data-tone="isLinkSent ? 'warning' : 'neutral'"
                    >
                      {{ isLinkSent ? 'Pending reply' : '04.582.036.1-974.000' }}
                    </span>
                  </div>
                </div>

                <div class="demo__row-right">
                  <span class="demo__score-blur">4.6</span>
                  <span
                    class="demo__req-btn"
                    :class="{
                      'demo__req-btn--press': isRequestPressed,
                      'demo__req-btn--sent': isLinkSent,
                    }"
                  >
                    <span v-if="isLinkSent" class="demo__icon demo__icon--check"></span>
                    {{ isLinkSent ? 'Sent' : 'Request' }}
                  </span>
                </div>
              </div>

              <div class="demo__collapse" :class="{ 'demo__collapse--open': isLinkSent }">
                <div class="demo__collapse-inner">
                  <div class="demo__sent-strip">
                    <span class="demo__icon demo__icon--shield"></span>
                    <span class="demo__sent-text">Consent link sent to PT Delta Energi</span>
                  </div>
                </div>
              </div>

              <div v-for="item in otherPartners" :key="item.initials" class="demo__row demo__row--muted">
                <div class="demo__entity">
                  <span class="demo__avatar">{{ item.initials }}</span>
                  <div class="demo__entity-meta">
                    <span class="demo__name demo__name--muted">{{ item.name }}</span>
                    <span class="demo__npwp">{{ item.npwp }}</span>
                  </div>
                </div>
                <div class="demo__row-right">
                  <span class="demo__score-blur">3.8</span>
                  <span class="demo__req-btn demo__req-btn--quiet">Request</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Scene 1: Consent-first and private (same cropped browser window) -->
          <div v-else-if="scene === 1" key="partner-consent" class="demo__pane demo__pane--padded">
            <div class="demo__consent-head">
              <span class="demo__avatar demo__avatar--focal">DE</span>
              <div class="demo__entity-meta">
                <span class="demo__consent-title">Share your Company Health?</span>
                <span class="demo__consent-sub">PT Delta Energi · 04.582.036.1-974.000</span>
              </div>
            </div>

            <div class="demo__facts">
              <div class="demo__fact">
                <span class="demo__fact-k">Requested by</span>
                <span class="demo__fact-v">Your company</span>
              </div>
              <div class="demo__fact">
                <span class="demo__fact-k">Access period</span>
                <span class="demo__fact-v">90 days · Read-only</span>
              </div>
            </div>

            <div class="demo__privacy-grid">
              <div class="demo__privacy-box demo__privacy-box--shared">
                <span class="demo__privacy-label">Shared</span>
                <span class="demo__privacy-item">
                  <span class="demo__icon demo__icon--check"></span>
                  1 to 5 score &amp; areas
                </span>
                <span class="demo__privacy-item">
                  <span class="demo__icon demo__icon--check"></span>
                  PDF report copy
                </span>
              </div>
              <div class="demo__privacy-box demo__privacy-box--private">
                <span class="demo__privacy-label">Stays private</span>
                <span class="demo__privacy-item">
                  <span class="demo__icon demo__icon--lock"></span>
                  Invoices &amp; amounts
                </span>
                <span class="demo__privacy-item">
                  <span class="demo__icon demo__icon--lock"></span>
                  Tax filings (SPT)
                </span>
              </div>
            </div>

            <div class="demo__agree-row" :class="{ 'demo__agree-row--checked': consentChecked }">
              <span class="demo__checkbox" :class="{ 'demo__checkbox--checked': consentChecked }">
                <span v-if="consentChecked" class="demo__icon demo__icon--check"></span>
              </span>
              <span class="demo__agree-text">I agree to share my report for 90 days</span>
            </div>

            <div class="demo__consent-actions">
              <span class="demo__cbtn demo__cbtn--ghost">Reject</span>
              <span
                class="demo__cbtn demo__cbtn--approve"
                :class="{ 'demo__cbtn--done': consentApproved }"
              >
                <span v-if="consentApproved" class="demo__icon demo__icon--check"></span>
                {{ consentApproved ? 'Approved' : 'Approve' }}
              </span>
            </div>

            <div class="demo__trust-foot">
              <span class="demo__icon demo__icon--shield"></span>
              <span>Verified via DJP PJAP · Revocable anytime</span>
            </div>
          </div>

          <!-- Scene 2: 90-day read-only access (Unlocked score & expanding breakdown) -->
          <div v-else key="partners-unlocked" class="demo__pane">
            <div class="demo__table-head">
              <span>Company</span>
              <span>Score</span>
            </div>

            <div class="demo__rows">
              <div class="demo__row demo__row--unlocked">
                <div class="demo__entity">
                  <span class="demo__avatar demo__avatar--focal">DE</span>
                  <div class="demo__entity-meta">
                    <span class="demo__name">PT Delta Energi</span>
                    <span class="demo__status" data-tone="success">
                      <span class="demo__icon demo__icon--check"></span>
                      Shared · 90 days left
                    </span>
                  </div>
                </div>

                <div class="demo__row-right">
                  <span class="demo__band-chip">Strong</span>
                  <span class="demo__score-val">4.6</span>
                </div>
              </div>

              <div class="demo__collapse" :class="{ 'demo__collapse--open': isReportExpanded }">
                <div class="demo__collapse-inner">
                  <div class="demo__report">
                    <div class="demo__report-head">
                      <span class="demo__report-kicker">Company Health report</span>
                      <span class="demo__pdf-pill">
                        <span class="demo__icon demo__icon--download"></span>
                        PDF
                      </span>
                    </div>

                    <div class="demo__meter-wrap">
                      <div class="demo__meter">
                        <span
                          v-for="(color, idx) in bandStrong"
                          :key="idx"
                          class="demo__meter-seg"
                          :class="{ 'demo__meter-seg--in': isReportExpanded }"
                          :style="{
                            background: color,
                            transitionDelay: `${idx * 55}ms`,
                          }"
                        ></span>
                      </div>
                      <span class="demo__meter-dot"></span>
                    </div>

                    <div class="demo__areas">
                      <div v-for="area in reportAreas" :key="area.label" class="demo__area">
                        <div class="demo__area-top">
                          <span class="demo__area-label">{{ area.label }}</span>
                          <span class="demo__area-score">{{ area.score }}</span>
                        </div>
                        <div class="demo__area-track">
                          <span class="demo__area-fill" :style="{ width: area.pct }"></span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div
                v-for="item in otherPartners.slice(0, 2)"
                :key="item.initials"
                class="demo__row demo__row--muted"
              >
                <div class="demo__entity">
                  <span class="demo__avatar">{{ item.initials }}</span>
                  <div class="demo__entity-meta">
                    <span class="demo__name demo__name--muted">{{ item.name }}</span>
                    <span class="demo__npwp">{{ item.npwp }}</span>
                  </div>
                </div>
                <span class="demo__score-blur">3.8</span>
              </div>
            </div>
          </div>
        </Transition>
      </div>
    </div>
  </div>
</template>

<style scoped>
.demo {
  --demo-ease: cubic-bezier(0.22, 1, 0.36, 1);
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 440px;
  overflow: hidden;
  user-select: none;
  font-family: var(--primitives-font-families-body), sans-serif;
}

.demo__bg {
  position: absolute;
  inset: 0;
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.demo__bg-image {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center bottom;
}

/* Single consistent cropped macOS browser window */
.demo__window {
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

.demo__macbar {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-5);
  padding: var(--primitives-padding-2) var(--primitives-padding-4);
  border-bottom: var(--primitives-border-width-default) solid var(--component-card-border);
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.demo__surface {
  display: flex;
  flex: 1;
  flex-direction: column;
  background: var(--component-card-background);
}

.demo__dots {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 5px;
}

.demo__dot {
  width: 8px;
  height: 8px;
  border-radius: var(--primitives-border-radius-infinite);
}

.demo__dot--red {
  background: var(--component-risk-score-meter-low-strong);
}

.demo__dot--yellow {
  background: var(--component-risk-score-meter-good-strong);
}

.demo__dot--green {
  background: var(--component-risk-score-meter-excellent-strong);
}

.demo__url-bar {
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

.demo__url-lock {
  width: 10px;
  height: 10px;
  flex: 0 0 10px;
  background: var(--semantic-text-ach-color-text-secondary);
  mask: url('/icons/common-actions/lock.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/common-actions/lock.svg') center / contain no-repeat;
}

.demo__chrome {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  border-bottom: var(--primitives-border-width-default) solid var(--component-card-border);
}

.demo__logo {
  height: 15px;
  width: auto;
}

.demo__chrome-sep {
  width: 1px;
  height: 12px;
  background: var(--component-card-border);
}

.demo__chrome-title {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
}

.demo__pane {
  display: flex;
  flex: 1;
  flex-direction: column;
}

.demo__pane--padded {
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4) var(--primitives-padding-8) var(--primitives-padding-4)
    var(--primitives-padding-4);
}

/* Scene 0 toolbar */
.demo__toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2) var(--primitives-padding-8) var(--primitives-padding-2)
    var(--primitives-padding-4);
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
}

.demo__search-pill {
  display: inline-flex;
  flex: 1;
  align-items: center;
  gap: 5px;
  padding: 4px var(--primitives-padding-2);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-xs);
  background: var(--semantic-bg-ach-color-bg-canvas);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  white-space: nowrap;
}

.demo__npwp-pill {
  flex: 0 0 auto;
  padding: 4px 8px;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-card-background);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  white-space: nowrap;
}

.demo__table-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--primitives-padding-2) var(--primitives-padding-8) var(--primitives-padding-2)
    var(--primitives-padding-4);
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
  background: var(--semantic-bg-ach-color-bg-canvas);
  color: var(--component-table-header-text);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}

.demo__rows {
  display: flex;
  flex-direction: column;
}

.demo__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2) var(--primitives-padding-8) var(--primitives-padding-2)
    var(--primitives-padding-4);
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
}

.demo__row--unlocked {
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.demo__row--muted {
  opacity: 0.68;
}

.demo__entity {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  min-width: 0;
}

.demo__avatar {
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

.demo__avatar--focal {
  background: var(--semantic-bg-ach-color-bg-inverse);
  color: var(--semantic-text-ach-color-text-inverse);
}

.demo__entity-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.demo__name {
  overflow: hidden;
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.demo__name--muted {
  font-weight: 500;
}

.demo__npwp {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-variant-numeric: tabular-nums;
}

.demo__status {
  display: inline-flex;
  width: fit-content;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border-radius: var(--primitives-border-radius-infinite);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-2xs);
  font-variant-numeric: tabular-nums;
}

.demo__status[data-tone='neutral'] {
  padding: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-weight: 400;
}

.demo__status[data-tone='warning'] {
  background: var(--component-badge-warning-background);
  color: var(--component-badge-warning-text);
}

.demo__status[data-tone='success'] {
  background: var(--component-badge-success-background);
  color: var(--component-badge-success-text);
}

.demo__row-right {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  flex: 0 0 auto;
}

.demo__score-blur {
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 700;
  filter: blur(4px);
  font-variant-numeric: tabular-nums;
}

.demo__req-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 4px 10px;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-card-background);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  transition:
    transform 240ms var(--demo-ease),
    background-color 320ms var(--demo-ease),
    color 320ms var(--demo-ease),
    border-color 320ms var(--demo-ease);
}

.demo__req-btn--press {
  border-color: var(--semantic-bg-ach-color-bg-inverse);
  background: var(--semantic-bg-ach-color-bg-inverse);
  color: var(--semantic-text-ach-color-text-inverse);
  transform: scale(0.94);
}

.demo__req-btn--sent {
  border-color: var(--component-badge-success-border);
  background: var(--component-badge-success-background);
  color: var(--component-badge-success-text);
}

.demo__req-btn--quiet {
  color: var(--semantic-text-ach-color-text-secondary);
}

/* Smooth grid collapse */
.demo__collapse {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition:
    grid-template-rows 500ms var(--demo-ease),
    opacity 360ms var(--demo-ease);
}

.demo__collapse--open {
  grid-template-rows: 1fr;
  opacity: 1;
}

.demo__collapse-inner {
  overflow: hidden;
}

.demo__sent-strip {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2) var(--primitives-padding-8) var(--primitives-padding-2)
    var(--primitives-padding-4);
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
  background: var(--semantic-bg-ach-color-bg-illustration-tint);
  color: var(--semantic-text-ach-color-text-link);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 500;
}

.demo__sent-text {
  color: var(--semantic-text-ach-color-text-default);
}

/* Scene 1: Consent screen inside cropped window */
.demo__consent-head {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.demo__consent-title {
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 700;
  line-height: var(--primitives-line-heights-sm);
}

.demo__consent-sub {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-variant-numeric: tabular-nums;
}

.demo__facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.demo__fact {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.demo__fact-k {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
}

.demo__fact-v {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
}

.demo__privacy-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--primitives-padding-2);
}

.demo__privacy-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--component-card-background);
}

.demo__privacy-box--shared .demo__icon {
  color: var(--component-badge-success-text);
}

.demo__privacy-box--private .demo__icon {
  color: var(--semantic-text-ach-color-text-secondary);
}

.demo__privacy-label {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.demo__privacy-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-2xs);
}

.demo__agree-row {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--component-card-background);
  transition:
    border-color 360ms var(--demo-ease),
    background-color 360ms var(--demo-ease);
}

.demo__agree-row--checked {
  border-color: var(--semantic-border-ach-color-border-illustration);
  background: var(--semantic-bg-ach-color-bg-illustration-tint);
}

.demo__checkbox {
  display: grid;
  width: 15px;
  height: 15px;
  flex: 0 0 15px;
  place-items: center;
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-strong);
  border-radius: var(--primitives-border-radius-xs);
  background: var(--component-card-background);
  color: var(--semantic-text-ach-color-text-inverse);
  transition:
    background-color 300ms var(--demo-ease),
    border-color 300ms var(--demo-ease),
    transform 240ms var(--demo-ease);
}

.demo__checkbox--checked {
  border-color: var(--semantic-brand-ach-color-brand-default);
  background: var(--semantic-brand-ach-color-brand-default);
  transform: scale(1.04);
}

.demo__agree-text {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 500;
}

.demo__consent-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--primitives-padding-2);
}

.demo__cbtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 6px 10px;
  border-radius: var(--primitives-border-radius-infinite);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  transition:
    background-color 360ms var(--demo-ease),
    color 360ms var(--demo-ease),
    transform 240ms var(--demo-ease);
}

.demo__cbtn--ghost {
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  color: var(--semantic-text-ach-color-text-secondary);
}

.demo__cbtn--approve {
  background: var(--semantic-bg-ach-color-bg-inverse);
  color: var(--semantic-text-ach-color-text-inverse);
}

.demo__cbtn--done {
  background: var(--component-badge-success-background);
  color: var(--component-badge-success-text);
  transform: scale(0.97);
}

.demo__trust-foot {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-1);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
}

/* Scene 2: Unlocked report */
.demo__band-chip {
  padding: 2px 7px;
  border: var(--primitives-border-width-default) solid var(--component-badge-success-border);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-badge-success-background);
  color: var(--component-badge-success-text);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
}

.demo__score-val {
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.demo__report {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-3) var(--primitives-padding-8) var(--primitives-padding-3)
    var(--primitives-padding-4);
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.demo__report-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
}

.demo__report-kicker {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
}

.demo__pdf-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 7px;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-card-background);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
}

.demo__meter-wrap {
  position: relative;
  padding: 3px 0;
}

.demo__meter {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 3px;
}

.demo__meter-seg {
  height: 5px;
  border-radius: var(--primitives-border-radius-xs);
  transform: scaleX(0.2);
  transform-origin: left center;
  opacity: 0;
  transition:
    transform 460ms var(--demo-ease),
    opacity 360ms ease;
}

.demo__meter-seg--in {
  transform: scaleX(1);
  opacity: 1;
}

.demo__meter-dot {
  position: absolute;
  top: 50%;
  left: 88%;
  width: 9px;
  height: 9px;
  border: 2px solid var(--semantic-text-ach-color-text-default);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-card-background);
  transform: translate(-50%, -50%);
}

.demo__areas {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 2px;
}

.demo__area {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.demo__area-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--primitives-font-sizes-2xs);
}

.demo__area-label {
  color: var(--semantic-text-ach-color-text-secondary);
}

.demo__area-score {
  color: var(--semantic-text-ach-color-text-default);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.demo__area-track {
  height: 3px;
  width: 100%;
  overflow: hidden;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.demo__area-fill {
  display: block;
  height: 100%;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-risk-score-meter-excellent-strong);
}

/* Masked project icons */
.demo__icon {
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

.demo__icon--check {
  mask-image: url('/icons/ui-actions/check.svg');
  -webkit-mask-image: url('/icons/ui-actions/check.svg');
}

.demo__icon--shield {
  width: 12px;
  height: 12px;
  flex: 0 0 12px;
  color: var(--semantic-text-ach-color-text-link);
  mask-image: url('/icons/privacy-security/security.svg');
  -webkit-mask-image: url('/icons/privacy-security/security.svg');
}

.demo__icon--lock {
  mask-image: url('/icons/common-actions/lock.svg');
  -webkit-mask-image: url('/icons/common-actions/lock.svg');
}

.demo__icon--search {
  mask-image: url('/icons/ui-actions/search.svg');
  -webkit-mask-image: url('/icons/ui-actions/search.svg');
}

.demo__icon--download {
  mask-image: url('/icons/ui-actions/download.svg');
  -webkit-mask-image: url('/icons/ui-actions/download.svg');
}

/* Smooth scene transitions */
.demo-swap-enter-active {
  transition:
    opacity 420ms var(--demo-ease),
    transform 460ms var(--demo-ease);
}

.demo-swap-leave-active {
  transition:
    opacity 260ms var(--demo-ease),
    transform 280ms var(--demo-ease);
}

.demo-swap-enter-from {
  opacity: 0;
  transform: translateY(10px);
}

.demo-swap-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (prefers-reduced-motion: reduce) {
  .demo__req-btn,
  .demo__collapse,
  .demo__meter-seg,
  .demo__agree-row,
  .demo__checkbox,
  .demo__cbtn,
  .demo-swap-enter-active,
  .demo-swap-leave-active {
    transition: none;
  }
}
</style>
