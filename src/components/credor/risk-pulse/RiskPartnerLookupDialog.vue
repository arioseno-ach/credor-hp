<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch, type StyleValue } from 'vue'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import CompanyIdentityCard from '@/components/personalisation/CompanyIdentityCard.vue'
import { usePartnerAccess, type PartnerLookup } from '@/composables/usePartnerAccess'
import RiskRequestTerms from './RiskRequestTerms.vue'
import RiskSharePanel from './RiskSharePanel.vue'

const props = defineProps<{
  /** The Request by NPWP button. Reka only restores focus to a DialogTrigger. */
  returnFocus?: HTMLElement | null
}>()

const emits = defineEmits<{
  /** Navigating to a partner row that already shared their score. */
  found: [id: string]
  /** A consent request was created for this partner row. */
  requested: [id: string]
}>()

const open = defineModel<boolean>('open', { required: true })

const { partners, lookup, ensureFromLookup, activateLinkRequest } = usePartnerAccess()

type Phase = 'lookup' | 'share'
const phase = ref<Phase>('lookup')
const npwp = ref('')
const verifying = ref(false)
const creating = ref(false)
const result = ref<PartnerLookup | null>(null)
const termsAccepted = ref(false)
const createdPartnerId = ref<string | null>(null)
const justCreated = ref(false)
const handedOff = ref(false)

const termsRef = ref<InstanceType<typeof RiskRequestTerms> | null>(null)
let verifyTimer: number | undefined
let createTimer: number | undefined

const verifiedEntry = computed(() =>
  result.value && result.value.kind !== 'invalid' ? result.value : null,
)
const alreadySharedPartner = computed(() =>
  result.value?.kind === 'portfolio' && result.value.partner.status === 'unlocked'
    ? result.value.partner
    : null,
)
const alreadyPendingPartner = computed(() =>
  result.value?.kind === 'portfolio' && result.value.partner.status === 'pending'
    ? result.value.partner
    : null,
)
const activePartner = computed(
  () => partners.value.find((item) => item.id === createdPartnerId.value) ?? null,
)

const dialogStyle: StyleValue = {
  width: 'min(calc(100% - 2rem), 560px)',
  maxWidth: '560px',
  maxHeight: 'calc(100vh - 3rem)',
  padding: '0',
  overflow: 'hidden',
}

function verifyNpwp() {
  if (verifying.value || !npwp.value.trim()) return
  const checkResult = lookup(npwp.value)
  if (checkResult.kind === 'invalid') {
    result.value = checkResult
    document.getElementById('lookup-npwp')?.focus()
    return
  }

  verifying.value = true
  window.clearTimeout(verifyTimer)
  verifyTimer = window.setTimeout(() => {
    verifying.value = false
    result.value = checkResult
    termsAccepted.value = false
    termsRef.value?.reset()
  }, 700)
}

function viewSharedInPortfolio(id: string) {
  handedOff.value = true
  open.value = false
  emits('found', id)
}

function openExistingShare(id: string) {
  createdPartnerId.value = id
  justCreated.value = false
  phase.value = 'share'
}

function submitRequest() {
  if (!verifiedEntry.value || !termsAccepted.value || creating.value) return
  creating.value = true
  createTimer = window.setTimeout(() => {
    if (!verifiedEntry.value) return
    creating.value = false
    const id = ensureFromLookup(verifiedEntry.value)
    activateLinkRequest(id)
    createdPartnerId.value = id
    justCreated.value = true
    phase.value = 'share'
  }, 450)
}

function finishShare() {
  if (createdPartnerId.value) {
    handedOff.value = true
    const id = createdPartnerId.value
    open.value = false
    emits('requested', id)
    return
  }
  open.value = false
}

function guardClose(event: Event) {
  if (verifying.value || creating.value) event.preventDefault()
}

function restoreFocus(event: Event) {
  if (handedOff.value) {
    event.preventDefault()
    return
  }
  if (!props.returnFocus?.isConnected) return
  event.preventDefault()
  props.returnFocus.focus()
}

