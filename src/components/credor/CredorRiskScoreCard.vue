<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import RiskBandChip from '@/components/credor/risk-pulse/RiskBandChip.vue'
import RiskBlurredScore from '@/components/credor/risk-pulse/RiskBlurredScore.vue'
import { useAppView } from '@/composables/useAppView'
import { usePartnerPulse } from '@/composables/usePartnerPulse'
import { useCompanyHealthDialog } from '@/composables/useCompanyHealthDialog'
import type { HealthVariant } from '@/lib/prototype/types'
import {
  RISK_SCORE_MAX,
  RISK_SCORE_MIN,
  formatScore,
  riskBands,
  riskPulseReport,
  riskPulseUpdatedAt,
  scoreRatio,
} from '@/lib/risk-pulse'

const { open: openCompanyHealthDialog } = useCompanyHealthDialog()
const { openRiskPulse, openPartners } = useAppView()
const { partners, shared, slide } = usePartnerPulse()

const marqueePartners = computed(() =>
  partners.value.map((partner) => ({
    id: partner.id,
    initials: partner.initials,
    name: partner.name,
  })),
)

/** Prototype report built from the same Risk Pulse preview as the details page (1–5 scale). */
const reportUrl = `${import.meta.env.BASE_URL}reports/risk-pulse-report-demo.html`

const props = withDefaults(
  defineProps<{
    variant?: HealthVariant
    score?: number
    updatedAt?: string
  }>(),
  {
    variant: 'unsync',
    score: riskPulseReport.overall,
    updatedAt: riskPulseUpdatedAt,
  },
)

const mutedSegmentColors = [
  'var(--component-risk-score-meter-low)',
  'var(--component-risk-score-meter-fair)',
  'var(--component-risk-score-meter-good)',
  'var(--component-risk-score-meter-very-good)',
  'var(--component-risk-score-meter-excellent)',
]

const strongSegmentColors = [
  'var(--component-risk-score-meter-low-strong)',
  'var(--component-risk-score-meter-fair-strong)',
  'var(--component-risk-score-meter-good-strong)',
  'var(--component-risk-score-meter-very-good-strong)',
  'var(--component-risk-score-meter-excellent-strong)',
]

const markerPosition = computed(() => `${scoreRatio(props.score) * 100}%`)

const isSynced = computed(() => props.variant === 'synced')
const isSyncing = computed(() => props.variant === 'syncing')

/** Once the score is unlocked the meter switches to the saturated palette. */
const segmentColors = computed(() => (isSynced.value ? strongSegmentColors : mutedSegmentColors))
</script>

