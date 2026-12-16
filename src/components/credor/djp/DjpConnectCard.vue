<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import DjpLinkHeader from '@/components/credor/risk-pulse/DjpLinkHeader.vue'
import { verifiedCompany } from '@/components/credor/personalisation'
import {
  DJP_SYNC_STEPS,
  type DjpContext,
  type DjpStatus,
} from '@/composables/useDjpConnection'

const props = withDefaults(
  defineProps<{
    status: DjpStatus
    doneCount: number
    secondsLeft: number
    connectedAt: Date | null
    context?: DjpContext
    manualKey?: boolean
  }>(),
  {
    context: 'financing',
    manualKey: false,
  },
)

const emit = defineEmits<{
  connect: []
  manual: []
}>()

const benefits = computed(() =>
  props.context === 'risk-pulse'
    ? [
        {
          icon: '/icons/business-payments/query-stats.svg',
          text: 'See your Company Health score and partner risk insights',
        },
        {
          icon: '/icons/ui-actions/sync.svg',
          text: 'Sync tax filings and company profile automatically',
        },
        {
          icon: '/icons/business-payments/payments.svg',
          text: 'Unlock lower financing rates based on your tax history',
        },
      ]
    : [
        {
          icon: '/icons/business-payments/payments.svg',
          text: 'Financing offers tailored to your tax and transaction history',
        },
        {
          icon: '/icons/business-payments/query-stats.svg',
          text: 'See your Company Health score at no cost',
        },
        {
          icon: '/icons/ui-actions/check-circle.svg',
          text: 'Auto-fill company NPWP and tax identity details',
        },
      ],
)

const accessGroups = [
  {
    title: 'Achilles will',
    icon: '/icons/ui-actions/check.svg',
    tone: 'djp-card__access-icon--allow',
    items: ['Read your company profile and NPWP details'],
  },
  {
    title: 'Achilles won’t',
    icon: '/icons/ui-actions/block.svg',
    tone: 'djp-card__access-icon--deny',
    items: [
      'File, pay, or change anything in DJP Online',
      'Store your DJP Online password',
    ],
  },
] as const

const progress = computed(() => Math.round((props.doneCount / DJP_SYNC_STEPS.length) * 100))
const currentStep = computed(
  () => DJP_SYNC_STEPS[Math.min(props.doneCount, DJP_SYNC_STEPS.length - 1)],
)
const npwpLabel = computed(() => verifiedCompany.npwp.replace(/(\d{4})(?=\d)/g, '$1 '))
const connectedLabel = computed(() => {
  if (!props.connectedAt) return ''
  const formatted = new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(props.connectedAt)
  return `${formatted} WIB`
})
</script>

