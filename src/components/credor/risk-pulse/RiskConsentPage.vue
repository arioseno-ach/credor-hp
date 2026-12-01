<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch, type StyleValue } from 'vue'
import { PinInputInput, PinInputRoot } from 'reka-ui'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { verifiedCompany } from '@/components/credor/personalisation'
import { useAppView } from '@/composables/useAppView'
import { usePartnerAccess } from '@/composables/usePartnerAccess'
import { useSnackbar } from '@/composables/useSnackbar'
import DjpLinkHeader from './DjpLinkHeader.vue'
import RiskConsentDemoStage from './RiskConsentDemoStage.vue'
import RiskConsentIllustration from './RiskConsentIllustration.vue'
import RiskTrustCard from './RiskTrustCard.vue'
import { ACCESS_DAYS, accessUntil, formatNpwp, normalizeNpwpPair, npwpDigits } from './partner-access'

const props = defineProps<{ partnerId: string; received?: boolean }>()

const { openPartners } = useAppView()
const { partners, received: receivedList, answerFromLink, answerReceived } = usePartnerAccess()
const { show } = useSnackbar()

const partnerItem = computed(() => (!props.received ? partners.value.find((item) => item.id === props.partnerId) : undefined))
const receivedItem = computed(() => (props.received ? receivedList.value.find((item) => item.id === props.partnerId) : undefined))

/** Normalized consent view record: works identically for external partner links and Received requests. */
const context = computed(() => {
  if (props.received) {
    const item = receivedItem.value
    if (!item) return null
    return {
      id: item.id,
      ownerName: verifiedCompany.name,
      ownerNpwp: verifiedCompany.npwp,
      requesterName: item.name,
      requesterNpwp: item.npwp,
      consentCode: item.consentCode,
      accessUntil: item.accessUntil,
      initialStep: (item.status === 'accepted' ? 'approved' : item.status === 'declined' ? 'rejected' : 'form') as Step,
    }
  }
  const item = partnerItem.value
  if (!item) return null
  return {
    id: item.id,
    ownerName: item.name,
    ownerNpwp: item.npwp,
    requesterName: verifiedCompany.name,
    requesterNpwp: verifiedCompany.npwp,
    consentCode: item.consentCode ?? 'Issued when shared',
    accessUntil: item.accessUntil,
    initialStep: (item.status === 'unlocked' ? 'approved' : item.status === 'declined' ? 'rejected' : 'intro') as Step,
  }
})

type Step = 'intro' | 'form' | 'approved' | 'rejected'
type VerifyView = 'approve' | 'djp-signin' | 'djp-code' | 'djp-progress'
type DjpSyncStatus = 'idle' | 'syncing' | 'connected'

const INTRO_POINTS = [
  {
    icon: '/icons/business-payments/credit-score.svg',
    title: 'A 1 to 5 Company Health summary',
    body: 'Calculated by Achilles, an official DJP-authorized PJAP, to help business partners evaluate trade reliability.',
  },
  {
    icon: '/icons/privacy-security/security.svg',
    title: 'Summary score only, never raw data',
    body: 'If you approve, only your score and indicator summary are shared. Raw invoices, transactions, and tax filings stay private.',
  },
  {
    icon: '/icons/common-actions/lock-clock.svg',
    title: `Temporary access for ${ACCESS_DAYS} days`,
    body: 'Nothing is shared unless you approve, and you can revoke access at any time in Achilles.',
  },
] as const

const DJP_PHASES: VerifyView[] = ['djp-signin', 'djp-code', 'djp-progress']
const DJP_SYNC_STEPS = [
  'Sign in to DJP Online',
  'Verify your identity',
  'Copy your authentication key',
  'Finish connecting to Achilles',
  'Sign out of DJP Online',
] as const
const DEMO_AUTH_KEY = 'AK-7F3C-91D2-4B8E'
const DEMO_WRONG_PASSWORD = 'wrong-password'
const OTP_LENGTH = 5
const OTP_SLOTS = Array.from({ length: OTP_LENGTH }, (_, i) => i)

const step = ref<Step>(context.value?.initialStep ?? 'form')
const introScene = ref(0)
const INTRO_SCENE_MS = 6500

const authKey = ref('')
const keyVisible = ref(false)
const manualKey = ref(false)
// Credor guardrail: data-access consent is never pre-checked.
const agreed = ref(false)
const reason = ref('')
const submitted = ref(false)
const working = ref(false)

// In-dialog DJP Online automation state (prevents opening a second dialog on top of the Approve dialog).
const verifyOpen = ref(false)
const verifyView = ref<VerifyView>('approve')
const djpStatus = ref<DjpSyncStatus>('idle')
const djpDoneCount = ref(0)
const djpLoading = ref(false)
const djpSubmitted = ref(false)
const djpSignInError = ref(false)
const djpForm = reactive({ npwp: '', password: '' })
const djpPasswordVisible = ref(false)
const otpDigits = ref<number[]>([])
const otpError = ref('')
const cooldown = ref(0)

let djpRequestTimer: number | undefined
let djpSyncTimer: number | undefined
let djpCooldownTimer: number | undefined
let autoReturnTimer: number | undefined

const ownerNpwp16 = computed(() => (context.value ? normalizeNpwpPair(context.value.ownerNpwp).npwp16 : ''))
const ownerNpwpDisplay = computed(() => (context.value ? formatNpwp(context.value.ownerNpwp) : ''))
const maskedEmail = computed(() => {
  const email = partnerItem.value?.email
  if (!email || !email.includes('@')) return 'f•••••@company.co.id'
  const [local, domain] = email.split('@')
  return `${local[0] ?? 'f'}•••••@${domain}`
})

const authKeyOpen = computed(() => manualKey.value || djpStatus.value === 'connected')
const secondsLeft = computed(() => Math.max(1, DJP_SYNC_STEPS.length - djpDoneCount.value))
const cooldownLabel = computed(() => `${Math.floor(cooldown.value / 60)}:${String(cooldown.value % 60).padStart(2, '0')}`)
const djpPhaseIndex = computed(() => DJP_PHASES.indexOf(verifyView.value))
const djpHeaderStatus = computed(() => (verifyView.value === 'djp-progress' ? (djpStatus.value === 'connected' ? 'connected' : 'syncing') : 'idle'))

const errors = computed(() => {
  if (!submitted.value) return { authKey: '', agreed: '' }
  return {
    authKey: authKey.value.trim() ? '' : 'Enter the authentication key, or select Get it for me.',
    agreed: agreed.value ? '' : 'Tick the agreement to approve.',
  }
})
const firstError = computed(() => Object.entries(errors.value).find(([, message]) => message)?.[0])

const djpFieldErrors = computed(() => ({
  npwp: npwpDigits(djpForm.npwp).length === 16 ? '' : 'Enter the 16-digit NIK or NPWP registered on DJP Online.',
  password: djpForm.password ? '' : 'Enter your DJP Online password.',
}))

