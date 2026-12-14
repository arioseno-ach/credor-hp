<script setup lang="ts">
import { ref, watch, type StyleValue } from 'vue'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import CredorFinancingDemoStage from './CredorFinancingDemoStage.vue'

const open = defineModel<boolean>('open', { default: false })
const activeScene = ref(0)
const autoAdvance = ref(true)
const SCENE_DURATION_MS = 4500

watch(open, (isOpen) => {
  if (isOpen) {
    activeScene.value = 0
    autoAdvance.value = true
  }
})

const emit = defineEmits<{
  continue: []
}>()

const dialogStyle: StyleValue = {
  width: 'min(calc(100% - 2rem), 880px)',
  maxWidth: '880px',
  padding: '0',
  overflow: 'auto',
}

const highlights = [
  {
    icon: '/icons/business-payments/account-balance.svg',
    title: 'Complete your documents',
    body: 'Add your company documents. Already complete? Skip to your invoice.',
  },
  {
    icon: '/icons/business-payments/receipt.svg',
    title: 'Create or select an invoice and apply',
    body: 'Create a new sales (AR) or purchase (AP) invoice in Achilles, or pick an unpaid one.',
  },
  {
    icon: '/icons/business-payments/account-balance-wallet.svg',
    title: 'Choose an offer and get disbursed',
    body: 'Compare the amount, total cost and due date. Funds are disbursed after approval.',
  },
] as const

function selectStep(idx: number) {
  autoAdvance.value = false
  activeScene.value = idx
}

function close() {
  open.value = false
}

function handleContinue() {
  open.value = false
  emit('continue')
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="fin-onboard-dialog" :style="dialogStyle" :show-close="false">
      <div class="fin-onboard__grid">
        <div class="fin-onboard__content">
          <div class="fin-onboard__copy">
            <img
              class="fin-onboard__logo"
              src="/logo/logo-credor-lockup-full-color-24px.svg"
              alt="Credor"
            />

            <div class="fin-onboard__header">
              <DialogTitle class="fin-onboard__title">
                Get working capital from your unpaid invoices
              </DialogTitle>

              <DialogDescription class="fin-onboard__desc">
                Finance your sales (AR) or purchase (AP) invoices up to Rp5 billion, with interest from 1% per month*, through OJK-licensed partners.
              </DialogDescription>
            </div>

            <ul
              class="fin-onboard__list"
              :style="{ '--onboard-scene-duration': `${SCENE_DURATION_MS}ms` }"
            >
              <li v-for="(item, idx) in highlights" :key="item.title">
                <button
                  type="button"
                  class="fin-onboard__item"
                  :class="{ 'fin-onboard__item--active': activeScene === idx }"
                  :aria-pressed="activeScene === idx"
                  @click="selectStep(idx)"
                >
                  <span class="fin-onboard__rail" aria-hidden="true">
                    <span
                      v-if="open && activeScene === idx"
                      :key="`rail-${activeScene}-${autoAdvance}`"
                      class="fin-onboard__rail-fill"
                      :class="{ 'fin-onboard__rail-fill--static': !autoAdvance }"
                    ></span>
                  </span>
                  <span
                    class="fin-onboard__icon"
                    :style="{ '--onboard-icon': `url('${item.icon}')` }"
                    aria-hidden="true"
                  ></span>
                  <span class="fin-onboard__item-copy">
                    <span class="fin-onboard__item-title">{{ item.title }}</span>
                    <span class="fin-onboard__item-body">{{ item.body }}</span>
                  </span>
                </button>
              </li>
            </ul>

            <p class="fin-onboard__footnote">
              *Amount and interest depend on your business profile, your invoice and partner approval. You repay the financing and interest by the due date.
            </p>

            <div class="fin-onboard__actions">
              <Button
                type="button"
                class="fin-onboard__cta"
                @click="handleContinue"
              >
                Start financing
                <template #trailingIcon>
                  <span class="fin-onboard__cta-arrow" aria-hidden="true"></span>
                </template>
              </Button>
            </div>
          </div>
        </div>

        <div class="fin-onboard__visual">
          <CredorFinancingDemoStage
            v-model:scene="activeScene"
            :active="open"
            :auto-advance="autoAdvance"
            :duration-ms="SCENE_DURATION_MS"
            @interact="autoAdvance = false"
          />
        </div>
      </div>

      <button type="button" class="fin-onboard__close" aria-label="Close" @click="close">
        <img src="/icons/ui-actions/close.svg" alt="" aria-hidden="true" />
      </button>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.fin-onboard__grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) 360px;
  align-items: stretch;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-body), sans-serif;
}

