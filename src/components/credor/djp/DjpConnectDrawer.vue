<script setup lang="ts">
import { computed, ref, watch, type StyleValue } from 'vue'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import {
  emptyCoretaxCredentials,
  verifiedCompany,
  type CoretaxCredentials,
} from '@/components/credor/personalisation'
import PersonalisationCoretaxStep from '@/components/personalisation/PersonalisationCoretaxStep.vue'
import PersonalisationVerifyStep from '@/components/personalisation/PersonalisationVerifyStep.vue'
import { useDjpConnection } from '@/composables/useDjpConnection'
import DjpConnectCard from './DjpConnectCard.vue'
import DjpLoginDialog from './DjpLoginDialog.vue'

const djp = useDjpConnection()

const dialogOpen = ref(false)
const dialogPhase = ref<'signin' | 'code' | 'progress'>('signin')
const manualOpen = ref(false)
const manualStep = ref<'verify' | 'coretax'>('verify')

const npwp = ref('')
const verifying = ref(false)
const verified = ref(false)
const consent = ref(false)
const credentials = ref<CoretaxCredentials>(emptyCoretaxCredentials())

const canContinueManual = computed(
  () => manualStep.value === 'coretax' || (verified.value && consent.value),
)

const drawerStyle: StyleValue = {
  width: 'var(--component-drawer-width)',
  maxWidth: '100vw',
  gap: '0',
  padding: '0',
  borderLeftColor: 'var(--component-drawer-border)',
  background: 'var(--component-drawer-background)',
}

function resetManual() {
  manualOpen.value = false
  manualStep.value = 'verify'
  npwp.value = ''
  verifying.value = false
  verified.value = false
  consent.value = false
  credentials.value = emptyCoretaxCredentials()
}

function openLoginDialog() {
  dialogPhase.value = djp.status.value === 'syncing' ? 'progress' : 'signin'
  dialogOpen.value = true
}

function openManual() {
  dialogOpen.value = false
  manualOpen.value = true
  manualStep.value = 'verify'
}

function verifyManualNpwp() {
  if (verifying.value || !npwp.value.trim()) return
  verifying.value = true
  window.setTimeout(() => {
    verifying.value = false
    verified.value = true
  }, 700)
}

function continueManual() {
  if (!canContinueManual.value) return
  if (manualStep.value === 'verify') {
    manualStep.value = 'coretax'
    return
  }
  djp.completeManual()
  djp.closeDrawer()
}

watch(
  () => djp.status.value,
  (status) => {
    if (status === 'connected' && djp.drawerOpen.value) {
      dialogOpen.value = false
    }
  },
)

watch(
  () => djp.drawerOpen.value,
  (open) => {
    if (!open) {
      resetManual()
    }
  },
)
</script>

<template>
  <Sheet v-model:open="djp.drawerOpen.value">
    <SheetContent side="right" :show-close="false" :style="drawerStyle">
      <header class="djp-drawer__header">
        <SheetTitle class="djp-drawer__title">
          {{ djp.drawerContext.value === 'risk-pulse' ? 'Check Company Health' : 'Connect DJP Online' }}
        </SheetTitle>
        <SheetDescription class="djp-drawer__description">
          {{
            djp.drawerContext.value === 'risk-pulse'
              ? 'Connect DJP Online to view your Company Health score and tax insights. No documents needed.'
              : 'Connect DJP Online to verify your company profile and NPWP.'
          }}
        </SheetDescription>
        <button
          type="button"
          class="djp-drawer__close"
          aria-label="Close"
          @click="djp.closeDrawer()"
        >
          <img src="/icons/ui-actions/close.svg" alt="" aria-hidden="true" />
        </button>
      </header>

      <div class="djp-drawer__body">
        <template v-if="manualOpen">
          <button type="button" class="djp-drawer__back" @click="manualOpen = false">
            <img src="/icons/ui-actions/arrow-back.svg" alt="" aria-hidden="true" />
            <span>Back to Connect DJP Online</span>
          </button>

          <PersonalisationVerifyStep
            v-if="manualStep === 'verify'"
            :company="verifiedCompany"
            :npwp="npwp"
            :verifying="verifying"
            :verified="verified"
            :consent="consent"
            @update:npwp="npwp = $event"
            @update:consent="consent = $event"
            @verify="verifyManualNpwp"
          />

          <PersonalisationCoretaxStep
            v-else
            :company="verifiedCompany"
            :credentials="credentials"
            @update:credentials="credentials = $event"
          />
        </template>

        <DjpConnectCard
          v-else
          :status="djp.status.value"
          :done-count="djp.doneCount.value"
          :seconds-left="djp.secondsLeft.value"
          :connected-at="djp.connectedAt.value"
          :context="djp.drawerContext.value"
          :manual-key="djp.manualKey.value"
          @connect="openLoginDialog"
          @manual="openManual"
        />
      </div>

      <footer class="djp-drawer__footer">
        <Button
          variant="outline"
          color="neutral"
          size="default"
          type="button"
          class="djp-drawer__action"
          @click="djp.closeDrawer()"
        >
          {{ djp.status.value === 'connected' ? 'Close' : 'Cancel' }}
        </Button>

        <Button
          v-if="manualOpen"
          variant="default"
          color="primary"
          size="default"
          type="button"
          class="djp-drawer__action"
          :disabled="!canContinueManual"
          @click="continueManual"
        >
          Save &amp; Continue
        </Button>

        <Button
          v-else-if="djp.status.value === 'connected'"
          variant="default"
          color="primary"
          size="default"
          type="button"
          class="djp-drawer__action"
          @click="djp.closeDrawer()"
        >
          Done
        </Button>
      </footer>

      <DjpLoginDialog
        v-model:open="dialogOpen"
        v-model:phase="dialogPhase"
        :done-count="djp.doneCount.value"
        :seconds-left="djp.secondsLeft.value"
        @signed-in="djp.start"
        @cancel="djp.cancel"
        @manual="openManual"
      />
    </SheetContent>
  </Sheet>
</template>

<style scoped>
.djp-drawer__body :deep(.ach-button--outlined.ach-button--color-neutral),
.djp-drawer__footer :deep(.ach-button--outlined.ach-button--color-neutral) {
  border-color: var(--component-card-border);
}

.djp-drawer__header {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
  padding: var(--primitives-padding-5) var(--primitives-padding-6) var(--primitives-padding-4);
  border-bottom: var(--primitives-border-width-default) solid var(--component-drawer-border);
}

.djp-drawer__title {
  margin: 0;
  padding-right: var(--primitives-padding-8);
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-xl);
  font-weight: 700;
  line-height: var(--primitives-line-heights-xl);
}

.djp-drawer__description {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.djp-drawer__close {
  position: absolute;
  top: var(--primitives-padding-4);
  right: var(--primitives-padding-4);
  display: inline-flex;
  width: 32px;
  height: 32px;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-sm);
  background: transparent;
  cursor: pointer;
}

.djp-drawer__close:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.djp-drawer__close img {
  width: 18px;
  height: 18px;
}

.djp-drawer__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  padding: var(--primitives-padding-5) var(--primitives-padding-6);
  overflow-y: auto;
}

.djp-drawer__back {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: var(--primitives-padding-1);
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--semantic-text-ach-color-text-link);
  cursor: pointer;
  font-family: inherit;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
}

.djp-drawer__back img {
  width: 16px;
  height: 16px;
}

.djp-drawer__footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4) var(--primitives-padding-6);
  border-top: var(--primitives-border-width-default) solid var(--component-drawer-border);
  background: var(--component-drawer-background);
}

.djp-drawer__action {
  min-width: 112px;
}
</style>