const verifyDialogStyle: StyleValue = {
  width: 'min(calc(100% - 2rem), 480px)',
  maxWidth: '480px',
  maxHeight: 'calc(100vh - 3rem)',
  padding: '0',
  overflow: 'hidden',
}

const heading = ref<HTMLElement | null>(null)

async function goToStep(next: 'intro' | 'form') {
  step.value = next
  await nextTick()
  heading.value?.focus({ preventScroll: true })
  window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
}

function clearDjpTimers(keepSync = false) {
  window.clearTimeout(djpRequestTimer)
  window.clearTimeout(autoReturnTimer)
  window.clearInterval(djpCooldownTimer)
  djpLoading.value = false
  if (!keepSync) {
    window.clearInterval(djpSyncTimer)
  }
}

function stopDjpSync() {
  clearDjpTimers(false)
  djpDoneCount.value = 0
  djpStatus.value = 'idle'
}

function startCooldown() {
  window.clearInterval(djpCooldownTimer)
  cooldown.value = 54
  djpCooldownTimer = window.setInterval(() => {
    cooldown.value -= 1
    if (cooldown.value <= 0) window.clearInterval(djpCooldownTimer)
  }, 1000)
}

function startDjpSync() {
  window.clearInterval(djpSyncTimer)
  djpDoneCount.value = 0
  djpStatus.value = 'syncing'
  djpSyncTimer = window.setInterval(() => {
    djpDoneCount.value += 1
    if (djpDoneCount.value >= DJP_SYNC_STEPS.length) {
      window.clearInterval(djpSyncTimer)
      djpStatus.value = 'connected'
      authKey.value = DEMO_AUTH_KEY
      if (verifyOpen.value && verifyView.value === 'djp-progress') {
        autoReturnTimer = window.setTimeout(async () => {
          verifyView.value = 'approve'
          await nextTick()
          document.querySelector<HTMLElement>('.cp-verify .ach-checkbox__input')?.focus()
        }, 450)
      }
    }
  }, 850)
}

function openVerify() {
  submitted.value = false
  verifyView.value = 'approve'
  djpForm.npwp = ownerNpwp16.value
  djpForm.password = ''
  djpSubmitted.value = false
  djpSignInError.value = false
  verifyOpen.value = true
}

function openDjpWizard() {
  djpSubmitted.value = false
  djpSignInError.value = false
  if (!djpForm.npwp) djpForm.npwp = ownerNpwp16.value
  verifyView.value = djpStatus.value === 'syncing' ? 'djp-progress' : 'djp-signin'
}

async function switchToManualKey() {
  clearDjpTimers(true)
  manualKey.value = true
  verifyView.value = 'approve'
  await nextTick()
  document.getElementById('consent-authKey')?.focus()
}

function backToApproveView() {
  clearDjpTimers(true)
  verifyView.value = 'approve'
}

function cancelDjpSync() {
  stopDjpSync()
  verifyView.value = 'approve'
}

function onDjpNpwpBeforeInput(event: InputEvent) {
  if (event.inputType === 'insertText' && event.data && /\D/.test(event.data)) event.preventDefault()
}

function connectDjp() {
  if (djpLoading.value) return
  djpSubmitted.value = true
  if (djpFieldErrors.value.npwp || djpFieldErrors.value.password) {
    nextTick(() => {
      const id = djpFieldErrors.value.npwp ? 'djp-signin-npwp' : 'djp-signin-password'
      document.getElementById(id)?.focus()
    })
    return
  }
  djpLoading.value = true
  djpRequestTimer = window.setTimeout(() => {
    djpLoading.value = false
    if (djpForm.password === DEMO_WRONG_PASSWORD) {
      djpSignInError.value = true
      document.getElementById('djp-signin-password')?.focus()
      return
    }
    otpDigits.value = []
    otpError.value = ''
    verifyView.value = 'djp-code'
    startCooldown()
  }, 700)
}

function resendOtp() {
  otpDigits.value = []
  otpError.value = ''
  startCooldown()
  show({ variant: 'neutral', title: 'Code sent', description: 'DJP Online sent a new 5-digit code to your email.' })
}

function verifyOtp() {
  if (djpLoading.value) return
  otpError.value = ''
  const entered = otpDigits.value.join('')
  if (entered.length < OTP_LENGTH) {
    otpError.value = `Enter all ${OTP_LENGTH} digits of the code from DJP.`
    return
  }
  djpLoading.value = true
  djpRequestTimer = window.setTimeout(() => {
    djpLoading.value = false
    if (entered === '00000') {
      otpError.value = 'That code does not match. Check the digits, or request a new code.'
      return
    }
    verifyView.value = 'djp-progress'
    startDjpSync()
  }, 700)
}

function syncRowState(index: number) {
  return index < djpDoneCount.value ? 'done' : index === djpDoneCount.value ? 'active' : 'pending'
}

function guardClose(event: Event) {
  if (working.value || djpLoading.value) event.preventDefault()
}

function afterVerify(event: Event) {
  event.preventDefault()
  requestAnimationFrame(() => {
    if (step.value === 'approved') heading.value?.focus()
    else document.getElementById('consent-approve')?.focus()
  })
}

async function approve() {
  if (working.value || !context.value) return
  submitted.value = true
  if (firstError.value) {
    await nextTick()
    if (firstError.value === 'agreed') {
      document.querySelector<HTMLElement>('.cp-verify .ach-checkbox__input')?.focus()
    } else if (authKeyOpen.value) {
      document.getElementById('consent-authKey')?.focus()
    } else {
      document.getElementById('consent-get-key')?.focus()
    }
    return
  }
  working.value = true
  await new Promise((resolve) => window.setTimeout(resolve, 700))
  working.value = false
  if (props.received) answerReceived(props.partnerId, true)
  else answerFromLink(props.partnerId, true)
  step.value = 'approved'
  verifyOpen.value = false
}

const rejectOpen = ref(false)

function confirmReject() {
  if (props.received) answerReceived(props.partnerId, false)
  else answerFromLink(props.partnerId, false)
  step.value = 'rejected'
  rejectOpen.value = false
}

function afterReject(event: Event) {
  event.preventDefault()
  requestAnimationFrame(() => {
    if (step.value === 'rejected') heading.value?.focus()
    else document.getElementById('consent-reject')?.focus()
  })
}

function returnToPartners() {
  if (props.received) {
    openPartners('requests', `rp-received-${props.partnerId}`)
    return
  }
  const name = context.value?.ownerName
  if (step.value === 'approved') show({ variant: 'success', title: `${name} shared their report`, description: 'You can view it or download the PDF from Partners.' })
  if (step.value === 'rejected') show({ variant: 'neutral', title: `${name} declined your request`, description: reason.value ? `Their reason: ${reason.value}` : 'You can send a new request later.' })
  openPartners('portfolio', `rp-portfolio-${props.partnerId}`)
}

