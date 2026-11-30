<script setup lang="ts">
import { onBeforeUnmount, ref, watch, type StyleValue } from 'vue'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { verifiedCompany } from '@/components/credor/personalisation'
import { usePartnerAccess } from '@/composables/usePartnerAccess'
import RiskRequestTerms from './RiskRequestTerms.vue'
import RiskSharePanel from './RiskSharePanel.vue'
import { ACCESS_DAYS, type PartnerScore } from './partner-access'

const props = defineProps<{ partner: PartnerScore | null }>()

const emits = defineEmits<{
  sent: [id: string]
  /** Fired after the dialog has closed, so the page can return focus to the row. */
  closed: []
}>()

const open = defineModel<boolean>('open', { required: true })

const { activateLinkRequest } = usePartnerAccess()

type Phase = 'confirm' | 'share'
const phase = ref<Phase>('confirm')
const justCreated = ref(false)
const termsAccepted = ref(false)
const creating = ref(false)
const termsRef = ref<InstanceType<typeof RiskRequestTerms> | null>(null)
let createTimer: number | undefined

const dialogStyle: StyleValue = {
  width: 'min(calc(100% - 2rem), 560px)',
  maxWidth: '560px',
  maxHeight: 'calc(100vh - 3rem)',
  padding: '0',
  overflow: 'hidden',
}

function submitRequest() {
  if (!props.partner || !termsAccepted.value || creating.value) return
  const id = props.partner.id
  creating.value = true
  createTimer = window.setTimeout(() => {
    creating.value = false
    activateLinkRequest(id)
    justCreated.value = true
    phase.value = 'share'
    emits('sent', id)
  }, 450)
}

function guardClose(event: Event) {
  if (creating.value) event.preventDefault()
}

function returnFocus(event: Event) {
  event.preventDefault()
  emits('closed')
}

onBeforeUnmount(() => window.clearTimeout(createTimer))

watch(open, (value) => {
  if (value) {
    justCreated.value = false
    termsAccepted.value = false
    creating.value = false
    // Already-pending rows jump straight to the Google Docs Share sheet; locked/declined rows confirm T&C first.
    phase.value = props.partner?.status === 'pending' ? 'share' : 'confirm'
    termsRef.value?.reset()
  } else {
    window.clearTimeout(createTimer)
    creating.value = false
  }
})
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      v-if="partner"
      :show-close="false"
      :style="dialogStyle"
      @escape-key-down="guardClose"
      @interact-outside="guardClose"
      @close-auto-focus="returnFocus"
    >
      <Transition name="req-step" mode="out-in">
        <!-- Step 1: Review what will be requested + accept 3 T&C -> Send request -->
        <div v-if="phase === 'confirm'" key="confirm" class="request">
          <div class="request__body">
            <DialogTitle class="request__title">Request {{ partner.name }}'s Company Health report</DialogTitle>
            <DialogDescription class="request__text">
              You are about to request {{ partner.name }}'s Company Health report. Nothing is shared with you until they
              review and approve.
            </DialogDescription>

            <figure class="request__preview">
              <figcaption class="request__preview-head">
                <img src="/icons/custom/automatic-email-distribution.svg" alt="" aria-hidden="true" class="request__icon">
                <span>Request preview</span>
              </figcaption>
              <p class="request__subject">{{ verifiedCompany.name }} asks to see your Company Health report</p>
              <p class="request__text">
                If you agree, they can read your Company Health report in Achilles and download it as a PDF for
                {{ ACCESS_DAYS }} days. Your transactions stay private. You can revoke access at any time; a PDF already
                downloaded stays with them.
              </p>
            </figure>

            <RiskRequestTerms ref="termsRef" v-model="termsAccepted" />
          </div>

          <footer class="request__footer">
            <Button variant="outline" color="neutral" type="button" :disabled="creating" @click="open = false">
              Cancel
            </Button>
            <Button
              type="button"
              :disabled="!termsAccepted || creating"
              :aria-busy="creating"
              @click="submitRequest"
            >
              {{ creating ? 'Creating…' : 'Send request' }}
            </Button>
          </footer>
        </div>

        <!-- Step 2: Google Docs-style Share sheet (link exists now + optional multiple emails) -->
        <RiskSharePanel
          v-else
          key="share"
          :partner="partner"
          :just-created="justCreated"
          @close="open = false"
        />
      </Transition>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.request {
  display: flex;
  max-height: calc(100vh - 3rem);
  flex-direction: column;
}

.request__body {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  padding: var(--primitives-padding-6);
  overflow-y: auto;
}

.request__title {
  margin: 0;
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 600;
  line-height: var(--primitives-line-heights-lg);
}

.request__text {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.request__preview {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  margin: 0;
  padding: var(--primitives-padding-4);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.request__preview-head {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.request__icon {
  width: 16px;
  height: 16px;
}

.request__subject {
  margin: 0;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
}

.request__footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4) var(--primitives-padding-6);
  border-top: var(--primitives-border-width-default) solid var(--component-card-border);
  background: var(--component-card-background);
}

.req-step-enter-active,
.req-step-leave-active {
  transition:
    opacity var(--semantic-motion-duration-fast) var(--semantic-motion-easing-emphasized),
    transform var(--semantic-motion-duration-fast) var(--semantic-motion-easing-emphasized);
}

.req-step-enter-from {
  opacity: 0;
  transform: translateX(10px);
}

.req-step-leave-to {
  opacity: 0;
  transform: translateX(-10px);
}

@media (prefers-reduced-motion: reduce) {
  .req-step-enter-active,
  .req-step-leave-active {
    transition: none;
  }
}
</style>