<template>
  <section class="risk-card" :class="`risk-card--${variant}`" aria-labelledby="risk-card-title">
    <header class="risk-card__header">
      <h2 id="risk-card-title">Company Health</h2>
      <img class="risk-card__logo" src="/logo/logo-riskpulse.svg" alt="Credor RiskPulse" />
    </header>

    <div v-if="variant === 'unsync'" class="risk-card__score">
      <span class="risk-card__value">{{ formatScore(score) }}</span>
      <span class="risk-card__blur" aria-hidden="true"></span>
      <span class="risk-card__badge risk-card__badge--info">
        <span class="risk-card__badge-icon" aria-hidden="true"></span>
        Unlock now, <strong>Free</strong>
      </span>
    </div>

    <div v-else-if="isSyncing" class="risk-card__sync-badge">
      <span class="risk-card__badge risk-card__badge--warning">
        <span class="risk-card__badge-icon risk-card__badge-icon--sync" aria-hidden="true"></span>
        Syncing data
      </span>
    </div>

    <div v-else class="risk-card__score risk-card__score--synced">
      <span class="risk-card__value">{{ formatScore(score) }}</span>
      <RiskBandChip :score="score" />
    </div>

    <div class="risk-card__scale">
      <div class="risk-card__range">
        <span>{{ RISK_SCORE_MIN }}</span>
        <span>{{ RISK_SCORE_MAX }}</span>
      </div>

      <div class="risk-card__meter" :class="{ 'risk-card__meter--muted': !isSynced }" aria-hidden="true">
        <span
          v-for="(color, index) in segmentColors"
          :key="index"
          class="risk-card__segment"
          :style="{ background: color }"
        ></span>
        <span
          v-if="isSynced"
          class="risk-card__marker"
          :style="{ left: markerPosition }"
        ></span>
      </div>

      <div class="risk-card__categories" aria-hidden="true">
        <span v-for="band in riskBands" :key="band">{{ band }}</span>
      </div>
    </div>

    <p v-if="isSyncing" class="risk-card__description">
      We are syncing your tax data. You can still get financing while you wait.
    </p>

    <div v-else-if="isSynced" class="risk-card__footer">
      <p class="risk-card__description">Last update: {{ updatedAt }}</p>
      <div class="risk-card__actions">
        <button
          id="risk-card-view-details"
          type="button"
          class="risk-card__report"
          @click="openRiskPulse()"
        >
          View details
        </button>
        <a class="risk-card__report" :href="reportUrl" target="_blank" rel="noopener">
          Download Report
          <span class="risk-card__report-icon" aria-hidden="true"></span>
          <span class="risk-card__sr-only">(opens in a new tab)</span>
        </a>
      </div>
    </div>

    <p v-else class="risk-card__description">
      Connect your NPWP and Coretax to see your score. A healthy score can unlock lower interest
      rates.
    </p>

    <div v-if="variant === 'unsync'" class="risk-card__cta">
      <Button
        variant="outline"
        color="neutral"
        size="small"
        type="button"
        class="risk-card__cta-button"
        @click="openCompanyHealthDialog()"
      >
        Get Free Report
        <template #trailingIcon>
          <span class="risk-card__cta-arrow" aria-hidden="true"></span>
        </template>
      </Button>
    </div>

    <!-- Partners as the card's last row when synced: empty-state invitation before any partner shares, rotating scores after. -->
    <button
      v-if="isSynced"
      type="button"
      class="risk-card__partners"
      :class="{ 'risk-card__partners--empty': shared.length === 0 }"
      @click="openPartners()"
    >
      <template v-if="shared.length > 0">
        <span class="risk-card__partners-text">
          <span class="risk-card__partners-title">
            Partner scores
            <span class="risk-card__partners-meta">{{ shared.length }} of {{ partners.length }} shared</span>
          </span>
          <span class="risk-card__partners-slot" aria-hidden="true">
            <Transition name="risk-slide" mode="out-in">
              <span v-if="slide" :key="slide.id" class="risk-card__slide">
                <span class="risk-card__avatar">{{ slide.initials }}</span>
                <template v-if="slide.status === 'unlocked'">
                  <RiskBandChip :score="slide.score" />
                  <span class="risk-card__partner-score">{{ slide.score.toFixed(1) }}</span>
                </template>
                <RiskBlurredScore v-else :seed="slide.npwp" />
              </span>
            </Transition>
          </span>
        </span>
        <span class="risk-card__chevron" aria-hidden="true"></span>
      </template>

      <span v-else class="risk-card__empty-wrap">
        <span class="risk-card__empty-head">
          <span class="risk-card__partners-title">
            Lower risk on your next transaction
          </span>
          <span class="risk-card__chevron" aria-hidden="true"></span>
        </span>

        <span class="risk-card__empty-sub">
          Ask any of your {{ partners.length }} transacted partners to share their Company Health report.
        </span>

        <span class="risk-card__marquee" aria-hidden="true">
          <span class="risk-card__marquee-track">
            <span v-for="copy in 2" :key="copy" class="risk-card__marquee-group">
              <span
                v-for="partner in marqueePartners"
                :key="`${copy}-${partner.id}`"
                class="risk-card__partner-pill"
              >
                <span class="risk-card__pill-avatar">{{ partner.initials }}</span>
                <span class="risk-card__pill-name">{{ partner.name }}</span>
              </span>
            </span>
          </span>
        </span>
      </span>
    </button>
  </section>
</template>

<style scoped>
.risk-card {
  display: flex;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4);
  overflow: hidden;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-lg);
  background: var(--component-card-background);
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-body), sans-serif;
  text-align: center;
}

/* The partner row closes the synced state, full width, so the bottom padding goes. */
.risk-card--synced {
  padding-bottom: 0;
}

.risk-card__header {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
  text-align: left;
}

.risk-card__header h2 {
  margin: 0;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 400;
  line-height: var(--primitives-line-heights-sm);
}

.risk-card__logo {
  width: 77px;
  height: 18px;
  flex: 0 0 77px;
}

.risk-card__score {
  position: relative;
  display: flex;
  width: 100%;
  min-height: 54px;
  align-items: center;
  justify-content: center;
}

.risk-card__score--synced {
  gap: var(--primitives-padding-2);
}

.risk-card__value {
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-3xl);
  font-weight: 500;
  line-height: var(--primitives-line-heights-3xl);
}

.risk-card__blur {
  position: absolute;
  inset: 0;
  background: color-mix(in srgb, var(--component-card-background) 2%, transparent);
  backdrop-filter: blur(2px);
}

.risk-card__badge {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-1);
  padding: 2px var(--primitives-padding-2);
  border-radius: var(--primitives-border-radius-sm);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-3xs);
  white-space: nowrap;
}