watch(
  () => [props.partnerId, props.received],
  () => {
    stopDjpSync()
    step.value = context.value?.initialStep ?? 'form'
    authKey.value = ''
    manualKey.value = false
    agreed.value = false
    reason.value = ''
    submitted.value = false
    verifyOpen.value = false
    verifyView.value = 'approve'
  },
)

watch(verifyOpen, (isOpen) => {
  if (!isOpen) clearDjpTimers(true)
})

watch(otpDigits, () => {
  otpError.value = ''
})

watch(
  () => [djpForm.npwp, djpForm.password],
  () => {
    djpSignInError.value = false
  },
)

onBeforeUnmount(() => stopDjpSync())
onMounted(() => heading.value?.focus({ preventScroll: true }))
</script>

<template>
  <div class="cp">
    <header class="cp__bar">
      <div class="cp__bar-brand">
        <img src="/logo/logo-achilles-wordmark-black-24px.svg" alt="Achilles" class="cp__logo">
        <span class="cp__bar-product">
          <img src="/logo/logo-riskpulse.svg" alt="Credor RiskPulse" class="cp__product-logo">
        </span>
        <span class="cp__bar-label">Consent request</span>
      </div>
      <button v-if="received" type="button" class="cp__back" @click="returnToPartners">
        <span class="cp__back-icon" aria-hidden="true"></span>
        Back to Partners
      </button>
    </header>

    <main class="cp__main" :class="{ 'cp__main--intro': step === 'intro' && !!context }">
      <div v-if="!context" class="cp__card">
        <h1 ref="heading" class="cp__title" tabindex="-1">This link is not valid</h1>
        <p class="cp__text">
          The request may have been withdrawn, or the link was copied incompletely. Ask the company that sent it for a
          new link.
        </p>
      </div>

      <div v-else-if="step === 'approved'" class="cp__card cp__card--result">
        <RiskConsentIllustration state="approved" :owner="context.ownerName" :requester="context.requesterName" />
        <h1 ref="heading" class="cp__title" tabindex="-1">You approved the request</h1>
        <p class="cp__text">
          {{ context.requesterName }} can see your Company Health report until {{ context.accessUntil ?? accessUntil(new Date()) }}.
          You can revoke access at any time in Achilles, under Partners, Access granted.
        </p>
        <Button v-if="received" variant="outline" color="neutral" type="button" @click="returnToPartners">
          Back to Partners
        </Button>
      </div>

      <div v-else-if="step === 'rejected'" class="cp__card cp__card--result">
        <RiskConsentIllustration state="rejected" :owner="context.ownerName" :requester="context.requesterName" />
        <h1 ref="heading" class="cp__title" tabindex="-1">You rejected the request</h1>
        <p class="cp__text">
          {{ context.requesterName }} will not see your Company Health report. We let them know<template v-if="reason">, with your reason</template>.
        </p>
        <Button v-if="received" variant="outline" color="neutral" type="button" @click="returnToPartners">
          Back to Partners
        </Button>
      </div>

      <template v-else-if="step === 'intro'">
        <section class="cp__card cp__card--intro" aria-labelledby="consent-intro-title">
          <div class="cp__intro-grid">
            <div class="cp__intro-left">
              <img
                src="/logo/logo-riskpulse.svg"
                alt="Credor RiskPulse"
                class="cp__intro-logo"
              />

              <h1 id="consent-intro-title" ref="heading" class="cp__title cp__intro-title" tabindex="-1">
                {{ context.requesterName }} invited you to share your RiskPulse score
              </h1>

              <p class="cp__reassure-bar" role="note">
                <span class="cp__reassure-icon" aria-hidden="true"></span>
                <span>
                  Opening this link does not share any data. You can review the full request and decide on the next step.
                </span>
              </p>

              <ul
                class="cp__explainer-list"
                aria-label="What is Credor RiskPulse"
                :style="{ '--cp-scene-duration': `${INTRO_SCENE_MS}ms` }"
              >
                <li v-for="(point, idx) in INTRO_POINTS" :key="point.title">
                  <button
                    type="button"
                    class="cp__explainer-btn"
                    :class="{ 'cp__explainer-btn--active': introScene === idx }"
                    :aria-pressed="introScene === idx"
                    @click="introScene = idx"
                  >
                    <span class="cp__explainer-rail" aria-hidden="true">
                      <span
                        v-if="introScene === idx"
                        :key="`fill-${introScene}`"
                        class="cp__explainer-rail-fill"
                      ></span>
                    </span>
                    <span
                      class="cp__explainer-icon"
                      :style="{ '--cp-icon': `url('${point.icon}')` }"
                      aria-hidden="true"
                    ></span>
                    <span class="cp__explainer-copy">
                      <span class="cp__explainer-title">{{ point.title }}</span>
                      <span class="cp__explainer-body">{{ point.body }}</span>
                    </span>
                  </button>
                </li>
              </ul>

              <footer class="cp__actions cp__actions--intro">
                <Button type="button" @click="goToStep('form')">
                  Review request
                  <template #trailingIcon>
                    <span class="cp__cta-arrow" aria-hidden="true"></span>
                  </template>
                </Button>
              </footer>
            </div>

            <div class="cp__intro-right">
              <RiskConsentDemoStage
                v-model:scene="introScene"
                :owner-name="context.ownerName"
                :requester-name="context.requesterName"
                :active="step === 'intro'"
                :duration-ms="INTRO_SCENE_MS"
              />
            </div>
          </div>
        </section>

        <RiskTrustCard />
      </template>

      <template v-else>
        <section class="cp__card" aria-labelledby="consent-title">
          <div v-if="!received" class="cp__step-header">
            <button type="button" class="cp__back" @click="goToStep('intro')">
              <span class="cp__back-icon" aria-hidden="true"></span>
              What is RiskPulse?
            </button>
          </div>

          <RiskConsentIllustration :owner="context.ownerName" :requester="context.requesterName" />
          <h1 id="consent-title" ref="heading" class="cp__title" tabindex="-1">
            {{ context.requesterName }} asks to see your Company Health report
          </h1>
          <p class="cp__text">
            They want to review your Company Health report before their next deal. Nothing is shared unless you approve.
          </p>

          <dl class="cp__facts">
            <div><dt>Requested by</dt><dd>{{ context.requesterName }}</dd></div>
            <div><dt>Their NPWP</dt><dd>{{ formatNpwp(context.requesterNpwp) }}</dd></div>
            <div><dt>Consent code</dt><dd class="cp__code">{{ context.consentCode }}</dd></div>
            <div><dt>Access for</dt><dd>{{ ACCESS_DAYS }} days</dd></div>
          </dl>

          <div class="cp__share">
            <div>
              <h2 class="cp__h2">They will see</h2>
              <ul class="cp__list cp__list--shared">
                <li>Your Company Health score and its band</li>
                <li>The areas and indicators behind the score</li>
                <li>A PDF copy of the report</li>
              </ul>
            </div>
            <div>
              <h2 class="cp__h2">Stays private</h2>
              <ul class="cp__list cp__list--private">
                <li>Your transactions and invoices</li>
                <li>Your tax filings</li>
              </ul>
            </div>
          </div>
          <p class="cp__note">You can revoke access at any time in Achilles. A PDF they already downloaded stays with them.</p>

          <footer class="cp__actions cp__actions--decision">
            <Button id="consent-reject" variant="outline" color="neutral" type="button" @click="rejectOpen = true">
              Reject
            </Button>
            <Button id="consent-approve" type="button" @click="openVerify">
              Approve
            </Button>
          </footer>
        </section>

        <RiskTrustCard />

        <Dialog v-model:open="verifyOpen">
          <DialogContent
            :show-close="false"
            :style="verifyDialogStyle"
            @escape-key-down="guardClose"
            @interact-outside="guardClose"
            @close-auto-focus="afterVerify"
          >
            <Transition name="cp-slide" mode="out-in">
              <!-- Main Approve view: prefilled read-only NPWP + AuthKey automation banner / manual field + consent -->
              <form v-if="verifyView === 'approve'" key="approve" class="cp-verify" novalidate @submit.prevent="approve">
                <div class="cp-verify__body">
                  <DialogTitle class="cp__title cp-verify__title">Confirm it is your company</DialogTitle>
                  <DialogDescription class="cp__text">
                    Verify {{ context?.ownerName }} with the authentication key from your DJP Online account.
                  </DialogDescription>

                  <div class="cp__field">
                    <label for="consent-npwp" class="cp__label">Company NPWP</label>
                    <Input
                      id="consent-npwp"
                      :model-value="ownerNpwpDisplay"
                      class="cp__npwp-readonly"
                      disabled
                    />
                  </div>

                  <div class="cp__field">
                    <span class="cp__label">Authentication key</span>

                    <section class="cp-key-banner" aria-live="polite">
                      <span class="cp-key-banner__icon-wrap" aria-hidden="true">
                        <span v-if="djpStatus === 'connected'" class="cp-key-banner__icon cp-key-banner__icon--ok"></span>
                        <span v-else-if="djpStatus === 'syncing'" class="cp-key-banner__spinner"></span>
                        <span v-else class="cp-key-banner__icon cp-key-banner__icon--sparkle"></span>
                      </span>

                      <div class="cp-key-banner__copy">
                        <p class="cp-key-banner__title">
                          {{
                            djpStatus === 'connected'
                              ? 'Key copied from DJP Online'
                              : djpStatus === 'syncing'
                                ? 'Getting your key'
                                : 'Let us get your key for you'
                          }}
                        </p>
                        <p class="cp-key-banner__sub">
                          {{
                            djpStatus === 'connected'
                              ? 'We added the authentication key to the field below.'
                              : djpStatus === 'syncing'
                                ? `About ${secondsLeft} ${secondsLeft === 1 ? 'second' : 'seconds'} left. You can wait or enter it manually.`
                                : 'Sign in to DJP Online and enter the email code. We will fill it in automatically.'
                          }}
                        </p>

                        <Button
                          v-if="djpStatus === 'idle'"
                          id="consent-get-key"
                          type="button"
                          color="inverse"
                          size="small"
                          class="cp-key-banner__cta"
                          @click="openDjpWizard"
                        >
                          Get it for me
                          <template #trailingIcon>
                            <span class="cp-key-banner__arrow" aria-hidden="true"></span>
                          </template>
                        </Button>
                        <Button
                          v-else-if="djpStatus === 'syncing'"
                          type="button"
                          variant="outline"
                          color="neutral"
                          size="small"
                          class="cp-key-banner__cta"
                          @click="verifyView = 'djp-progress'"
                        >
                          View progress
                        </Button>
                      </div>
                    </section>

                    <p v-if="!authKeyOpen" class="cp__hint">
                      Prefer to enter it yourself?
                      <button type="button" class="cp__inline-btn" @click="switchToManualKey">Enter manually</button>
                    </p>

                    <div v-if="authKeyOpen" class="cp__secret-wrap">
                      <Input
                        id="consent-authKey"
                        v-model="authKey"
                        type="text"
                        autocomplete="off"
                        autocapitalize="off"
                        autocorrect="off"
                        spellcheck="false"
                        data-1p-ignore
                        data-lpignore="true"
                        placeholder="Enter authentication key"
                        class="cp__secret-input"
                        :style="keyVisible ? undefined : '-webkit-text-security: disc'"
                        :disabled="working || djpStatus === 'syncing'"
                        :aria-invalid="!!errors.authKey"
                        :aria-describedby="errors.authKey ? 'consent-authKey-error' : undefined"
                      />
                      <button
                        type="button"
                        class="cp__reveal"
                        :aria-label="keyVisible ? 'Hide authentication key' : 'Show authentication key'"
                        :aria-pressed="keyVisible"
                        @click="keyVisible = !keyVisible"
                      >
                        <img
                          :src="keyVisible ? '/icons/common-actions/visibility-off.svg' : '/icons/common-actions/visibility.svg'"
                          alt=""
                          aria-hidden="true"
                        >
                      </button>
                    </div>

                    <p v-if="errors.authKey" id="consent-authKey-error" class="cp__error" role="alert">
                      {{ errors.authKey }}
                    </p>
                  </div>

                  <div class="cp__field">
                    <Checkbox v-model="agreed">
                      I agree to share my Company Health report with {{ context?.requesterName }} for {{ ACCESS_DAYS }} days,
                      in Achilles and as a PDF.
                    </Checkbox>
                    <p v-if="errors.agreed" class="cp__error" role="alert">{{ errors.agreed }}</p>
                  </div>
                </div>

                <footer class="cp-verify__footer">
                  <Button variant="outline" color="neutral" type="button" :disabled="working" @click="verifyOpen = false">
                    Cancel
                  </Button>
                  <Button type="submit" :aria-busy="working">
                    {{ working ? 'Checking…' : 'Approve and share' }}
                  </Button>
                </footer>
              </form>

              <!-- In-dialog DJP Online automation wizard: stays inside the same modal instead of stacking a second dialog -->
              <div v-else key="djp-wizard" class="cp-djp">
                <header class="cp-djp__top">
                  <button type="button" class="cp__back" :disabled="djpLoading" @click="backToApproveView">
                    <span class="cp__back-icon" aria-hidden="true"></span>
                    Back
                  </button>
                  <button
                    type="button"
                    class="cp-djp__close"
                    aria-label="Close"
                    :disabled="djpLoading"
                    @click="verifyOpen = false"
                  >
                    <img src="/icons/ui-actions/close.svg" alt="" aria-hidden="true">
                  </button>
                </header>

                <div class="cp-djp__body">
                  <div
                    class="cp-djp__steps"
                    role="progressbar"
                    aria-label="DJP Online connection steps"
                    aria-valuemin="1"
                    :aria-valuemax="DJP_PHASES.length"
                    :aria-valuenow="djpPhaseIndex + 1"
                  >
                    <span
                      v-for="(phaseItem, idx) in DJP_PHASES"
                      :key="phaseItem"
                      class="cp-djp__step-bar"
                      :class="{ 'cp-djp__step-bar--filled': idx <= djpPhaseIndex }"
                    ></span>
                  </div>

                  <DjpLinkHeader :status="djpHeaderStatus" />

                  <Transition name="cp-slide" mode="out-in">
                    <form
                      v-if="verifyView === 'djp-signin'"
                      key="signin"
                      class="cp-djp__pane"
                      novalidate
                      @submit.prevent="connectDjp"
                    >
                      <div class="cp-djp__head">
                        <DialogTitle class="cp__title cp-verify__title">Sign in to DJP Online</DialogTitle>
                        <DialogDescription class="cp__text">
                          Securely connect DJP Online to Achilles, and we will copy your authentication key for you.
                        </DialogDescription>
                      </div>

                      <ul class="cp-djp__reassure">
                        <li class="cp-djp__reassure-ok">Only reads your authentication key</li>
                        <li class="cp-djp__reassure-no">Never files, changes anything, or stores your password</li>
                      </ul>

                      <Alert
                        v-if="djpSignInError"
                        status="error"
                        :has-action="false"
                        :dismissible="false"
                        title-text="NIK/NPWP or password does not match"
                        description-text="Check both and try again. If you forgot your password, reset it on DJP Online."
                      />

                      <div class="cp__field">
                        <label for="djp-signin-npwp" class="cp__label">
                          NIK/NPWP <span class="cp__required" aria-hidden="true">*</span>
                        </label>
                        <Input
                          id="djp-signin-npwp"
                          v-model="djpForm.npwp"
                          inputmode="numeric"
                          maxlength="16"
                          autocomplete="off"
                          :aria-invalid="djpSubmitted && !!djpFieldErrors.npwp"
                          :aria-describedby="djpSubmitted && djpFieldErrors.npwp ? 'djp-npwp-err' : undefined"
                          @beforeinput="onDjpNpwpBeforeInput"
                        />
                        <p v-if="djpSubmitted && djpFieldErrors.npwp" id="djp-npwp-err" class="cp__error">
                          {{ djpFieldErrors.npwp }}
                        </p>
                      </div>

                      <div class="cp__field">
                        <label for="djp-signin-password" class="cp__label">
                          DJP Online password <span class="cp__required" aria-hidden="true">*</span>
                        </label>
                        <div class="cp__secret-wrap">
                          <Input
                            id="djp-signin-password"
                            v-model="djpForm.password"
                            type="text"
                            autocomplete="off"
                            autocapitalize="off"
                            autocorrect="off"
                            spellcheck="false"
                            data-1p-ignore
                            data-lpignore="true"
                            placeholder="Enter your DJP Online password"
                            class="cp__secret-input"
                            :style="djpPasswordVisible ? undefined : '-webkit-text-security: disc'"
                            :aria-invalid="(djpSubmitted && !!djpFieldErrors.password) || djpSignInError"
                            :aria-describedby="djpSubmitted && djpFieldErrors.password ? 'djp-pass-err' : undefined"
                          />
                          <button
                            type="button"
                            class="cp__reveal"
                            :aria-label="djpPasswordVisible ? 'Hide password' : 'Show password'"
                            :aria-pressed="djpPasswordVisible"
                            @click="djpPasswordVisible = !djpPasswordVisible"
                          >
                            <img
                              :src="djpPasswordVisible ? '/icons/common-actions/visibility-off.svg' : '/icons/common-actions/visibility.svg'"
                              alt=""
                              aria-hidden="true"
                            >
                          </button>
                        </div>
                        <p v-if="djpSubmitted && djpFieldErrors.password" id="djp-pass-err" class="cp__error">
                          {{ djpFieldErrors.password }}
                        </p>
                      </div>

                      <div class="cp-djp__stack">
                        <Button type="submit" color="primary" class="cp-djp__full" :aria-busy="djpLoading">
                          {{ djpLoading ? 'Connecting…' : 'Connect securely' }}
                        </Button>
                        <Button type="button" variant="link" color="primary" @click="switchToManualKey">
                          Enter it manually instead
                        </Button>
                      </div>
                    </form>

                    <form
                      v-else-if="verifyView === 'djp-code'"
                      key="code"
                      class="cp-djp__pane"
                      novalidate
                      @submit.prevent="verifyOtp"
                    >
                      <div class="cp-djp__head">
                        <DialogTitle class="cp__title cp-verify__title">Enter the code from DJP</DialogTitle>
                        <DialogDescription class="cp__text">
                          DJP Online sent a 5-digit code to {{ maskedEmail }}
                        </DialogDescription>
                      </div>

                      <div class="cp-djp__otp-area">
                        <PinInputRoot
                          v-model="otpDigits"
                          type="number"
                          otp
                          class="cp-djp__otp"
                          aria-label="5-digit code from DJP"
                          @complete="verifyOtp"
                        >
                          <PinInputInput
                            v-for="slot in OTP_SLOTS"
                            :key="slot"
                            :index="slot"
                            :aria-invalid="otpError ? true : undefined"
                            class="cp-djp__otp-slot"
                          />
                        </PinInputRoot>

                        <p v-if="otpError" class="cp__error cp-djp__center" role="alert">{{ otpError }}</p>

                        <p class="cp__hint cp-djp__center">
                          <button v-if="cooldown <= 0" type="button" class="cp__inline-btn" @click="resendOtp">
                            Resend code
                          </button>
                          <span v-else class="cp__tabular">Resend code in {{ cooldownLabel }}</span>
                        </p>
                      </div>

                      <Alert
                        status="neutral"
                        :has-title="false"
                        :has-action="false"
                        :dismissible="false"
                        description-text="This code is from https://djponline.pajak.go.id/, not Achilles."
                      />

                      <div class="cp-djp__stack">
                        <Button type="submit" color="primary" class="cp-djp__full" :aria-busy="djpLoading">
                          {{ djpLoading ? 'Verifying…' : 'Verify code' }}
                        </Button>
                      </div>
                    </form>

                    <div v-else key="progress" class="cp-djp__pane">
                      <div class="cp-djp__head">
                        <DialogTitle class="cp__title cp-verify__title">
                          {{ djpStatus === 'connected' ? 'Authentication key ready' : 'Finishing your connection' }}
                        </DialogTitle>
                        <DialogDescription class="cp__text cp__tabular">
                          {{
                            djpStatus === 'connected'
                              ? 'Returning to your approval confirmation…'
                              : `About ${secondsLeft} ${secondsLeft === 1 ? 'second' : 'seconds'} left. You can return to approval while we finish.`
                          }}
                        </DialogDescription>
                      </div>

                      <ul class="cp-djp__sync-list" aria-label="Connection progress" aria-live="polite">
                        <li
                          v-for="(syncLabel, idx) in DJP_SYNC_STEPS"
                          :key="syncLabel"
                          class="cp-djp__sync-row"
                          :data-state="syncRowState(idx)"
                        >
                          <span v-if="syncRowState(idx) === 'done'" class="cp-djp__sync-icon cp-djp__sync-icon--done" aria-hidden="true"></span>
                          <span v-else-if="syncRowState(idx) === 'active'" class="cp-djp__sync-spinner" aria-hidden="true"></span>
                          <span v-else class="cp-djp__sync-icon cp-djp__sync-icon--pending" aria-hidden="true"></span>
                          <span>{{ syncLabel }}</span>
                        </li>
                      </ul>

                      <div class="cp-djp__progress-actions">
                        <Button variant="outline" color="neutral" type="button" @click="cancelDjpSync">
                          Cancel
                        </Button>
                        <Button color="primary" type="button" class="cp-djp__flex" @click="backToApproveView">
                          Back to approval
                        </Button>
                      </div>
                    </div>
                  </Transition>
                </div>
              </div>
            </Transition>
          </DialogContent>
        </Dialog>

        <Dialog v-model:open="rejectOpen">
          <DialogContent :show-close="false" @close-auto-focus="afterReject">
            <form class="cp-reject" @submit.prevent="confirmReject">
              <DialogTitle class="cp__title cp-verify__title">Reject this request?</DialogTitle>
              <DialogDescription class="cp__text">
                {{ context?.requesterName }} will not see your Company Health report. They can send a new request later.
              </DialogDescription>
              <div class="cp__field">
                <label for="consent-reason" class="cp__label">Reason (optional)</label>
                <textarea id="consent-reason" v-model="reason" class="cp__textarea" rows="3" maxlength="300"></textarea>
                <p class="cp__hint">We pass this on to {{ context?.requesterName }}.</p>
              </div>
              <footer class="cp__actions">
                <Button variant="outline" color="neutral" type="button" @click="rejectOpen = false">Cancel</Button>
                <Button variant="destructive" type="submit">Reject request</Button>
              </footer>
            </form>
          </DialogContent>
        </Dialog>
      </template>
    </main>

    <!-- Prototype bar for external link view (when not opened from the signed-in company's Received tab). -->
    <aside v-if="!received" class="cp__demo" aria-label="Prototype controls">
      <span>Prototype</span>
      <span v-if="verifyOpen && verifyView === 'djp-code'">Demo OTP: 12345</span>
      <span v-else-if="context && step === 'form'">Viewing as {{ context.ownerName }}</span>
      <Button variant="link" size="small" type="button" @click="returnToPartners">Back to Partners</Button>
    </aside>
  </div>
</template>

<style scoped>
.cp {
  min-height: 100vh;
  background: linear-gradient(
      0deg,
      var(--semantic-bg-ach-color-bg-illustration-tint) 0,
      var(--semantic-bg-ach-color-bg-surface) 480px
    )
    no-repeat,
    var(--semantic-bg-ach-color-bg-surface);
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-body), sans-serif;
}