<template>
  <section class="djp-card" :class="{ 'djp-card--connected': status === 'connected' }" aria-labelledby="djp-card-title">
    <div v-if="status === 'idle'" class="djp-card__stack">
      <div class="djp-card__hero">
        <DjpLinkHeader status="idle" />
        <div class="djp-card__heading">
          <h2 id="djp-card-title" class="djp-card__title">Connect DJP Online</h2>
          <p class="djp-card__subtitle">
            Takes about a minute. Achilles signs in once, reads your company information, then signs out.
          </p>
        </div>
      </div>

      <section class="djp-card__section" aria-labelledby="djp-benefits-title">
        <h3 id="djp-benefits-title" class="djp-card__section-label">What you get</h3>
        <ul class="djp-card__benefits">
          <li v-for="item in benefits" :key="item.text" class="djp-card__benefit">
            <span
              class="djp-card__mask-icon djp-card__benefit-icon"
              :style="{ '--mask-icon': `url('${item.icon}')` }"
              aria-hidden="true"
            ></span>
            <span>{{ item.text }}</span>
          </li>
        </ul>
      </section>

      <div class="djp-card__access-grid">
        <section v-for="group in accessGroups" :key="group.title" class="djp-card__access-col">
          <h3 class="djp-card__section-label">{{ group.title }}</h3>
          <ul class="djp-card__access-list">
            <li v-for="item in group.items" :key="item" class="djp-card__access-item">
              <span
                class="djp-card__mask-icon djp-card__access-icon"
                :class="group.tone"
                :style="{ '--mask-icon': `url('${group.icon}')` }"
                aria-hidden="true"
              ></span>
              <span>{{ item }}</span>
            </li>
          </ul>
        </section>
      </div>

      <div class="djp-card__actions">
        <Button
          id="connect-djp-btn"
          type="button"
          color="primary"
          size="large"
          class="djp-card__primary-btn"
          @click="emit('connect')"
        >
          <template #leadingIcon>
            <span
              class="djp-card__mask-icon djp-card__btn-icon"
              style="--mask-icon: url('/icons/common-actions/lock.svg')"
              aria-hidden="true"
            ></span>
          </template>
          Connect DJP Online
        </Button>
        <p class="djp-card__manual-hint">
          Prefer to enter it yourself?
          <button type="button" class="djp-card__manual-link" @click="emit('manual')">
            Enter manually
          </button>
        </p>
      </div>
    </div>

    <div v-else-if="status === 'syncing'" class="djp-card__syncing">
      <DjpLinkHeader status="syncing" />
      <div class="djp-card__heading">
        <h2 id="djp-card-title" class="djp-card__title">Connecting to DJP Online</h2>
        <p class="djp-card__subtitle djp-card__tabular">
          About {{ secondsLeft }} {{ secondsLeft === 1 ? 'second' : 'seconds' }} left. You can continue other tasks while it finishes.
        </p>
      </div>
      <div class="djp-card__progress-wrap">
        <div
          class="djp-card__progress-track"
          role="progressbar"
          aria-label="Connection progress"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="progress"
        >
          <div class="djp-card__progress-fill" :style="{ width: `${progress}%` }"></div>
        </div>
        <p class="djp-card__sync-step" aria-live="polite">
          <span class="djp-card__spinner" aria-hidden="true"></span>
          <span>{{ currentStep }}</span>
        </p>
      </div>
      <Button type="button" variant="outline" color="neutral" size="default" @click="emit('connect')">
        View progress
      </Button>
    </div>

    <div v-else class="djp-card__connected">
      <p class="djp-card__status-ok">
        <span
          class="djp-card__mask-icon djp-card__status-icon"
          style="--mask-icon: url('/icons/ui-actions/check-circle.svg')"
          aria-hidden="true"
        ></span>
        <span>{{ manualKey ? 'Company details confirmed' : 'DJP Online connected' }}</span>
      </p>
      <div class="djp-card__company">
        <h2 id="djp-card-title" class="djp-card__company-name">{{ verifiedCompany.name }}</h2>
        <dl class="djp-card__facts">
          <div class="djp-card__fact">
            <dt>NPWP</dt>
            <dd class="djp-card__tabular">{{ npwpLabel }}</dd>
          </div>
          <div class="djp-card__fact">
            <dt>NPWP 15</dt>
            <dd class="djp-card__tabular">{{ verifiedCompany.npwp15 }}</dd>
          </div>
          <div class="djp-card__fact">
            <dt>NITKU</dt>
            <dd class="djp-card__tabular">{{ verifiedCompany.nitku }}</dd>
          </div>
          <div class="djp-card__fact">
            <dt>Address</dt>
            <dd>{{ verifiedCompany.address }}</dd>
          </div>
        </dl>
      </div>
      <p v-if="connectedLabel" class="djp-card__connected-at djp-card__tabular">
        {{ manualKey ? 'Confirmed' : 'Connected' }} {{ connectedLabel }}
      </p>
    </div>
  </section>
</template>

<style scoped>
.djp-card {
  width: 100%;
  padding: var(--primitives-padding-5);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-lg);
  background: linear-gradient(
    to top,
    var(--semantic-bg-info-ach-color-bg-info-surface-subtle) 0%,
    var(--component-card-background) 60%
  );
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-body), sans-serif;
}

.djp-card--connected {
  background: var(--component-card-background);
}

.djp-card__stack {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
}

.djp-card__hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--primitives-padding-3);
  text-align: center;
}

.djp-card__heading {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.djp-card__title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-xl);
  font-weight: 700;
  line-height: var(--primitives-line-heights-xl);
}