onBeforeUnmount(() => {
  window.clearTimeout(verifyTimer)
  window.clearTimeout(createTimer)
})

watch(open, (value) => {
  if (value) {
    phase.value = 'lookup'
    npwp.value = ''
    verifying.value = false
    creating.value = false
    result.value = null
    termsAccepted.value = false
    createdPartnerId.value = null
    justCreated.value = false
    handedOff.value = false
    termsRef.value?.reset()
  } else {
    window.clearTimeout(verifyTimer)
    window.clearTimeout(createTimer)
    verifying.value = false
    creating.value = false
  }
})

// Editing the NPWP clears any previous lookup result so the card always matches the typed number.
watch(npwp, () => {
  window.clearTimeout(verifyTimer)
  verifying.value = false
  result.value = null
  termsAccepted.value = false
})
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      :show-close="false"
      :style="dialogStyle"
      @escape-key-down="guardClose"
      @interact-outside="guardClose"
      @close-auto-focus="restoreFocus"
    >
      <Transition name="lookup-step" mode="out-in">
        <!-- Step 1: Check NPWP -> Verified Company Data -> 3 T&C -> Send request -->
        <div v-if="phase === 'lookup'" key="lookup" class="lookup">
          <div class="lookup__body">
            <DialogTitle class="lookup__title">Request by NPWP</DialogTitle>
            <DialogDescription class="lookup__text">
              Enter any company's NPWP to verify its details and request its Company Health report, including companies
              not yet on Achilles or companies you have not transacted with.
            </DialogDescription>

            <form class="lookup__verify-form" novalidate @submit.prevent="verifyNpwp">
              <div class="lookup__field-row">
                <div class="lookup__field">
                  <label for="lookup-npwp" class="lookup__label">
                    Company NPWP
                    <span class="lookup__required" aria-hidden="true">*</span>
                  </label>
                  <Input
                    id="lookup-npwp"
                    v-model="npwp"
                    inputmode="numeric"
                    autocomplete="off"
                    placeholder="15 or 16 digits"
                    :disabled="verifying || creating"
                    :aria-invalid="result?.kind === 'invalid'"
                    :aria-describedby="result?.kind === 'invalid' ? 'lookup-error' : undefined"
                  />
                </div>

                <Button
                  variant="outline"
                  color="neutral"
                  size="default"
                  type="submit"
                  class="lookup__verify-btn"
                  :disabled="!!verifiedEntry || verifying || !npwp.trim() || creating"
                  :aria-busy="verifying"
                >
                  <template v-if="verifying" #leadingIcon>
                    <span class="lookup__spinner" aria-hidden="true"></span>
                  </template>
                  {{ verifying ? 'Checking…' : verifiedEntry ? 'Verified' : 'Verify' }}
                </Button>
              </div>

              <p v-if="result?.kind === 'invalid'" id="lookup-error" class="lookup__error" role="alert">
                An NPWP has 15 or 16 digits. Check the number and try again.
              </p>
            </form>

            <div aria-live="polite" class="lookup__result-area">
              <template v-if="verifiedEntry">
                <CompanyIdentityCard :company="verifiedEntry.company" verified show-npwp15>
                  <template #alert>
                    <Alert
                      status="success"
                      :has-title="false"
                      :has-action="false"
                      :dismissible="false"
                      description-text="NPWP verified. Review the company details below."
                    >
                      <template #icon>
                        <span class="lookup__check-icon" aria-hidden="true"></span>
                      </template>
                    </Alert>
                  </template>
                </CompanyIdentityCard>

                <Alert
                  v-if="alreadySharedPartner"
                  status="info"
                  :has-title="false"
                  :has-action="false"
                  :dismissible="false"
                  :description-text="`${alreadySharedPartner.name} already shares their Company Health report with you until ${alreadySharedPartner.accessUntil}.`"
                />

                <Alert
                  v-else-if="alreadyPendingPartner"
                  status="info"
                  :has-title="false"
                  :has-action="false"
                  :dismissible="false"
                  :description-text="`You already have a pending request for ${alreadyPendingPartner.name}. You can share its link or send it by email.`"
                />

                <RiskRequestTerms v-else ref="termsRef" v-model="termsAccepted" />
              </template>
            </div>
          </div>

          <footer class="lookup__footer">
            <Button
              variant="outline"
              color="neutral"
              type="button"
              :disabled="verifying || creating"
              @click="open = false"
            >
              Cancel
            </Button>

            <Button
              v-if="alreadySharedPartner"
              type="button"
              @click="viewSharedInPortfolio(alreadySharedPartner.id)"
            >
              View in portfolio
            </Button>

            <Button
              v-else-if="alreadyPendingPartner"
              type="button"
              @click="openExistingShare(alreadyPendingPartner.id)"
            >
              Share request
            </Button>

            <Button
              v-else-if="verifiedEntry"
              type="button"
              :disabled="!termsAccepted || creating"
              :aria-busy="creating"
              @click="submitRequest"
            >
              {{ creating ? 'Creating…' : 'Send request' }}
            </Button>

            <Button
              v-else
              type="button"
              :disabled="!npwp.trim() || verifying"
              :aria-busy="verifying"
              @click="verifyNpwp"
            >
              {{ verifying ? 'Checking…' : 'Check NPWP' }}
            </Button>
          </footer>
        </div>

        <!-- Step 2: Google Docs-style Share sheet once request is created -->
        <RiskSharePanel
          v-else-if="activePartner"
          key="share"
          :partner="activePartner"
          :just-created="justCreated"
          @close="finishShare"
        />
      </Transition>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.lookup {
  display: flex;
  max-height: calc(100vh - 3rem);
  flex-direction: column;
}