.cp__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-4);
  padding: var(--primitives-padding-4) var(--primitives-padding-6);
  background: var(--semantic-bg-ach-color-bg-surface);
}

.cp__bar-brand {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-3);
}

.cp__logo {
  height: 24px;
}

.cp__bar-product {
  display: inline-flex;
  align-items: center;
  padding-left: var(--primitives-padding-3);
  border-left: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-default);
}

.cp__product-logo {
  display: block;
  height: 22px;
  width: auto;
}

.cp__bar-label {
  padding-left: var(--primitives-padding-3);
  border-left: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-default);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.cp__back {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-1);
  padding: var(--primitives-padding-1) var(--primitives-padding-2);
  border: 0;
  border-radius: var(--primitives-border-radius-xs);
  background: none;
  color: var(--semantic-text-ach-color-text-secondary);
  cursor: pointer;
  font-family: inherit;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 500;
  line-height: var(--primitives-line-heights-sm);
}

.cp__back:hover:not(:disabled) {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
  color: var(--semantic-text-ach-color-text-default);
}

.cp__back:focus-visible,
.cp__inline-btn:focus-visible,
.cp-djp__close:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: var(--primitives-border-width-2);
}

.cp__back-icon {
  width: 16px;
  height: 16px;
  background: currentcolor;
  mask: url('/icons/ui-actions/arrow-back.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/arrow-back.svg') center / contain no-repeat;
}

