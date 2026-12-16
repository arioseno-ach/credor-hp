<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import RiskGauge from './RiskGauge.vue'
import type { PartnerScore } from './partner-access'

const props = withDefaults(
  defineProps<{
    partners: PartnerScore[]
    headingId?: string
    compact?: boolean
  }>(),
  {
    headingId: 'rp-partners-title',
    compact: false,
  },
)

const emit = defineEmits<{
  explore: []
  howItWorks: []
}>()

const marqueePartners = computed(() =>
  props.partners.map((item) => ({
    id: item.id,
    initials: item.initials,
    name: item.name,
  })),
)
</script>

<template>
  <section
    class="pb"
    :class="{ 'pb--compact': compact }"
    :aria-labelledby="headingId"
    @click="compact && emit('explore')"
  >
    <div class="pb__copy">
      <div class="pb__brand-row">
        <img src="/logo/logo-riskpulse.svg" alt="" aria-hidden="true" class="pb__brand-logo" />
        <span class="pb__eyebrow">Partner scores</span>
      </div>

      <div class="pb__text-group">
        <h2 :id="headingId" class="pb__title" tabindex="-1">
          Lower risk on your next transaction
        </h2>
        <p class="pb__subtitle">
          Ask any of your {{ partners.length }} transacted partners to share their Company Health report.
        </p>
      </div>

      <div class="pb__marquee" aria-label="Companies you have transacted with">
        <div class="pb__marquee-track">
          <ul
            v-for="copy in 2"
            :key="copy"
            class="pb__marquee-group"
            :aria-hidden="copy === 2 ? 'true' : undefined"
          >
            <li v-for="partner in marqueePartners" :key="`${copy}-${partner.id}`" class="pb__pill">
              <span class="pb__pill-avatar" aria-hidden="true">{{ partner.initials }}</span>
              <span class="pb__pill-name">{{ partner.name }}</span>
            </li>
          </ul>
        </div>
      </div>

      <div v-if="!compact" class="pb__actions">
        <Button
          type="button"
          variant="outline"
          color="neutral"
          size="small"
          class="pb__explore-btn"
          @click.stop="emit('explore')"
        >
          Explore partners
          <template #trailingIcon>
            <span class="pb__arrow" aria-hidden="true"></span>
          </template>
        </Button>
        <Button
          type="button"
          variant="link"
          size="small"
          class="pb__link-btn"
          @click.stop="emit('howItWorks')"
        >
          How it works
        </Button>
      </div>
    </div>

    <!-- Cropped Shared Partner Report preview (static, masked company identity) -->
    <div class="pb__stage">
      <div class="pb-shot" aria-hidden="true">
        <div class="pb-shot__macbar">
          <span class="pb-shot__dots">
            <span class="pb-shot__dot pb-shot__dot--red"></span>
            <span class="pb-shot__dot pb-shot__dot--yellow"></span>
            <span class="pb-shot__dot pb-shot__dot--green"></span>
          </span>
          <span class="pb-shot__url">
            <span class="pb-shot__url-lock"></span>
            <span>achilles.id/partner-report</span>
          </span>
        </div>

        <div class="pb-shot__canvas">
          <div class="pb-shot__scaled">
            <div class="pb-shot__head">
              <span class="pb-shot__avatar">SL</span>
              <div class="pb-shot__head-copy">
                <span class="pb-shot__eyebrow">Shared report · Company Health</span>
                <span class="pb-shot__company">PT ****** ******** ******</span>
                <span class="pb-shot__npwp">NPWP **.***.***.*-***.*** · Last update: ** *** 2026</span>
              </div>
              <span class="pb-shot__pdf">Download PDF</span>
            </div>

            <div class="pb-shot__banner">
              <span class="pb-shot__eye"></span>
              <span>
                <strong>Your partner</strong> shared this report with you. Read only for 90 days.
              </span>
            </div>

            <div class="pb-shot__tabs">
              <span class="pb-shot__tab pb-shot__tab--active">Verdict</span>
              <span class="pb-shot__tab">Highlights</span>
              <span class="pb-shot__tab">Breakdown</span>
            </div>

            <div class="pb-shot__verdict">
              <div class="pb-shot__gauge-wrap">
                <RiskGauge :score="3.9" />
              </div>
              <div class="pb-shot__verdict-copy">
                <span class="pb-shot__verdict-title">In the Stable band.</span>
                <span class="pb-shot__verdict-sub">
                  The areas below explain how this company scores.
                </span>
                <span class="pb-shot__verdict-meta">Based on ** of 106 indicators</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="compact" class="pb__stage-overlay">
        <div class="pb__actions">
          <Button
            type="button"
            size="small"
            class="pb__explore-btn"
            @click.stop="emit('explore')"
          >
            Explore partners
            <template #trailingIcon>
              <span class="pb__arrow" aria-hidden="true"></span>
            </template>
          </Button>
          <Button
            type="button"
            variant="link"
            size="small"
            class="pb__link-btn"
            @click.stop="emit('howItWorks')"
          >
            How it works
          </Button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.pb {
  --pb-ease: cubic-bezier(0.22, 1, 0.36, 1);
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(240px, 0.95fr);
  align-items: stretch;
  gap: var(--primitives-padding-4);
  min-width: 0;
  overflow: hidden;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-lg);
  background:
    radial-gradient(
      ellipse 70% 125% at 88% 80%,
      var(--semantic-bg-info-ach-color-bg-info-surface) 0%,
      transparent 72%
    ),
    var(--component-card-background);
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-body), sans-serif;
}