.fin-onboard__content {
  display: flex;
  box-sizing: border-box;
  align-items: center;
  padding: var(--primitives-padding-7) var(--primitives-padding-6) var(--primitives-padding-7)
    var(--primitives-padding-7);
}

.fin-onboard__copy {
  display: flex;
  width: 100%;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--primitives-padding-4);
}

.fin-onboard__header {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.fin-onboard__logo {
  display: block;
  width: auto;
  height: 20px;
}

.fin-onboard__title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 700;
  letter-spacing: var(--primitives-letter-spacing-tight);
  line-height: var(--primitives-line-heights-lg);
}

.fin-onboard__desc {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 400;
  line-height: var(--primitives-line-heights-sm);
}

.fin-onboard__list {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  margin: var(--primitives-padding-1) 0;
  padding: 0;
  list-style: none;
}

.fin-onboard__item {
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

.fin-onboard__item:hover {
  opacity: 0.88;
}

.fin-onboard__item--active {
  opacity: 1;
}

.fin-onboard__item:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 2px;
}

.fin-onboard__rail {
  position: absolute;
  top: var(--primitives-padding-2);
  bottom: var(--primitives-padding-2);
  left: 0;
  width: 2px;
  overflow: hidden;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-progress-bar-track);
}

.fin-onboard__rail-fill {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-progress-bar-fill);
  transform-origin: top center;
  animation: fin-onboard-rail-fill var(--onboard-scene-duration, 4500ms) linear forwards;
}

.fin-onboard__rail-fill--static {
  animation: none;
  transform: scaleY(1);
}

@keyframes fin-onboard-rail-fill {
  from {
    transform: scaleY(0);
  }
  to {
    transform: scaleY(1);
  }
}

.fin-onboard__icon {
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

.fin-onboard__item--active .fin-onboard__icon {
  background: var(--semantic-text-ach-color-text-link);
}

@media (prefers-reduced-motion: reduce) {
  .fin-onboard__item,
  .fin-onboard__icon {
    transition: none;
  }

  .fin-onboard__rail-fill {
    animation: none;
    transform: scaleY(1);
  }
}

.fin-onboard__item-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.fin-onboard__item-title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
}

.fin-onboard__item-body {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-sm);
}

.fin-onboard__footnote {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  line-height: var(--primitives-line-heights-xs);
}

.fin-onboard__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.fin-onboard__cta-arrow {
  width: var(--component-button-size-default-icon-size);
  height: var(--component-button-size-default-icon-size);
  background: currentColor;
  mask: url('/icons/ui-actions/arrow-forward.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/arrow-forward.svg') center / contain no-repeat;
}

.fin-onboard__visual {
  position: relative;
  display: flex;
  min-height: 430px;
  overflow: hidden;
  border-left: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-illustration);
}

.fin-onboard__close {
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

.fin-onboard__close img {
  display: block;
  width: 18px;
  height: 18px;
}

.fin-onboard__close:hover {
  background: var(--component-card-background);
}

.fin-onboard__close:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: var(--primitives-border-width-2);
}

@media (max-width: 960px) {
  .fin-onboard__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .fin-onboard__visual {
    display: none;
  }

  .fin-onboard__content {
    padding: var(--primitives-padding-6);
  }
}

@media (max-width: 600px) {
  .fin-onboard__content {
    padding: var(--primitives-padding-5);
    padding-top: var(--primitives-padding-10);
  }

  .fin-onboard__cta {
    width: 100%;
  }
}
</style>