.cp__main {
  display: flex;
  max-width: 640px;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  margin: 0 auto;
  padding: var(--primitives-padding-8) var(--primitives-padding-4) var(--primitives-padding-20);
}

.cp__main--intro {
  max-width: 920px;
}

.cp__card {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  padding: var(--primitives-padding-6);
  border-radius: var(--primitives-border-radius-lg);
  background: var(--component-card-background);
}

.cp__card--intro {
  padding: 0;
  overflow: hidden;
  border: var(--primitives-border-width-default) solid var(--component-card-border);
}

.cp__card--result {
  align-items: flex-start;
}

.cp__note,
.cp__hint {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.cp__tabular {
  font-variant-numeric: tabular-nums;
}

.cp__inline-btn {
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-xs);
  background: none;
  color: var(--semantic-text-ach-color-text-default);
  cursor: pointer;
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.cp__title {
  margin: 0;
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-xl);
  font-weight: 700;
  line-height: var(--primitives-line-heights-xl);
}

.cp__title:focus {
  outline: none;
}

.cp__h2 {
  margin: 0;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
}

.cp__text {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.cp__facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--primitives-padding-3) var(--primitives-padding-6);
  margin: 0;
  padding: var(--primitives-padding-4);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.cp__facts dt {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.cp__facts dd {
  margin: 0;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
  font-variant-numeric: tabular-nums;
}

.cp__share {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--primitives-padding-6);
}