.risk-card__badge--info {
  position: absolute;
  bottom: var(--primitives-padding-2);
  left: 50%;
  background: var(--semantic-bg-info-ach-color-bg-info-surface);
  color: var(--semantic-text-info-ach-color-text-info);
  font-weight: 400;
  transform: translateX(-50%);
}

.risk-card__badge--warning {
  background: var(--semantic-bg-warning-ach-color-bg-warning-surface);
  color: var(--semantic-text-warning-ach-color-text-warning);
}

.risk-card__badge strong {
  font-weight: 700;
}

.risk-card__badge-icon {
  width: var(--primitives-padding-3);
  height: var(--primitives-padding-3);
  flex: 0 0 var(--primitives-padding-3);
  background: currentColor;
  mask: url('/icons/common-actions/lock-open.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/common-actions/lock-open.svg') center / contain no-repeat;
}

.risk-card__badge-icon--sync {
  mask: url('/icons/ui-actions/sync.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/sync.svg') center / contain no-repeat;
}

.risk-card__sync-badge {
  display: flex;
  width: 100%;
  min-height: 54px;
  align-items: center;
  justify-content: center;
}

@media (prefers-reduced-motion: no-preference) {
  .risk-card__badge-icon--sync {
    animation: risk-card-sync-spin var(--component-risk-card-sync-spin-duration) linear infinite;
  }
}

@keyframes risk-card-sync-spin {
  to {
    transform: rotate(360deg);
  }
}

.risk-card__scale {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.risk-card__footer {
  display: flex;
  width: 100%;
  flex-direction: column;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.risk-card__actions {
  display: grid;
  width: calc(100% + var(--primitives-padding-4) + var(--primitives-padding-4));
  margin-inline: calc(-1 * var(--primitives-padding-4));
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: stretch;
  border-top: var(--primitives-border-width-default) solid var(--component-card-border);
}

.risk-card__range,
.risk-card__categories {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--component-risk-score-label-text);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-4xs);
}

.risk-card__categories {
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 400;
  line-height: var(--primitives-line-heights-2xs);
}

.risk-card__categories span {
  text-align: center;
}

.risk-card__meter {
  position: relative;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--primitives-padding-1);
}

.risk-card__meter--muted .risk-card__segment {
  opacity: 0.5;
}

.risk-card__segment {
  height: var(--primitives-padding-2);
  border-radius: var(--primitives-border-radius-xs);
}

.risk-card__marker {
  position: absolute;
  top: 50%;
  width: 10px;
  height: 10px;
  border: 2px solid var(--semantic-text-ach-color-text-default);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-card-background);
  transform: translate(-50%, -50%);
}

.risk-card__description {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 400;
  line-height: var(--primitives-line-heights-2xs);
}

.risk-card__report {
  display: inline-flex;
  width: 100%;
  min-width: 0;
  align-items: center;
  justify-content: center;
  gap: var(--primitives-padding-1);
  padding: var(--primitives-padding-2) var(--primitives-padding-1);
  border: 0;
  background: none;
  color: var(--semantic-text-ach-color-text-link);
  cursor: pointer;
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-2xs);
  text-decoration: none;
}

.risk-card__report + .risk-card__report {
  border-left: var(--primitives-border-width-default) solid var(--component-card-border);
}

.risk-card__sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.risk-card__report:hover {
  text-decoration: underline;
}

.risk-card__report:focus-visible,
.risk-card__cta-button:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: var(--primitives-border-width-2);
}

.risk-card__report-icon {
  width: var(--primitives-padding-3);
  height: var(--primitives-padding-3);
  flex: 0 0 var(--primitives-padding-3);
  background: var(--semantic-text-ach-color-text-link);
  mask: url('/icons/ui-actions/download.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/download.svg') center / contain no-repeat;
}

.risk-card__cta {
  display: flex;
  width: 100%;
  justify-content: center;
}

.risk-card__cta-button.ach-button--outlined.ach-button--color-neutral {
  width: 100%;
  border-color: var(--component-card-border);
  border-radius: var(--primitives-border-radius-infinite);
}

/* Partner row: tinted so it reads as an invitation. Flush under the actions row once synced; spaced below the copy or CTA before that. */
.risk-card__partners {
  display: flex;
  box-sizing: border-box;
  width: calc(100% + var(--primitives-padding-4) + var(--primitives-padding-4));
  min-width: 0;
  max-width: calc(100% + var(--primitives-padding-4) + var(--primitives-padding-4));
  align-items: center;
  gap: var(--primitives-padding-2);
  margin: var(--primitives-padding-1) calc(-1 * var(--primitives-padding-4)) 0;
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  overflow: hidden;
  border: 0;
  border-top: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: 0 0 var(--primitives-border-radius-lg) var(--primitives-border-radius-lg);
  background: color-mix(in srgb, var(--semantic-bg-ach-color-bg-illustration-tint) 45%, var(--component-card-background));
  color: inherit;
  cursor: pointer;
  font: inherit;
  text-align: left;
}

