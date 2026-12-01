<script setup lang="ts">
import { ref, watch, type StyleValue } from 'vue'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import RiskPartnerDemoStage from './RiskPartnerDemoStage.vue'
import { ACCESS_DAYS } from './partner-access'

const open = defineModel<boolean>('open', { default: false })
const activeScene = ref(0)
const SCENE_DURATION_MS = 6500

watch(open, (isOpen) => {
  if (isOpen) activeScene.value = 0
})

const emit = defineEmits<{
  browse: []
  lookup: []
}>()

const dialogStyle: StyleValue = {
  width: 'min(calc(100% - 2rem), 880px)',
  maxWidth: '880px',
  padding: '0',
  overflow: 'auto',
}

const highlights = [
  {
    icon: '/icons/business-payments/credit-score.svg',
    title: 'Check any business partner',
    body: 'Request Company Health scores from companies you transact with, or look up any company by NPWP.',
  },
  {
    icon: '/icons/privacy-security/security.svg',
    title: 'Consent-first and private',
    body: 'Send a secure consent link by email or chat. Your partner decides whether to share, and raw invoices or tax filings stay private.',
  },
  {
    icon: '/icons/common-actions/visibility.svg',
    title: `${ACCESS_DAYS}-day read-only access`,
    body: `Once approved, view their RiskPulse breakdown and download a PDF report for ${ACCESS_DAYS} days.`,
  },
] as const

function close() {
  open.value = false
}

function handleBrowse() {
  open.value = false
  emit('browse')
}

function handleLookup() {
  open.value = false
  emit('lookup')
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="rp-onboard-dialog" :style="dialogStyle" :show-close="false">
      <div class="rp-onboard__grid">
        <div class="rp-onboard__content">
          <div class="rp-onboard__copy">
            <img
              class="rp-onboard__logo"
              src="/logo/logo-riskpulse.svg"
              alt="Credor RiskPulse"
            />

            <DialogTitle class="rp-onboard__title">
              Check partner scores before your next deal
            </DialogTitle>

            <DialogDescription class="rp-onboard__desc">
              RiskPulse is not just for your own company. You can request a supplier or buyer's Company Health score before offering credit terms.
            </DialogDescription>

            <ul
              class="rp-onboard__list"
              :style="{ '--onboard-scene-duration': `${SCENE_DURATION_MS}ms` }"
            >
              <li v-for="(item, idx) in highlights" :key="item.title">
                <button
                  type="button"
                  class="rp-onboard__item"
                  :class="{ 'rp-onboard__item--active': activeScene === idx }"
                  :aria-pressed="activeScene === idx"
                  @click="activeScene = idx"
                >
                  <span class="rp-onboard__rail" aria-hidden="true">
                    <span
                      v-if="open && activeScene === idx"
                      :key="`rail-${activeScene}`"
                      class="rp-onboard__rail-fill"
                    ></span>
                  </span>
                  <span
                    class="rp-onboard__icon"
                    :style="{ '--onboard-icon': `url('${item.icon}')` }"
                    aria-hidden="true"
                  ></span>
                  <span class="rp-onboard__item-copy">
                    <span class="rp-onboard__item-title">{{ item.title }}</span>
                    <span class="rp-onboard__item-body">{{ item.body }}</span>
                  </span>
                </button>
              </li>
            </ul>

            <div class="rp-onboard__actions">
              <Button
                type="button"
                class="rp-onboard__cta"
                @click="handleBrowse"
              >
                Browse partners
                <template #trailingIcon>
                  <span class="rp-onboard__cta-arrow" aria-hidden="true"></span>
                </template>
              </Button>

              <Button
                type="button"
                variant="outline"
                color="neutral"
                class="rp-onboard__secondary"
                @click="handleLookup"
              >
                Request by NPWP
              </Button>
            </div>
          </div>
        </div>

        <!-- Right visual stage: animated RiskPulse partner workflow -->
        <div class="rp-onboard__visual">
          <RiskPartnerDemoStage
            v-model:scene="activeScene"
            :active="open"
            :duration-ms="SCENE_DURATION_MS"
          />
        </div>
      </div>

      <button type="button" class="rp-onboard__close" aria-label="Close" @click="close">
        <img src="/icons/ui-actions/close.svg" alt="" aria-hidden="true" />
      </button>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.rp-onboard__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) 360px;
  align-items: stretch;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-body), sans-serif;
}

.rp-onboard__content {
  display: flex;
  box-sizing: border-box;
  align-items: center;
  padding: var(--primitives-padding-7) var(--primitives-padding-6) var(--primitives-padding-7)
    var(--primitives-padding-7);
}