.pb__copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  justify-content: center;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-5) var(--primitives-padding-6);
}

.pb__brand-row {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.pb__brand-logo {
  width: 70px;
  height: 16px;
  flex: 0 0 auto;
}

.pb__eyebrow {
  padding-left: var(--primitives-padding-2);
  border-left: var(--primitives-border-width-default) solid var(--component-card-border);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  letter-spacing: 0.04em;
  line-height: var(--primitives-line-heights-2xs);
  text-transform: uppercase;
}

.pb__text-group {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.pb__title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 700;
  line-height: var(--primitives-line-heights-lg);
}

.pb__title:focus {
  outline: none;
}

.pb__subtitle {
  margin: 0;
  max-width: 44ch;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-sm);
}

/* Slow left-to-right partner name marquee */
.pb__marquee {
  position: relative;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  mask-image: linear-gradient(to right, transparent, currentColor 18px, currentColor calc(100% - 18px), transparent);
  -webkit-mask-image: linear-gradient(to right, transparent, currentColor 18px, currentColor calc(100% - 18px), transparent);
}

.pb__marquee-track {
  display: flex;
  width: max-content;
  will-change: transform;
  animation: rp-marquee-ltr 85s linear infinite;
}

.pb__marquee:hover .pb__marquee-track,
.pb__marquee:focus-within .pb__marquee-track {
  animation-play-state: paused;
}

.pb__marquee-group {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: var(--primitives-padding-2);
  margin: 0;
  padding: 0 var(--primitives-padding-2) 0 0;
  list-style: none;
}

.pb__pill {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-1);
  padding: 3px var(--primitives-padding-2) 3px 4px;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-card-background);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
  white-space: nowrap;
}

.pb__pill-avatar {
  display: grid;
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  place-items: center;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
}

.pb__pill-name {
  font-weight: 500;
}

.pb__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-3);
}

.pb__explore-btn.ach-button--outlined.ach-button--color-neutral {
  border-color: var(--component-card-border);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-card-background);
}

.pb__arrow {
  display: block;
  width: var(--component-button-size-small-icon-size);
  height: var(--component-button-size-small-icon-size);
  background: currentColor;
  mask: url('/icons/ui-actions/arrow-forward.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/arrow-forward.svg') center / contain no-repeat;
}

.pb__link-btn {
  padding-inline: var(--primitives-padding-1);
  font-size: var(--component-button-size-small-font-size);
  line-height: var(--component-button-size-small-line-height);
}

/* Right stage: cropped Shared Partner Report window */
.pb__stage {
  position: relative;
  min-width: 0;
  min-height: 212px;
}

.pb-shot {
  position: absolute;
  top: var(--primitives-padding-4);
  left: 0;
  right: -24px;
  bottom: -24px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md) 0 0 0;
  background: var(--component-card-background);
  box-shadow: var(--semantic-elevation-ach-elevation-2);
}

.pb-shot__macbar {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-5);
  padding: 6px var(--primitives-padding-3);
  border-bottom: var(--primitives-border-width-default) solid var(--component-card-border);
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.pb-shot__dots {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
}

.pb-shot__dot {
  width: 7px;
  height: 7px;
  border-radius: var(--primitives-border-radius-infinite);
}

.pb-shot__dot--red {
  background: var(--component-risk-score-meter-low-strong);
}

.pb-shot__dot--yellow {
  background: var(--component-risk-score-meter-good-strong);
}

.pb-shot__dot--green {
  background: var(--component-risk-score-meter-excellent-strong);
}

.pb-shot__url {
  display: inline-flex;
  flex: 0 0 210px;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin-left: var(--primitives-padding-4);
  padding: 2px var(--primitives-padding-2);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--component-card-background);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  white-space: nowrap;
}

.pb-shot__url-lock {
  width: 9px;
  height: 9px;
  flex: 0 0 9px;
  background: currentColor;
  mask: url('/icons/common-actions/lock.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/common-actions/lock.svg') center / contain no-repeat;
}

