<script setup lang="ts">
import { computed } from 'vue'
import RiskBlurredScore from './RiskBlurredScore.vue'
import { bandFor, bandStrong } from './shared'
import { scoreBandIndex } from '@/lib/risk-pulse'

const props = withDefaults(
  defineProps<{
    id?: string
    unlocked: boolean
    score?: number
    seed?: string
    caption?: string
    note?: string
    ariaLabel?: string
    blurredLabel?: string
    dataState?: string
  }>(),
  {
    seed: '',
    caption: '',
    note: '',
    ariaLabel: 'RiskPulse score',
  },
)

const bandMeaning = [
  'Weak signals across their tax and business data. Agree on terms with care.',
  'Mixed signals. Some areas need attention before larger deals.',
  'Healthy overall, with a few areas to watch.',
  'Strong and consistent signals across most areas.',
  'Consistently strong across every area we check.',
]

const hasScore = computed(() => props.unlocked && props.score !== undefined)
const band = computed(() => (hasScore.value && props.score !== undefined ? bandFor(props.score) : null))
const bandIndex = computed(() => (props.score !== undefined ? scoreBandIndex(props.score) : 0))
const markerLeft = computed(() => `${Math.min(97, Math.max(3, (((props.score ?? 1) - 1) / 4) * 100))}%`)
</script>

<template>
  <section
    :id="id"
    class="rp-card"
    :data-state="dataState"
    :style="band ? { '--rp-card-glow': band.muted } : undefined"
    :aria-label="ariaLabel"
    tabindex="-1"
  >
    <header class="rp-card__top">
      <img src="/logo/logo-riskpulse.svg" alt="RiskPulse" class="rp-card__logo">
      <div v-if="$slots.actions" class="rp-card__actions">
        <slot name="actions" />
      </div>
    </header>

    <div class="rp-card__body">
      <div class="rp-card__meaning">
        <template v-if="band">
          <div class="rp-card__meter" aria-hidden="true">
            <span
              v-for="(color, index) in bandStrong"
              :key="index"
              class="rp-card__segment"
              :class="{ 'rp-card__segment--dim': index !== bandIndex }"
              :style="{ background: color }"
            ></span>
            <span class="rp-card__marker" :style="{ left: markerLeft }"></span>
          </div>
          <p class="rp-card__band" :style="{ '--band-dot': band.strong }">{{ band.label }}</p>
          <p class="rp-card__text">{{ bandMeaning[bandIndex] }}</p>
        </template>
        <p v-else class="rp-card__text">{{ caption }}</p>
      </div>

      <div class="rp-card__score">
        <template v-if="hasScore && score !== undefined">
          <p class="rp-card__value">
            <span class="rp-card__number">{{ score.toFixed(1) }}</span><span class="rp-card__scale">/5</span>
          </p>
          <p v-if="note" class="rp-card__note">{{ note }}</p>
        </template>
        <RiskBlurredScore v-else size="lg" :seed="seed" :label="blurredLabel" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.rp-card {
  --rp-card-glow: var(--semantic-bg-ach-color-bg-illustration-tint);
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4) var(--primitives-padding-5);
  border-radius: var(--primitives-border-radius-md);
  background: radial-gradient(
    70% 100% at 50% 0%,
    color-mix(in srgb, var(--rp-card-glow) 50%, var(--component-card-background)) 0%,
    var(--component-card-background) 70%
  );
  box-shadow:
    calc(var(--primitives-shadows-sm-shadow-1-x) * 1px)
      calc(var(--primitives-shadows-sm-shadow-1-y) * 1px)
      calc(var(--primitives-shadows-sm-shadow-1-blur) * 1px)
      var(--primitives-shadows-sm-color);
}

.rp-card:focus {
  outline: none;
}

.rp-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
}

.rp-card__logo {
  height: 22px;
}

.rp-card__actions {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.rp-card__body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--primitives-padding-5);
}

.rp-card__meaning {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.rp-card__meter {
  position: relative;
  display: grid;
  max-width: 240px;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 3px;
  margin-bottom: var(--primitives-padding-2);
}

.rp-card__segment {
  height: var(--primitives-padding-2);
  border-radius: var(--primitives-border-radius-xs);
}

.rp-card__segment--dim {
  opacity: 0.3;
}

.rp-card__marker {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  border: 2px solid var(--semantic-text-ach-color-text-default);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-card-background);
  transform: translate(-50%, -50%);
}

.rp-card__band {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  margin: 0;
  font-size: var(--primitives-font-sizes-md);
  font-weight: 600;
  line-height: var(--primitives-line-heights-md);
}

.rp-card__band::before {
  width: var(--primitives-padding-2);
  height: var(--primitives-padding-2);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--band-dot);
  content: '';
}

.rp-card__text {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.rp-card__score {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  text-align: right;
}

.rp-card__value {
  margin: 0;
  white-space: nowrap;
}

.rp-card__number {
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-4xl);
  font-weight: 700;
  line-height: var(--primitives-line-heights-4xl);
  font-variant-numeric: tabular-nums;
}

.rp-card__scale {
  margin-left: 2px;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-md);
}

.rp-card__note {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