.rp-onboard__copy {
  display: flex;
  width: 100%;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--primitives-padding-3);
}

.rp-onboard__logo {
  display: block;
  width: auto;
  height: 22px;
}

.rp-onboard__title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 700;
  letter-spacing: var(--primitives-letter-spacing-tight);
  line-height: var(--primitives-line-heights-lg);
}

.rp-onboard__desc {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 400;
  line-height: var(--primitives-line-heights-sm);
}

.rp-onboard__list {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  margin: var(--primitives-padding-1) 0;
  padding: 0;
  list-style: none;
}

.rp-onboard__item {
  position: relative;
  display: flex;
  width: 100%;
  align-items: flex-start;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-2) 0 var(--primitives-padding-2) var(--primitives-padding-3);
  border: 0;
  border-radius: var(--primitives-border-radius-xs);
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  opacity: 0.62;
  transition: opacity var(--semantic-motion-duration-base) ease;
}

.rp-onboard__item:hover {
  opacity: 0.88;
}

.rp-onboard__item--active {
  opacity: 1;
}

.rp-onboard__item:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 2px;
}

.rp-onboard__rail {
  position: absolute;
  top: var(--primitives-padding-2);
  bottom: var(--primitives-padding-2);
  left: 0;
  width: 2px;
  overflow: hidden;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-progress-bar-track);
}

.rp-onboard__rail-fill {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-progress-bar-fill);
  transform-origin: top center;
  animation: onboard-rail-fill var(--onboard-scene-duration, 6500ms) linear forwards;
}

@keyframes onboard-rail-fill {
  from {
    transform: scaleY(0);
  }
  to {
    transform: scaleY(1);
  }
}

.rp-onboard__icon {
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  margin-top: 2px;
  background: var(--semantic-icon-ach-color-icon-subtle);
  mask-image: var(--onboard-icon);
  mask-position: center;
  mask-repeat: no-repeat;
  mask-size: contain;
  -webkit-mask-image: var(--onboard-icon);
  -webkit-mask-position: center;
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-size: contain;
  transition: background-color var(--semantic-motion-duration-base) ease;
}

.rp-onboard__item--active .rp-onboard__icon {
  background: var(--semantic-text-ach-color-text-link);
}

@media (prefers-reduced-motion: reduce) {
  .rp-onboard__item,
  .rp-onboard__icon {
    transition: none;
  }

  .rp-onboard__rail-fill {
    animation: none;
    transform: scaleY(1);
  }
}

.rp-onboard__item-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.rp-onboard__item-title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-xs);
}

.rp-onboard__item-body {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-sm);
}

.rp-onboard__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding-top: var(--primitives-padding-2);
}

.rp-onboard__cta-arrow {
  width: var(--component-button-size-default-icon-size);
  height: var(--component-button-size-default-icon-size);
  background: currentColor;
  mask: url('/icons/ui-actions/arrow-forward.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/arrow-forward.svg') center / contain no-repeat;
}

.rp-onboard__visual {
  position: relative;
  display: flex;
  min-height: 430px;
  overflow: hidden;
  border-left: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-illustration);
}

.rp-onboard__close {
  position: absolute;
  z-index: 2;
  top: var(--primitives-padding-3);
  right: var(--primitives-padding-3);
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-infinite);
  background: color-mix(in srgb, var(--component-card-background) 90%, transparent);
  color: var(--semantic-text-ach-color-text-default);
  cursor: pointer;
}

.rp-onboard__close img {
  display: block;
  width: 18px;
  height: 18px;
}

.rp-onboard__close:hover {
  background: var(--component-card-background);
}

.rp-onboard__close:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: var(--primitives-border-width-2);
}

@container (max-width: 1040px) {
  .rp-onboard__content {
    padding: var(--primitives-padding-6);
  }
}

@media (max-width: 960px) {
  .rp-onboard__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .rp-onboard__visual {
    display: none;
  }

  .rp-onboard__content {
    padding: var(--primitives-padding-6);
  }

  .rp-onboard__title {
    font-size: var(--primitives-font-sizes-3xl);
    line-height: var(--primitives-line-heights-3xl);
  }
}

@media (max-width: 600px) {
  .rp-onboard__content {
    padding: var(--primitives-padding-5);
    padding-top: var(--primitives-padding-10);
  }

  .rp-onboard__title {
    font-size: var(--primitives-font-sizes-2xl);
    line-height: var(--primitives-line-heights-2xl);
  }

  .rp-onboard__cta,
  .rp-onboard__secondary {
    width: 100%;
  }
}
</style>