.cp__list {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  margin: var(--primitives-padding-2) 0 0;
  padding: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
  list-style: none;
}

.cp__list li {
  display: flex;
  align-items: flex-start;
  gap: var(--primitives-padding-2);
}

.cp__list li::before {
  width: 16px;
  height: 16px;
  flex: 0 0 16px;
  margin-top: 2px;
  content: '';
}

.cp__list--shared li::before {
  background: var(--semantic-text-success-ach-color-text-success);
  mask: url('/icons/ui-actions/check.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/check.svg') center / contain no-repeat;
}

.cp__list--private li::before {
  background: var(--semantic-text-ach-color-text-secondary);
  mask: url('/icons/ui-actions/close.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/close.svg') center / contain no-repeat;
}

.cp__field {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
}

.cp__label {
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
}

.cp__required {
  color: var(--component-input-error-text);
}

.cp__npwp-readonly:disabled {
  color: var(--semantic-text-ach-color-text-secondary);
  font-variant-numeric: tabular-nums;
}

.cp__error {
  margin: 0;
  color: var(--semantic-text-error-ach-color-text-error);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.cp__secret-wrap {
  position: relative;
  display: flex;
  min-width: 0;
}

.cp__secret-input {
  padding-right: var(--primitives-padding-9);
}

.cp__reveal {
  position: absolute;
  top: 50%;
  right: var(--primitives-padding-2);
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-infinite);
  background: none;
  color: var(--semantic-text-ach-color-text-subtle);
  cursor: pointer;
  transform: translateY(-50%);
}

