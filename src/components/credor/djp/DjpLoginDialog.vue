<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { DialogClose, DialogDescription, DialogTitle } from 'reka-ui'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { PinInput, PinInputSlot } from '@/components/ui/pin-input'
import DjpLinkHeader from '@/components/credor/risk-pulse/DjpLinkHeader.vue'
import { DJP_SYNC_STEPS } from '@/composables/useDjpConnection'
import { useDemoFill } from '@/composables/useDemoFill'
import { useSnackbar } from '@/composables/useSnackbar'
import SecretInput from './SecretInput.vue'

type Phase = 'signin' | 'code' | 'progress'

const PHASES: Phase[] = ['signin', 'code', 'progress']
const NPWP_LENGTH = 16
const OTP_LENGTH = 5
const RESEND_SECONDS = 54
const REQUEST_DELAY_MS = 600
const DJP_EMAIL_MASKED = 'fi***@majusejahtera.co.id'
const DJP_URL = 'djponline.pajak.go.id'

const props = defineProps<{
  doneCount: number
  secondsLeft: number
}>()

const open = defineModel<boolean>('open', { required: true })
const phase = defineModel<Phase>('phase', { required: true })
const emit = defineEmits<{
  signedIn: []
  cancel: []
  manual: []
}>()

const { show } = useSnackbar()

const form = reactive({ npwp: '', password: '' })
const submitted = ref(false)
const code = ref<number[]>([])
const error = ref('')
const loading = ref(false)
const cooldown = ref(0)
let cooldownTimer: ReturnType<typeof setInterval> | undefined
let requestTimer: ReturnType<typeof setTimeout> | undefined

const phaseIndex = computed(() => PHASES.indexOf(phase.value))
const slots = Array.from({ length: OTP_LENGTH }, (_, index) => index)
const cooldownLabel = computed(
  () => `${Math.floor(cooldown.value / 60)}:${String(cooldown.value % 60).padStart(2, '0')}`,
)
const headerStatus = computed(() => (phase.value === 'progress' ? 'syncing' : 'idle'))

const fieldErrors = computed(() => ({
  npwp:
    form.npwp.replace(/\D/g, '').length === NPWP_LENGTH
      ? ''
      : 'Enter the 16-digit NIK or NPWP registered on DJP Online.',
  password: form.password ? '' : 'Enter your DJP Online password.',
}))

function onNpwpBeforeInput(event: InputEvent) {
  if (event.inputType === 'insertText' && event.data && /\D/.test(event.data)) {
    event.preventDefault()
  }
}

function onNpwpPaste(event: ClipboardEvent) {
  event.preventDefault()
  const input = event.target as HTMLInputElement
  const digits = (event.clipboardData?.getData('text') ?? '').replace(/\D/g, '')
  form.npwp = (
    input.value.slice(0, input.selectionStart ?? 0) +
    digits +
    input.value.slice(input.selectionEnd ?? 0)
  ).slice(0, NPWP_LENGTH)
}

function startCooldown() {
  window.clearInterval(cooldownTimer)
  cooldown.value = RESEND_SECONDS
  cooldownTimer = window.setInterval(() => {
    cooldown.value -= 1
    if (cooldown.value <= 0) window.clearInterval(cooldownTimer)
  }, 1000)
}

function clearTimers() {
  window.clearTimeout(requestTimer)
  window.clearInterval(cooldownTimer)
  loading.value = false
}

watch(open, (isOpen) => {
  if (!isOpen) {
    clearTimers()
    submitted.value = false
    error.value = ''
  }
})

watch(code, () => {
  error.value = ''
})

onBeforeUnmount(clearTimers)

useDemoFill(() => {
  if (!open.value) return
  if (phase.value === 'signin') {
    form.npwp = '8726374837261909'
    form.password = 'achilles-demo'
  } else if (phase.value === 'code') {
    code.value = [1, 2, 3, 4, 5]
  }
})

function connect() {
  if (loading.value) return
  submitted.value = true
  if (fieldErrors.value.npwp || fieldErrors.value.password) return

  loading.value = true
  requestTimer = window.setTimeout(() => {
    loading.value = false
    code.value = []
    error.value = ''
    phase.value = 'code'
    startCooldown()
  }, REQUEST_DELAY_MS)
}

function resend() {
  clearTimers()
  code.value = []
  startCooldown()
  show({
    variant: 'neutral',
    title: 'Code sent',
    description: 'DJP sent a new code to your email.',
  })
}