.djp-card__subtitle {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.djp-card__section {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  padding-top: var(--primitives-padding-4);
  border-top: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
}

.djp-card__section-label {
  margin: 0;
  color: var(--semantic-text-ach-color-text-subtle);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-xs);
}

.djp-card__benefits {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.djp-card__benefit {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.djp-card__mask-icon {
  display: block;
  flex-shrink: 0;
  background: currentColor;
  mask: var(--mask-icon) center / contain no-repeat;
  -webkit-mask: var(--mask-icon) center / contain no-repeat;
}

.djp-card__benefit-icon {
  width: 20px;
  height: 20px;
  color: var(--semantic-icon-info-ach-color-icon-info);
}

.djp-card__access-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--primitives-padding-4);
  padding-top: var(--primitives-padding-4);
  border-top: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
}

.djp-card__access-col {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
}

.djp-card__access-list {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  margin: 0;
  padding: 0;
  list-style: none;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.djp-card__access-item {
  display: flex;
  align-items: flex-start;
  gap: var(--primitives-padding-2);
}

.djp-card__access-icon {
  width: 16px;
  height: 16px;
  margin-top: 2px;
}

.djp-card__access-icon--allow {
  color: var(--semantic-icon-success-ach-color-icon-success);
}

.djp-card__access-icon--deny {
  color: var(--semantic-icon-ach-color-icon-secondary);
}

.djp-card__actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding-top: var(--primitives-padding-4);
  border-top: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
  text-align: center;
}

.djp-card__primary-btn {
  min-width: 240px;
}

.djp-card__btn-icon {
  width: 16px;
  height: 16px;
}

.djp-card__manual-hint {
  margin: 0;
  color: var(--semantic-text-ach-color-text-subtle);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.djp-card__manual-link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--semantic-text-ach-color-text-default);
  cursor: pointer;
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.djp-card__manual-link:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 2px;
}

.djp-card__syncing {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--primitives-padding-4);
  text-align: center;
}

.djp-card__progress-wrap {
  display: flex;
  width: 100%;
  max-width: 360px;
  flex-direction: column;
  gap: var(--primitives-padding-2);
}

.djp-card__progress-track {
  height: 4px;
  overflow: hidden;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.djp-card__progress-fill {
  height: 100%;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-brand-ach-color-brand-default);
  transition: width var(--semantic-motion-duration-base) ease;
}

.djp-card__sync-step {
  display: flex;
  margin: 0;
  align-items: center;
  justify-content: center;
  gap: var(--primitives-padding-2);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.djp-card__spinner {
  width: 12px;
  height: 12px;
  border: 2px solid var(--semantic-brand-ach-color-brand-default);
  border-top-color: transparent;
  border-radius: var(--primitives-border-radius-infinite);
  animation: djp-spin 900ms linear infinite;
}

.djp-card__connected {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
}

.djp-card__status-ok {
  display: flex;
  margin: 0;
  align-items: center;
  gap: var(--primitives-padding-1);
  color: var(--semantic-text-success-ach-color-text-success);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
}

.djp-card__status-icon {
  width: 16px;
  height: 16px;
}

.djp-card__company {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
}

.djp-card__company-name {
  margin: 0;
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 700;
  line-height: var(--primitives-line-heights-lg);
}

.djp-card__facts {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
  margin: 0;
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.djp-card__fact {
  display: flex;
  gap: var(--primitives-padding-3);
}

.djp-card__fact dt {
  width: 110px;
  flex-shrink: 0;
  color: var(--semantic-text-ach-color-text-secondary);
}

.djp-card__fact dd {
  min-width: 0;
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
}

.djp-card__connected-at {
  margin: 0;
  padding-top: var(--primitives-padding-3);
  border-top: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
  color: var(--semantic-text-ach-color-text-subtle);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.djp-card__tabular {
  font-variant-numeric: tabular-nums;
}

@keyframes djp-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 640px) {
  .djp-card__access-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .djp-card__progress-fill {
    transition: none;
  }

  .djp-card__spinner {
    animation: none;
  }
}
</style>