.cp__reveal:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
  color: var(--semantic-text-ach-color-text-default);
}

.cp__reveal:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--component-input-border-focus);
  outline-offset: var(--primitives-border-width-2);
}

.cp__reveal img {
  display: block;
  width: 18px;
  height: 18px;
}

/* AuthKey automation banner adapted from onboarding ManualDjpForm */
.cp-key-banner {
  display: flex;
  align-items: flex-start;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: linear-gradient(
    315deg,
    var(--semantic-bg-info-ach-color-bg-info-surface-subtle) 0%,
    var(--component-card-background) 65%
  );
}

.cp-key-banner__icon-wrap {
  display: grid;
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  place-items: center;
}

.cp-key-banner__icon {
  display: block;
  width: 22px;
  height: 22px;
}

.cp-key-banner__icon--sparkle {
  background: var(--semantic-icon-info-ach-color-icon-info);
  mask: url('/icons/photo-image/auto-awesome.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/photo-image/auto-awesome.svg') center / contain no-repeat;
}

.cp-key-banner__icon--ok {
  background: var(--semantic-icon-success-ach-color-icon-success);
  mask: url('/icons/ui-actions/check-circle.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/check-circle.svg') center / contain no-repeat;
}

.cp-key-banner__spinner {
  display: block;
  width: 16px;
  height: 16px;
  border: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  border-top-color: transparent;
  border-radius: var(--primitives-border-radius-infinite);
  animation: cp-spin 900ms linear infinite;
}

.cp-key-banner__copy {
  min-width: 0;
  flex: 1 1 180px;
}

.cp-key-banner__title {
  margin: 0;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
}

.cp-key-banner__sub {
  margin: 2px 0 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
  font-variant-numeric: tabular-nums;
}

.cp-key-banner__cta {
  margin-top: var(--primitives-padding-3);
}

.cp-key-banner__arrow {
  display: block;
  width: 14px;
  height: 14px;
  background: currentcolor;
  mask: url('/icons/ui-actions/arrow-forward.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/arrow-forward.svg') center / contain no-repeat;
}

.cp-verify {
  display: flex;
  max-height: calc(100vh - 3rem);
  flex-direction: column;
}

.cp-verify__body {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  padding: var(--primitives-padding-6);
  overflow-y: auto;
}

.cp-verify__footer {
  display: flex;
  justify-content: flex-end;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4) var(--primitives-padding-6);
  border-top: var(--primitives-border-width-default) solid var(--component-card-border);
  background: var(--component-card-background);
}

.cp-reject {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  padding: var(--primitives-padding-6);
}

.cp-verify__title {
  font-size: var(--primitives-font-sizes-lg);
  line-height: var(--primitives-line-heights-lg);
}

/* In-dialog DJP wizard styles */
.cp-djp {
  display: flex;
  max-height: calc(100vh - 3rem);
  flex-direction: column;
}

.cp-djp__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--primitives-padding-3) var(--primitives-padding-4) var(--primitives-padding-2);
  background: linear-gradient(
    180deg,
    var(--semantic-bg-info-ach-color-bg-info-surface-subtle) 0%,
    transparent 100%
  );
}

.cp-djp__close {
  display: grid;
  width: 28px;
  height: 28px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-infinite);
  background: none;
  cursor: pointer;
}

.cp-djp__close:hover:not(:disabled) {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.cp-djp__close img {
  display: block;
  width: 18px;
  height: 18px;
}

.cp-djp__body {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  padding: var(--primitives-padding-2) var(--primitives-padding-6) var(--primitives-padding-6);
  overflow-y: auto;
}

.cp-djp__steps {
  display: flex;
  gap: var(--primitives-padding-2);
}

.cp-djp__step-bar {
  height: 4px;
  flex: 1;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-progress-bar-track);
  transition: background-color var(--semantic-motion-duration-base);
}

.cp-djp__step-bar--filled {
  background: var(--component-progress-bar-fill);
}

.cp-djp__pane {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
}

.cp-djp__head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--primitives-padding-1);
  text-align: center;
}

.cp-djp__reassure {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  margin: 0;
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-canvas);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
  list-style: none;
}

.cp-djp__reassure li {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.cp-djp__reassure li::before {
  width: 14px;
  height: 14px;
  flex: 0 0 14px;
  content: '';
}

.cp-djp__reassure-ok::before {
  background: var(--semantic-icon-success-ach-color-icon-success);
  mask: url('/icons/ui-actions/check.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/check.svg') center / contain no-repeat;
}

.cp-djp__reassure-no::before {
  background: var(--semantic-icon-ach-color-icon-secondary);
  mask: url('/icons/ui-actions/close.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/close.svg') center / contain no-repeat;
}

.cp-djp__stack {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.cp-djp__full {
  width: 100%;
}

.cp-djp__otp-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--primitives-padding-3);
  padding-block: var(--primitives-padding-2);
}

.cp-djp__otp {
  display: flex;
  gap: var(--primitives-padding-2);
}

.cp-djp__otp-slot {
  width: 44px;
  height: 48px;
  border: var(--primitives-border-width-default) solid var(--component-input-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--component-input-background);
  color: var(--component-input-text);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 600;
  text-align: center;
  font-variant-numeric: tabular-nums;
  outline: none;
}

.cp-djp__otp-slot:focus-visible {
  border-color: var(--component-input-border-focus);
  outline: var(--primitives-border-width-2) solid var(--component-input-border-focus);
  outline-offset: var(--primitives-border-width-2);
}

.cp-djp__otp-slot[aria-invalid='true'] {
  border-color: var(--component-input-border-error);
}

.cp-djp__center {
  text-align: center;
}