function verifyCode() {
  if (loading.value) return
  error.value = ''
  if (code.value.join('').length < OTP_LENGTH) {
    error.value = `Enter all ${OTP_LENGTH} digits of the code from DJP.`
    return
  }

  loading.value = true
  requestTimer = window.setTimeout(() => {
    loading.value = false
    phase.value = 'progress'
    emit('signedIn')
  }, REQUEST_DELAY_MS)
}

function cancel() {
  open.value = false
  emit('cancel')
}

function openManual() {
  open.value = false
  emit('manual')
}

function rowState(index: number): 'done' | 'active' | 'pending' {
  if (index < props.doneCount) return 'done'
  if (index === props.doneCount) return 'active'
  return 'pending'
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      :show-close="false"
      class="gap-0 overflow-hidden p-0"
      style="--ach-dialog-width: min(100% - 2rem, 30rem); --ach-dialog-max-width: 30rem"
    >
      <div class="djp-dlg">
        <div class="djp-dlg__top">
          <DialogClose class="djp-dlg__close" aria-label="Close">
            <img src="/icons/ui-actions/close.svg" alt="" aria-hidden="true" />
          </DialogClose>
        </div>

        <div class="djp-dlg__content">
          <div
            class="djp-dlg__steps-bar"
            role="progressbar"
            aria-label="Connection steps"
            aria-valuemin="1"
            :aria-valuemax="PHASES.length"
            :aria-valuenow="phaseIndex + 1"
          >
            <span
              v-for="(item, index) in PHASES"
              :key="item"
              class="djp-dlg__step-seg"
              :class="{ 'djp-dlg__step-seg--active': index <= phaseIndex }"
            ></span>
          </div>

          <DjpLinkHeader :status="headerStatus" class="djp-dlg__link-header" />

          <form v-if="phase === 'signin'" class="djp-dlg__phase" novalidate @submit.prevent="connect">
            <div class="djp-dlg__heading">
              <DialogTitle class="djp-dlg__title">Sign in to DJP Online</DialogTitle>
              <DialogDescription class="djp-dlg__desc">
                Securely connect DJP Online to Achilles, and we’ll fill in your company information for you.
              </DialogDescription>
            </div>

            <ul class="djp-dlg__reassurance">
              <li>
                <span
                  class="djp-dlg__mask-icon djp-dlg__icon--success"
                  style="--mask-icon: url('/icons/ui-actions/check.svg')"
                  aria-hidden="true"
                ></span>
                <span>Only reads your company information</span>
              </li>
              <li>
                <span
                  class="djp-dlg__mask-icon djp-dlg__icon--muted"
                  style="--mask-icon: url('/icons/ui-actions/close.svg')"
                  aria-hidden="true"
                ></span>
                <span>Never files or changes anything</span>
              </li>
            </ul>

            <div class="djp-dlg__field">
              <label for="djp-npwp" class="djp-dlg__label">
                NIK/NPWP <span class="djp-dlg__req" aria-hidden="true">*</span>
              </label>
              <Input
                id="djp-npwp"
                v-model="form.npwp"
                inputmode="numeric"
                :maxlength="NPWP_LENGTH"
                autocomplete="off"
                placeholder="Enter 16-digit NIK or NPWP"
                :aria-invalid="submitted && fieldErrors.npwp ? true : undefined"
                @beforeinput="onNpwpBeforeInput"
                @paste="onNpwpPaste"
              />
              <p v-if="submitted && fieldErrors.npwp" role="alert" class="djp-dlg__error">
                {{ fieldErrors.npwp }}
              </p>
            </div>

            <div class="djp-dlg__field">
              <label for="djp-secret" class="djp-dlg__label">
                DJP Online password <span class="djp-dlg__req" aria-hidden="true">*</span>
              </label>
              <SecretInput
                id="djp-secret"
                v-model="form.password"
                label="password"
                placeholder="Enter your DJP Online password"
                :aria-invalid="submitted && fieldErrors.password ? true : undefined"
              />
              <p v-if="submitted && fieldErrors.password" role="alert" class="djp-dlg__error">
                {{ fieldErrors.password }}
              </p>
            </div>

            <div class="djp-dlg__stack-actions">
              <Button type="submit" color="primary" size="default" class="w-full" :disabled="loading">
                {{ loading ? 'Connecting…' : 'Connect securely' }}
              </Button>
              <Button type="button" variant="link" color="primary" size="default" @click="openManual">
                Enter it manually instead
              </Button>
            </div>
          </form>

          <form v-else-if="phase === 'code'" class="djp-dlg__phase" novalidate @submit.prevent="verifyCode">
            <div class="djp-dlg__heading">
              <DialogTitle class="djp-dlg__title">Enter the code from DJP</DialogTitle>
              <DialogDescription class="djp-dlg__desc">
                DJP Online sent a {{ OTP_LENGTH }}-digit code to {{ DJP_EMAIL_MASKED }}
              </DialogDescription>
            </div>

            <div class="djp-dlg__otp-wrap">
              <PinInput
                v-model="code"
                role="group"
                :aria-label="`${OTP_LENGTH}-digit code from DJP`"
                type="number"
                @complete="verifyCode"
              >
                <PinInputSlot
                  v-for="index in slots"
                  :key="index"
                  :index="index"
                  :aria-invalid="error ? true : undefined"
                />
              </PinInput>

              <p v-if="error" role="alert" class="djp-dlg__error djp-dlg__error--center">
                {{ error }}
              </p>

              <p class="djp-dlg__resend">
                <button v-if="cooldown <= 0" type="button" class="djp-dlg__resend-btn" @click="resend">
                  Resend code
                </button>
                <span v-else class="djp-dlg__tabular">Resend code in {{ cooldownLabel }}</span>
              </p>
            </div>

            <Alert
              status="neutral"
              :has-title="false"
              :has-action="false"
              :dismissible="false"
              :description-text="`This code is from ${DJP_URL}, not Achilles.`"
            />

            <div class="djp-dlg__stack-actions">
              <Button type="submit" color="primary" size="default" class="w-full" :disabled="loading">
                {{ loading ? 'Verifying…' : 'Verify code' }}
              </Button>
              <p class="djp-dlg__wrong-email">
                Wrong email? Update it on
                <button
                  type="button"
                  class="djp-dlg__inline-link"
                  @click="
                    show({
                      variant: 'neutral',
                      title: 'Update your email on DJP Online',
                      description: 'Change it in your DJP Online profile, then connect again.',
                    })
                  "
                >
                  DJP Online
                </button>
              </p>
            </div>
          </form>

          <div v-else class="djp-dlg__phase">
            <div class="djp-dlg__heading">
              <DialogTitle class="djp-dlg__title">Finishing your connection</DialogTitle>
              <DialogDescription class="djp-dlg__desc djp-dlg__tabular">
                About {{ props.secondsLeft }} {{ props.secondsLeft === 1 ? 'second' : 'seconds' }} left. You can close this window and we’ll finish in the background.
              </DialogDescription>
            </div>

            <ul class="djp-dlg__progress-list" aria-label="Connection progress" aria-live="polite">
              <li
                v-for="(stepLabel, index) in DJP_SYNC_STEPS"
                :key="stepLabel"
                class="djp-dlg__progress-row"
                :class="`djp-dlg__progress-row--${rowState(index)}`"
              >
                <span
                  v-if="rowState(index) === 'done'"
                  class="djp-dlg__mask-icon djp-dlg__icon--success"
                  style="--mask-icon: url('/icons/ui-actions/check.svg')"
                  aria-hidden="true"
                ></span>
                <span
                  v-else-if="rowState(index) === 'active'"
                  class="djp-dlg__spinner"
                  aria-hidden="true"
                ></span>
                <span v-else class="djp-dlg__pending-circle" aria-hidden="true"></span>

                <span>{{ stepLabel }}</span>
                <span v-if="rowState(index) === 'done'" class="sr-only">(done)</span>
              </li>
            </ul>

            <div class="djp-dlg__row-actions">
              <Button type="button" variant="outline" color="neutral" size="default" @click="cancel">
                Cancel
              </Button>
              <Button type="button" color="primary" size="default" class="flex-1" @click="open = false">
                Continue in background
              </Button>
            </div>
          </div>
        </div>
      </div>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.djp-dlg {
  display: flex;
  flex-direction: column;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-body), sans-serif;
}