.risk-card--synced .risk-card__partners {
  margin-top: calc(-1 * var(--primitives-padding-3));
}

.risk-card__partners:hover {
  background: color-mix(in srgb, var(--semantic-bg-ach-color-bg-illustration-tint) 80%, var(--component-card-background));
}

.risk-card__partners:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: calc(-1 * var(--primitives-border-width-2));
}

.risk-card__partners-text {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.risk-card__partners-title {
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-2xs);
}

.risk-card__partners-meta {
  margin-left: var(--primitives-padding-1);
  color: var(--semantic-text-ach-color-text-secondary);
  font-weight: 400;
}

.risk-card__partners-slot {
  display: flex;
  height: 24px;
  align-items: center;
}

.risk-card__slide {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.risk-card__avatar {
  display: grid;
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  place-items: center;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-inverse);
  color: var(--semantic-text-ach-color-text-inverse);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
}

.risk-card__partners--empty {
  background:
    radial-gradient(
      ellipse 85% 130% at 92% 95%,
      var(--semantic-bg-info-ach-color-bg-info-surface) 0%,
      transparent 75%
    ),
    var(--component-card-background);
}

.risk-card__partners--empty:hover {
  background:
    radial-gradient(
      ellipse 95% 145% at 92% 95%,
      var(--semantic-bg-info-ach-color-bg-info-surface) 0%,
      transparent 82%
    ),
    var(--component-card-background);
}

.risk-card__empty-wrap {
  display: flex;
  width: 100%;
  min-width: 0;
  flex-direction: column;
  gap: var(--primitives-padding-2);
}

.risk-card__empty-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
}

.risk-card__empty-sub {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.risk-card__marquee {
  position: relative;
  display: block;
  width: 100%;
  height: 24px;
  min-width: 0;
  overflow: hidden;
  mask-image: linear-gradient(to right, transparent, currentColor 14px, currentColor calc(100% - 14px), transparent);
  -webkit-mask-image: linear-gradient(to right, transparent, currentColor 14px, currentColor calc(100% - 14px), transparent);
}

.risk-card__marquee-track {
  position: absolute;
  top: 0;
  left: 0;
  display: flex;
  height: 100%;
  align-items: center;
  width: max-content;
  will-change: transform;
  animation: risk-card-marquee-ltr 85s linear infinite;
}

.risk-card__partners--empty:hover .risk-card__marquee-track {
  animation-play-state: paused;
}

.risk-card__marquee-group {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: var(--primitives-padding-1);
  padding-right: var(--primitives-padding-1);
}

.risk-card__partner-pill {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-1);
  padding: 2px var(--primitives-padding-2) 2px 3px;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-card-background);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-2xs);
  line-height: var(--primitives-line-heights-2xs);
  white-space: nowrap;
}

.risk-card__pill-avatar {
  display: grid;
  width: 16px;
  height: 16px;
  flex: 0 0 16px;
  place-items: center;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
}

.risk-card__pill-name {
  font-weight: 500;
}

@keyframes risk-card-marquee-ltr {
  from {
    transform: translate3d(-50%, 0, 0);
  }
  to {
    transform: translate3d(0, 0, 0);
  }
}

.risk-card__partner-score {
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.risk-card__chevron {
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  background: var(--semantic-text-ach-color-text-secondary);
  mask: url('/icons/ui-actions/chevron-right.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/chevron-right.svg') center / contain no-repeat;
  transition: transform var(--semantic-motion-duration-fast);
}

.risk-card__partners:hover .risk-card__chevron {
  transform: translateX(2px);
}

/* Each partner slides up and out, the next one in. */
.risk-slide-enter-active,
.risk-slide-leave-active {
  transition:
    opacity var(--semantic-motion-duration-base) var(--semantic-motion-easing-emphasized),
    transform var(--semantic-motion-duration-base) var(--semantic-motion-easing-emphasized);
}

.risk-slide-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.risk-slide-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (prefers-reduced-motion: reduce) {
  .risk-card__chevron,
  .risk-slide-enter-active,
  .risk-slide-leave-active {
    transition: none;
  }

  .risk-card__marquee-track {
    animation: none;
    transform: none;
  }
}

.risk-card__cta-arrow {
  width: 14px;
  height: 14px;
  background: currentColor;
  mask: url('/icons/ui-actions/arrow-forward.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/arrow-forward.svg') center / contain no-repeat;
}
</style>