.lookup__body {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  padding: var(--primitives-padding-6);
  overflow-y: auto;
}

.lookup__title {
  margin: 0;
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 600;
  line-height: var(--primitives-line-heights-lg);
}

.lookup__text {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.lookup__verify-form {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.lookup__field-row {
  display: flex;
  min-width: 0;
  align-items: flex-end;
  gap: var(--primitives-padding-3);
}

.lookup__field {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.lookup__label {
  display: flex;
  align-items: flex-start;
  gap: var(--primitives-padding-1);
  color: var(--component-input-label-text);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 500;
  line-height: var(--primitives-line-heights-sm);
}

.lookup__required {
  color: var(--component-input-error-text);
}

.lookup__verify-btn {
  min-width: 96px;
}

.lookup__spinner {
  display: block;
  width: 14px;
  height: 14px;
  background: currentcolor;
  mask: url('/icons/ui-actions/sync.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/sync.svg') center / contain no-repeat;
  animation: lookup-spin 900ms linear infinite;
}

@keyframes lookup-spin {
  to {
    transform: rotate(360deg);
  }
}

.lookup__error {
  margin: 0;
  color: var(--semantic-text-error-ach-color-text-error);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.lookup__result-area {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
}

.lookup__result-area:empty {
  display: none;
}

.lookup__check-icon {
  display: block;
  width: 20px;
  height: 20px;
  flex: 0 0 20px;
  background: var(--semantic-icon-success-ach-color-icon-success);
  mask: url('/icons/ui-actions/check-circle.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/check-circle.svg') center / contain no-repeat;
}

.lookup__footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4) var(--primitives-padding-6);
  border-top: var(--primitives-border-width-default) solid var(--component-card-border);
  background: var(--component-card-background);
}

.lookup-step-enter-active,
.lookup-step-leave-active {
  transition:
    opacity var(--semantic-motion-duration-fast) var(--semantic-motion-easing-emphasized),
    transform var(--semantic-motion-duration-fast) var(--semantic-motion-easing-emphasized);
}

.lookup-step-enter-from {
  opacity: 0;
  transform: translateX(10px);
}

.lookup-step-leave-to {
  opacity: 0;
  transform: translateX(-10px);
}

@media (prefers-reduced-motion: reduce) {
  .lookup__spinner,
  .lookup-step-enter-active,
  .lookup-step-leave-active {
    animation: none;
    transition: none;
  }
}
</style>