.pb-shot__canvas {
  position: relative;
  flex: 1;
  overflow: hidden;
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
}

.pb-shot__scaled {
  width: 600px;
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  transform: scale(0.56);
  transform-origin: top left;
}

.pb-shot__head {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-3);
}

.pb-shot__avatar {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  place-items: center;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-canvas);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 700;
}

.pb-shot__head-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.pb-shot__eyebrow {
  color: var(--semantic-text-ach-color-text-link);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.pb-shot__company {
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 700;
  line-height: var(--primitives-line-heights-lg);
  white-space: nowrap;
}

.pb-shot__npwp {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-variant-numeric: tabular-nums;
}

.pb-shot__pdf {
  flex: 0 0 auto;
  padding: 6px 12px;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-infinite);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  white-space: nowrap;
}

.pb-shot__banner {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-illustration);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-illustration-tint);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  white-space: nowrap;
}

.pb-shot__eye {
  width: 14px;
  height: 14px;
  flex: 0 0 14px;
  background: var(--semantic-text-ach-color-text-link);
  mask: url('/icons/common-actions/visibility.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/common-actions/visibility.svg') center / contain no-repeat;
}

.pb-shot__tabs {
  display: flex;
  gap: var(--primitives-padding-5);
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
}

.pb-shot__tab {
  padding-bottom: var(--primitives-padding-2);
  border-bottom: 2px solid transparent;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
}

.pb-shot__tab--active {
  border-bottom-color: var(--semantic-text-ach-color-text-default);
  color: var(--semantic-text-ach-color-text-default);
  font-weight: 600;
}

.pb-shot__verdict {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-6);
  padding-top: var(--primitives-padding-2);
}

.pb-shot__gauge-wrap {
  width: 210px;
  flex: 0 0 210px;
}

.pb-shot__verdict-copy {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pb-shot__verdict-title {
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 700;
}

.pb-shot__verdict-sub {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
}

.pb-shot__verdict-meta {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-variant-numeric: tabular-nums;
}

@keyframes rp-marquee-ltr {
  from {
    transform: translate3d(-50%, 0, 0);
  }
  to {
    transform: translate3d(0, 0, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .pb__marquee-track {
    animation: none;
    transform: none;
  }
}

@media (max-width: 680px) {
  .pb {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }

  .pb__stage {
    min-height: 180px;
  }

  .pb-shot {
    left: var(--primitives-padding-6);
    right: -12px;
    bottom: -20px;
  }
}

/* Compact 320px right-sidebar variant */
.pb--compact {
  grid-template-columns: minmax(0, 1fr);
  gap: 0;
  cursor: pointer;
  transition: box-shadow 0.2s var(--pb-ease);
  background:
    radial-gradient(
      ellipse 110% 65% at 50% 88%,
      var(--semantic-bg-info-ach-color-bg-info-surface) 0%,
      transparent 74%
    ),
    var(--component-card-background);
}

.pb--compact:hover,
.pb--compact:focus-within {
  box-shadow: var(--semantic-elevation-ach-elevation-2);
}

.pb--compact .pb__stage-overlay {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--primitives-padding-4);
  background: color-mix(in srgb, var(--component-card-background) 60%, transparent);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s var(--pb-ease);
}

.pb--compact .pb-shot {
  transition: filter 0.2s var(--pb-ease);
}

.pb--compact:hover .pb-shot,
.pb--compact:focus-within .pb-shot {
  filter: blur(3px);
}

.pb--compact .pb__actions {
  justify-content: center;
  gap: var(--primitives-padding-2);
  transform: translateY(4px);
  transition: transform 0.2s var(--pb-ease);
}

.pb--compact:hover .pb__stage-overlay,
.pb--compact:focus-within .pb__stage-overlay {
  opacity: 1;
  pointer-events: auto;
}

.pb--compact:hover .pb__actions,
.pb--compact:focus-within .pb__actions {
  transform: translateY(0);
}

.pb--compact .pb__copy {
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4);
}

.pb--compact .pb__title {
  font-size: var(--primitives-font-sizes-base);
  line-height: var(--primitives-line-heights-base);
}

.pb--compact .pb__stage {
  min-height: 168px;
}

.pb--compact .pb-shot {
  top: var(--primitives-padding-1);
  left: var(--primitives-padding-4);
  right: calc(-1 * var(--primitives-padding-4));
  bottom: calc(-1 * var(--primitives-padding-4));
}

.pb--compact .pb-shot__macbar {
  gap: var(--primitives-padding-3);
}

.pb--compact .pb-shot__url {
  flex: 0 1 176px;
  margin-left: var(--primitives-padding-2);
}

.pb--compact .pb-shot__scaled {
  transform: scale(0.5);
}
</style>