.cp-djp__sync-list {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  margin: 0;
  padding: var(--primitives-padding-3);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-canvas);
  list-style: none;
}

.cp-djp__sync-row {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-1) var(--primitives-padding-2);
  border-radius: var(--primitives-border-radius-xs);
  color: var(--semantic-text-ach-color-text-disabled);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.cp-djp__sync-row[data-state='active'] {
  background: var(--semantic-bg-ach-color-bg-surface);
  color: var(--semantic-text-ach-color-text-default);
  font-weight: 500;
}

.cp-djp__sync-row[data-state='done'] {
  color: var(--component-progress-bar-circular-label);
}

.cp-djp__sync-icon {
  width: 16px;
  height: 16px;
  flex: 0 0 16px;
}

.cp-djp__sync-icon--done {
  background: var(--semantic-icon-success-ach-color-icon-success);
  mask: url('/icons/ui-actions/check.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/check.svg') center / contain no-repeat;
}

.cp-djp__sync-icon--pending {
  background: currentcolor;
  mask: url('/icons/ui-actions/circle-dashed.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/circle-dashed.svg') center / contain no-repeat;
}

.cp-djp__sync-spinner {
  width: 12px;
  height: 12px;
  flex: 0 0 12px;
  margin-inline: 2px;
  border: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  border-top-color: transparent;
  border-radius: var(--primitives-border-radius-infinite);
  animation: cp-spin 900ms linear infinite;
}

.cp-djp__progress-actions {
  display: flex;
  gap: var(--primitives-padding-2);
}

.cp-djp__flex {
  flex: 1;
}

.cp__textarea {
  box-sizing: border-box;
  width: 100%;
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-input-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--component-card-background);
  color: inherit;
  font: inherit;
  font-size: var(--primitives-font-sizes-sm);
  resize: vertical;
}

.cp__textarea:focus-visible {
  border-color: var(--component-input-border-focus);
  outline: var(--primitives-border-width-2) solid var(--component-input-border-focus);
  outline-offset: var(--primitives-border-width-2);
}

.cp__actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--primitives-padding-3);
}

.cp__actions--decision > * {
  flex: 1;
}

.cp__actions--intro {
  justify-content: flex-start;
  padding-top: var(--primitives-padding-2);
}

.cp__intro-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) 380px;
  align-items: stretch;
}

.cp__intro-left {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-7);
}

.cp__intro-logo {
  display: block;
  width: auto;
  height: 22px;
  margin-top: var(--primitives-padding-1);
}

.cp__intro-title {
  font-size: var(--primitives-font-sizes-lg);
  line-height: var(--primitives-line-heights-lg);
}

.cp__intro-right {
  position: relative;
  display: flex;
  min-height: 460px;
  overflow: hidden;
  border-left: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-illustration);
}

.cp__cta-arrow {
  width: var(--component-button-size-default-icon-size);
  height: var(--component-button-size-default-icon-size);
  background: currentColor;
  mask: url('/icons/ui-actions/arrow-forward.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/arrow-forward.svg') center / contain no-repeat;
}

.cp__step-header {
  display: flex;
  align-items: center;
}

.cp__reassure-bar {
  display: flex;
  width: 100%;
  box-sizing: border-box;
  align-items: flex-start;
  gap: var(--primitives-padding-2);
  margin: 0;
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-illustration);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-illustration-tint);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-sm);
}

.cp__reassure-icon {
  width: var(--primitives-padding-4);
  height: var(--primitives-padding-4);
  flex: 0 0 var(--primitives-padding-4);
  margin-top: 2px;
  background: var(--semantic-text-ach-color-text-link);
  mask: url('/icons/privacy-security/security.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/privacy-security/security.svg') center / contain no-repeat;
}

.cp__explainer-list {
  display: flex;
  width: 100%;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  margin: var(--primitives-padding-1) 0 0;
  padding: 0;
  list-style: none;
}

.cp__explainer-btn {
  position: relative;
  display: flex;
  width: 100%;
  align-items: stretch;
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

.cp__explainer-btn:hover {
  opacity: 0.88;
}

.cp__explainer-btn--active {
  opacity: 1;
}

.cp__explainer-btn:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 2px;
}

.cp__explainer-rail {
  position: absolute;
  top: var(--primitives-padding-2);
  bottom: var(--primitives-padding-2);
  left: 0;
  width: 2px;
  overflow: hidden;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-progress-bar-track);
}

.cp__explainer-rail-fill {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-progress-bar-fill);
  transform-origin: top center;
  animation: cp-rail-fill var(--cp-scene-duration, 6500ms) linear forwards;
}

@keyframes cp-rail-fill {
  from {
    transform: scaleY(0);
  }
  to {
    transform: scaleY(1);
  }
}

.cp__explainer-icon {
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  margin-top: 2px;
  background: var(--semantic-icon-ach-color-icon-subtle);
  mask-image: var(--cp-icon);
  mask-position: center;
  mask-repeat: no-repeat;
  mask-size: contain;
  -webkit-mask-image: var(--cp-icon);
  -webkit-mask-position: center;
  -webkit-mask-repeat: no-repeat;
  -webkit-mask-size: contain;
  transition: background-color var(--semantic-motion-duration-base) ease;
}

.cp__explainer-btn--active .cp__explainer-icon {
  background: var(--semantic-text-ach-color-text-link);
}

.cp__explainer-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.cp__explainer-title {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-xs);
}

.cp__explainer-body {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-sm);
}

@media (max-width: 860px) {
  .cp__intro-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .cp__intro-right {
    display: none;
  }

  .cp__intro-left {
    padding: var(--primitives-padding-6);
  }
}

.cp__demo {
  position: fixed;
  right: var(--primitives-padding-4);
  bottom: var(--primitives-padding-4);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-1) var(--primitives-padding-3);
  max-width: calc(100% - 2 * var(--primitives-padding-4));
  padding: var(--primitives-padding-2) var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--component-card-background);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.cp-slide-enter-active,
.cp-slide-leave-active {
  transition:
    opacity var(--semantic-motion-duration-fast) var(--semantic-motion-easing-emphasized),
    transform var(--semantic-motion-duration-fast) var(--semantic-motion-easing-emphasized);
}

.cp-slide-enter-from {
  opacity: 0;
  transform: translateX(12px);
}

.cp-slide-leave-to {
  opacity: 0;
  transform: translateX(-12px);
}

@media (prefers-reduced-motion: reduce) {
  .cp-key-banner__spinner,
  .cp-djp__sync-spinner {
    animation: none;
  }

  .cp-djp__step-bar,
  .cp__explainer-btn,
  .cp-slide-enter-active,
  .cp-slide-leave-active {
    transition: none;
  }

  .cp__explainer-rail-fill {
    animation: none;
    transform: scaleY(1);
  }
}

@keyframes cp-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 560px) {
  .cp__facts,
  .cp__share {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