.djp-dlg :deep(.ach-button--outlined.ach-button--color-neutral) {
  border-color: var(--component-card-border);
}

.djp-dlg__top {
  display: flex;
  justify-content: flex-end;
  padding: var(--primitives-padding-4) var(--primitives-padding-4) var(--primitives-padding-3);
  background: linear-gradient(
    to bottom,
    var(--semantic-bg-info-ach-color-bg-info-surface-subtle),
    transparent
  );
}

.djp-dlg__close {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-infinite);
  background: transparent;
  cursor: pointer;
}

.djp-dlg__close:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.djp-dlg__close img {
  width: 20px;
  height: 20px;
}

.djp-dlg__content {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  padding: 0 var(--primitives-padding-5) var(--primitives-padding-5);
}

.djp-dlg__steps-bar {
  display: flex;
  gap: 6px;
}

.djp-dlg__step-seg {
  flex: 1;
  height: 4px;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  transition: background-color var(--semantic-motion-duration-base) ease;
}

.djp-dlg__step-seg--active {
  background: var(--semantic-brand-ach-color-brand-default);
}

.djp-dlg__link-header {
  padding: var(--primitives-padding-1) 0;
}

.djp-dlg__phase {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
}

.djp-dlg__heading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--primitives-padding-1);
  text-align: center;
}

