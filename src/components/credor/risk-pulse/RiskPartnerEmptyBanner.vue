<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { bandStrong } from './shared'
import type { PartnerScore } from './partner-access'

const props = withDefaults(
  defineProps<{
    partners: PartnerScore[]
    headingId?: string
  }>(),
  {
    headingId: 'rp-partners-title',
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
  <section class="pb" :aria-labelledby="headingId">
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

      <div class="pb__actions">
        <Button
          type="button"
          variant="outline"
          color="neutral"
          size="small"
          class="pb__explore-btn"
          @click="emit('explore')"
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
          @click="emit('howItWorks')"
        >
          How it works
        </Button>
      </div>
    </div>

    <!-- Cropped stacked Partner Report RiskPulse skeleton UI -->
    <div class="pb__stage" aria-hidden="true">
      <div class="pb-mock">
        <div class="pb-mock__back pb-mock__back--outer"></div>
        <div class="pb-mock__back pb-mock__back--inner"></div>

        <div class="pb-mock__front">
          <div class="pb-mock__head">
            <div class="pb-mock__head-left">
              <span class="pb-mock__kicker">Partner Report</span>
              <img src="/logo/logo-riskpulse.svg" alt="" class="pb-mock__logo" />
            </div>
            <span class="pb-mock__lock">
              <span class="pb-mock__lock-icon"></span>
            </span>
          </div>

          <div class="pb-mock__entity">
            <span class="pb-mock__avatar"></span>
            <div class="pb-mock__entity-lines">
              <span class="pb-mock__skel pb-mock__skel--title"></span>
              <span class="pb-mock__skel pb-mock__skel--sub"></span>
            </div>
          </div>

          <div class="pb-mock__score-block">
            <div class="pb-mock__score-row">
              <span class="pb-mock__skel pb-mock__skel--score"></span>
              <span class="pb-mock__skel pb-mock__skel--chip"></span>
            </div>
            <div class="pb-mock__meter">
              <span
                v-for="(color, idx) in bandStrong"
                :key="idx"
                class="pb-mock__seg"
                :style="{ background: color }"
              ></span>
            </div>
          </div>

          <div class="pb-mock__rows">
            <div class="pb-mock__row">
              <span class="pb-mock__skel pb-mock__skel--label-lg"></span>
              <span class="pb-mock__skel pb-mock__skel--val"></span>
            </div>
            <div class="pb-mock__row">
              <span class="pb-mock__skel pb-mock__skel--label-sm"></span>
              <span class="pb-mock__skel pb-mock__skel--val"></span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.pb {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.32fr) minmax(220px, 0.88fr);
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

/* Right stage: cropped stacked Partner Report skeleton UI */
.pb__stage {
  position: relative;
  min-width: 0;
  min-height: 188px;
}

.pb-mock {
  position: absolute;
  top: var(--primitives-padding-5);
  left: var(--primitives-padding-2);
  right: -22px;
  bottom: -18px;
}

.pb-mock__back {
  position: absolute;
  inset: 0;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--component-card-background);
}

.pb-mock__back--outer {
  background: color-mix(in srgb, var(--component-card-background) 78%, var(--semantic-bg-ach-color-bg-illustration-tint));
  transform: translate(14px, -12px);
  opacity: 0.75;
}

.pb-mock__back--inner {
  background: color-mix(in srgb, var(--component-card-background) 92%, var(--semantic-bg-ach-color-bg-illustration-tint));
  transform: translate(7px, -6px);
  box-shadow: var(--semantic-elevation-ach-elevation-1);
}

.pb-mock__front {
  position: relative;
  display: flex;
  height: 100%;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--component-card-background);
  box-shadow: var(--semantic-elevation-ach-elevation-2);
}

.pb-mock__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
  padding-right: var(--primitives-padding-5);
}

.pb-mock__head-left {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.pb-mock__kicker {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  white-space: nowrap;
}

.pb-mock__logo {
  width: 54px;
  height: 13px;
}

.pb-mock__lock {
  display: grid;
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  place-items: center;
  border-radius: var(--primitives-border-radius-xs);
  background: var(--semantic-bg-info-ach-color-bg-info-surface);
  color: var(--semantic-text-info-ach-color-text-info);
}

.pb-mock__lock-icon {
  width: 12px;
  height: 12px;
  background: currentColor;
  mask: url('/icons/common-actions/lock.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/common-actions/lock.svg') center / contain no-repeat;
}

.pb-mock__entity {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.pb-mock__avatar {
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.pb-mock__entity-lines {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 5px;
}

.pb-mock__skel {
  display: block;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.pb-mock__skel--title {
  width: 68%;
  height: 8px;
  background: var(--semantic-border-ach-color-border-strong);
  opacity: 0.45;
}

.pb-mock__skel--sub {
  width: 44%;
  height: 6px;
}

.pb-mock__score-block {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.pb-mock__score-row {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.pb-mock__skel--score {
  width: 34px;
  height: 16px;
  border-radius: var(--primitives-border-radius-xs);
  background: var(--semantic-border-ach-color-border-strong);
  opacity: 0.45;
}

.pb-mock__skel--chip {
  width: 54px;
  height: 14px;
  background: var(--semantic-bg-info-ach-color-bg-info-surface);
}

.pb-mock__meter {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 3px;
}

.pb-mock__seg {
  height: 5px;
  border-radius: var(--primitives-border-radius-xs);
  opacity: 0.65;
}

.pb-mock__rows {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  padding-right: var(--primitives-padding-5);
}

.pb-mock__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
}

.pb-mock__skel--label-lg {
  width: 56%;
  height: 6px;
}

.pb-mock__skel--label-sm {
  width: 42%;
  height: 6px;
}

.pb-mock__skel--val {
  width: 28px;
  height: 6px;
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
    min-height: 156px;
  }

  .pb-mock {
    top: var(--primitives-padding-3);
    left: var(--primitives-padding-6);
    right: -12px;
    bottom: -18px;
  }
}
</style>