.djp-dlg__title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-xl);
  font-weight: 700;
  line-height: var(--primitives-line-heights-xl);
}

.djp-dlg__desc {
  margin: 0;
  max-width: 390px;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.djp-dlg__reassurance {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  margin: 0;
  padding: var(--primitives-padding-4);
  border-radius: var(--primitives-border-radius-lg);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  list-style: none;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.djp-dlg__reassurance li {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.djp-dlg__mask-icon {
  display: block;
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  background: currentColor;
  mask: var(--mask-icon) center / contain no-repeat;
  -webkit-mask: var(--mask-icon) center / contain no-repeat;
}

.djp-dlg__icon--success {
  color: var(--semantic-icon-success-ach-color-icon-success);
}

.djp-dlg__icon--muted {
  color: var(--semantic-icon-ach-color-icon-secondary);
}

.djp-dlg__field {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.djp-dlg__label {
  color: var(--component-input-label-text);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 500;
  line-height: var(--primitives-line-heights-sm);
}

.djp-dlg__req {
  color: var(--component-input-error-text);
}

.djp-dlg__error {
  margin: 0;
  color: var(--semantic-text-error-ach-color-text-error);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.djp-dlg__error--center {
  text-align: center;
}

.djp-dlg__stack-actions {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
}

.djp-dlg__otp-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--primitives-padding-4);
  padding: var(--primitives-padding-2) 0 var(--primitives-padding-3);
}

.djp-dlg__resend {
  margin: 0;
  color: var(--semantic-text-ach-color-text-subtle);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 500;
}

.djp-dlg__resend-btn {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--semantic-text-ach-color-text-link);
  cursor: pointer;
  font: inherit;
}

.djp-dlg__resend-btn:hover {
  text-decoration: underline;
}

.djp-dlg__wrong-email {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  text-align: center;
}

.djp-dlg__inline-link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--semantic-text-ach-color-text-default);
  cursor: pointer;
  font: inherit;
  font-weight: 500;
  text-decoration: underline;
}

.djp-dlg__progress-list {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  margin: 0;
  padding: var(--primitives-padding-4) var(--primitives-padding-3);
  border-radius: var(--primitives-border-radius-lg);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  list-style: none;
}

.djp-dlg__progress-row {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-1) var(--primitives-padding-2);
  border-radius: var(--primitives-border-radius-sm);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
  transition: background-color var(--semantic-motion-duration-base) ease,
    color var(--semantic-motion-duration-base) ease;
}

.djp-dlg__progress-row--active {
  background: var(--component-card-background);
  color: var(--semantic-text-ach-color-text-default);
  font-weight: 500;
  box-shadow:
    calc(var(--primitives-shadows-xs-x) * 1px)
      calc(var(--primitives-shadows-xs-y) * 1px)
      calc(var(--primitives-shadows-xs-blur) * 1px)
      var(--primitives-shadows-xs-color);
}

.djp-dlg__progress-row--done {
  color: var(--semantic-text-ach-color-text-secondary);
}

.djp-dlg__progress-row--pending {
  color: var(--semantic-text-ach-color-text-disabled);
}

.djp-dlg__spinner {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  border: 2px solid var(--semantic-brand-ach-color-brand-default);
  border-top-color: transparent;
  border-radius: var(--primitives-border-radius-infinite);
  animation: djp-dlg-spin 900ms linear infinite;
}

.djp-dlg__pending-circle {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  border: 1.5px dashed var(--semantic-border-ach-color-border-strong);
  border-radius: var(--primitives-border-radius-infinite);
}

.djp-dlg__row-actions {
  display: flex;
  gap: var(--primitives-padding-2);
}

.djp-dlg__tabular {
  font-variant-numeric: tabular-nums;
}

@keyframes djp-dlg-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .djp-dlg__spinner {
    animation: none;
  }
}
</style>
