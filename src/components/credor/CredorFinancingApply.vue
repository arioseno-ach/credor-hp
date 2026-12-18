<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { credorTransactionTabs, type CredorTransaction } from '@/components/credor/transactions'
import { credorPartners } from '@/components/credor/partners'
import {
  emptyCoretaxCredentials,
  verifiedCompany,
  type CoretaxCredentials,
} from '@/components/credor/personalisation'
import {
  bankAccounts,
  consentItems,
  documentCategoriesFor,
  financingProducts,
  isOnFile,
  productEntries,
  type DocumentItem,
} from '@/components/credor/financing-submit/requirements'
import FinancingDocumentPreview from '@/components/credor/financing-submit/FinancingDocumentPreview.vue'
import FinancingDocumentStep from '@/components/credor/financing-apply/FinancingDocumentStep.vue'
import FinancingTaskHub from '@/components/credor/financing-apply/FinancingTaskHub.vue'
import DjpConnectCard from '@/components/credor/djp/DjpConnectCard.vue'
import DjpLoginDialog from '@/components/credor/djp/DjpLoginDialog.vue'
import PersonalisationCoretaxStep from '@/components/personalisation/PersonalisationCoretaxStep.vue'
import PersonalisationVerifyStep from '@/components/personalisation/PersonalisationVerifyStep.vue'
import CredorFinancingOnboardingDialog from '@/components/credor/risk-pulse/CredorFinancingOnboardingDialog.vue'
import { useAppView, type ApplyEntry } from '@/composables/useAppView'
import { useDemoFill } from '@/composables/useDemoFill'
import { useDjpConnection } from '@/composables/useDjpConnection'
import { usePrototypeState } from '@/lib/prototype/usePrototypeState'
import { formatRupiah } from '@/lib/loan-calculator'

const props = defineProps<{
  entry: ApplyEntry
}>()

const { state, documentStage, submitApplication } = usePrototypeState()
const { goHome, openApplication } = useAppView()
const djp = useDjpConnection()

/** Resuming personalisation starts from the Default documents, even with prefilled documents on. */
const fileStage = computed(() =>
  props.entry.kind === 'product' && props.entry.resume ? 'default' : documentStage.value,
)

const onboardingOpen = ref(props.entry.kind === 'product' && Boolean(props.entry.onboarding))
const isDjpConnected = computed(
  () => djp.status.value === 'connected' || state.stage !== 'default',
)

/** When DJP is already connected, go straight to documents so the user can review or update files.
 *  Otherwise start on the parallel Task Hub (Connect DJP Online + Upload documents in any order). */
const startedConnected = isDjpConnected.value
const directDocumentMode = ref(startedConnected)
const mode = ref<'hub' | 'djp' | 'documents'>(
  startedConnected ? 'documents' : 'hub',
)
const navDirection = ref<'forward' | 'back'>('forward')
const screenKey = computed(() =>
  mode.value === 'djp'
    ? manualOpen.value
      ? `djp-manual-${manualStep.value}`
      : 'djp-card'
    : mode.value,
)

/** Partners are buyers, so partner applications are AR. */
const productKey = computed(() => {
  if (props.entry.kind === 'invoice') return props.entry.tabId
  if (props.entry.kind === 'partner') return 'sales'
  return productEntries[props.entry.productId]?.productKey ?? 'sales'
})
const tabId = computed(() => {
  if (props.entry.kind === 'invoice') return props.entry.tabId
  if (props.entry.kind === 'partner') return 'sales'
  return productEntries[props.entry.productId]?.tabId ?? 'sales'
})
const tab = computed(
  () => credorTransactionTabs.find((item) => item.id === tabId.value) ?? credorTransactionTabs[0],
)
const product = computed(() => financingProducts[productKey.value] ?? financingProducts.sales)
const showProductContext = computed(
  () => props.entry.kind === 'product' && !props.entry.fromBanner,
)
const productContextMeta = computed(() => {
  if (productKey.value === 'purchases') {
    return 'Purchase invoice financing · Pay suppliers before due date · Up to Rp5 billion'
  }
  if (productKey.value === 'short-term') {
    return 'Short-term working capital · Flexible tenor · OJK-licensed partners'
  }
  return 'Sales invoice financing · Up to Rp5 billion · Rates from 1% per month'
})
const partner = computed(() =>
  props.entry.kind === 'partner'
    ? (credorPartners.find((item) => item.id === (props.entry as { partnerId: string }).partnerId) ?? null)
    : null,
)
const selectedInvoice = computed<CredorTransaction | null>(() => {
  if (props.entry.kind === 'invoice') {
    return tab.value.rows.find((row) => row.id === (props.entry as { rowId: string }).rowId) ?? null
  }
  return null
})
const categories = computed(() => documentCategoriesFor(productKey.value))

// Document upload state
const uploadedIds = ref<string[]>([])
const uploadingId = ref<string | null>(null)
const replacedFiles = ref<Record<string, string>>({})
const replacingId = ref<string | null>(null)
const activeCategoryId = ref<string>(categories.value[0]?.id ?? 'company')
const preview = ref<{ label: string; fileName: string; trigger: HTMLElement | null } | null>(null)
const previewOpen = ref(false)

// DJP modal + manual fallback state
const djpDialogOpen = ref(false)
const djpDialogPhase = ref<'signin' | 'code' | 'progress'>('signin')
const manualOpen = ref(false)
const manualStep = ref<'verify' | 'coretax'>('verify')
const npwp = ref('')
const verifying = ref(false)
const verified = ref(false)
const manualConsent = ref(false)
const credentials = ref<CoretaxCredentials>(emptyCoretaxCredentials())

// Disbursement & submit state
const bankId = ref<string | null>(fileStage.value === 'complete' ? bankAccounts[0].id : null)
const consents = ref<string[]>([])
const submitting = ref(false)

let uploadTimer: number | undefined
let replaceTimer: number | undefined
let submitTimer: number | undefined

const isReady = (item: DocumentItem) =>
  isOnFile(item, fileStage.value) || uploadedIds.value.includes(item.id)
const fileNameFor = (item: DocumentItem) => replacedFiles.value[item.id] ?? item.fileName

const isDisbursementComplete = computed(
  () => bankId.value !== null && consents.value.length === consentItems.length,
)
const docsComplete = computed(
  () =>
    categories.value.every((cat) => cat.items.every((item) => item.optional || isReady(item))) &&
    isDisbursementComplete.value,
)
const docsStarted = computed(
  () =>
    categories.value.some((cat) => cat.items.some((item) => isReady(item))) ||
    bankId.value !== null ||
    consents.value.length > 0,
)
const totalDocSteps = computed(() => categories.value.length + 1)
const stepsDoneCount = computed(
  () =>
    categories.value.filter((cat) => cat.items.every((item) => item.optional || isReady(item)))
      .length + (isDisbursementComplete.value ? 1 : 0),
)

const canContinueManual = computed(
  () => manualStep.value === 'coretax' || (verified.value && manualConsent.value),
)

const disbursementBlocker = computed(() => {
  if (!bankId.value) return 'Choose a disbursement account'
  if (consents.value.length < consentItems.length) return 'Tick all consent boxes to continue'
  return ''
})

const initials = (name: string) =>
  name
    .split(' ')
    .filter((word) => !/^(pt|cv|ud|tb|co)$/i.test(word))
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()

watch(
  () => djp.status.value,
  (status) => {
    if (status === 'connected' && mode.value === 'djp') {
      djpDialogOpen.value = false
    }
  },
)

function resetManual() {
  manualOpen.value = false
  manualStep.value = 'verify'
  npwp.value = ''
  verifying.value = false
  verified.value = false
  manualConsent.value = false
  credentials.value = emptyCoretaxCredentials()
}

function openDocumentsFromHub() {
  const firstIncomplete = categories.value.find((cat) =>
    cat.items.some((item) => !item.optional && !isReady(item)),
  )
  activeCategoryId.value = firstIncomplete
    ? firstIncomplete.id
    : !isDisbursementComplete.value
      ? 'disbursement'
      : (categories.value[0]?.id ?? 'company')
  navDirection.value = 'forward'
  mode.value = 'documents'
}

function openDjpFromHub() {
  resetManual()
  navDirection.value = 'forward'
  mode.value = 'djp'
}

function handleBackButton() {
  navDirection.value = 'back'
  if (mode.value === 'djp' && manualOpen.value) {
    manualOpen.value = false
    return
  }
  if (mode.value === 'djp' || (mode.value === 'documents' && !directDocumentMode.value)) {
    mode.value = 'hub'
    return
  }
  goHome()
}

function openLoginDialog() {
  djpDialogPhase.value = djp.status.value === 'syncing' ? 'progress' : 'signin'
  djpDialogOpen.value = true
}

function openManual() {
  djpDialogOpen.value = false
  navDirection.value = 'forward'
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
    navDirection.value = 'forward'
    manualStep.value = 'coretax'
    return
  }
  djp.completeManual()
  navDirection.value = 'back'
  manualOpen.value = false
  mode.value = 'hub'
}

function upload(item: DocumentItem) {
  if (uploadingId.value || replacingId.value) return
  uploadingId.value = item.id
  uploadTimer = window.setTimeout(async () => {
    uploadedIds.value = [...uploadedIds.value, item.id]
    uploadingId.value = null
    await nextTick()
    const nextTarget =
      document.querySelector<HTMLElement>('.apply__upload') ??
      document.querySelector<HTMLElement>(`[aria-label="Replace ${item.label}"]`)
    nextTarget?.focus()
  }, 700)
}

function replace(item: DocumentItem) {
  if (uploadingId.value || replacingId.value) return
  replacingId.value = item.id
  replaceTimer = window.setTimeout(async () => {
    const dot = item.fileName.lastIndexOf('.')
    replacedFiles.value = {
      ...replacedFiles.value,
      [item.id]: `${item.fileName.slice(0, dot)}_rev${item.fileName.slice(dot)}`,
    }
    replacingId.value = null
    await nextTick()
    document.querySelector<HTMLElement>(`[aria-label="Replace ${item.label}"]`)?.focus()
  }, 700)
}

function view(item: DocumentItem) {
  const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
  preview.value = { label: item.label, fileName: fileNameFor(item), trigger }
  previewOpen.value = true
}

function toggleConsent(id: string, checked: boolean) {
  consents.value = checked
    ? [...consents.value, id]
    : consents.value.filter((consent) => consent !== id)
}

function submit() {
  const chosenBank = bankId.value
  if (!chosenBank || disbursementBlocker.value || submitting.value) return
  const invoice = selectedInvoice.value

  submitting.value = true
  submitTimer = window.setTimeout(() => {
    const now = new Date()
    const stamp = now.toISOString().slice(0, 10).replaceAll('-', '')
    const suffix = Math.random().toString(36).slice(2, 8).toUpperCase()
    const number = `${product.value.code}/${stamp}/${suffix}`
    const invoiceNumber = invoice?.invoiceNumber.replace('#', '') ?? ''

    submitApplication(
      {
        id: number,
        product: product.value.name,
        amount: invoice ? formatRupiah(invoice.amount) : 'Not set',
        date: now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }),
        note: invoice ? `${invoiceNumber} attached` : 'No Invoice Selected',
        noteTone: invoice ? 'default' : 'error',
        status: invoice
          ? 'In Review'
          : tab.value.itemLabel === 'bills'
            ? 'Bill needed'
            : 'Invoice needed',
        details: [
          { label: 'Invoice', value: invoice ? invoiceNumber : 'None selected' },
          { label: 'Payment Date', value: 'Still in review' },
          {
            label: 'Submission date',
            value: now.toLocaleDateString('id-ID', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            }),
          },
        ],
        source: {
          productKey: productKey.value,
          tabId: tab.value.id,
          rowId: invoice?.id,
          partnerId: partner.value?.id,
          bankId: chosenBank,
          submittedAt: now.toISOString(),
          uploadedIds: [...uploadedIds.value],
          replacedFiles: { ...replacedFiles.value },
        },
      },
      invoice ? [invoice.id] : [],
    )

    submitting.value = false
    openApplication(number, true)
    nextTick(() => document.getElementById('application-detail-title')?.focus())
  }, 900)
}

useDemoFill(() => {
  if (mode.value === 'documents') {
    if (activeCategoryId.value === 'disbursement') {
      bankId.value = bankId.value ?? bankAccounts[0].id
      consents.value = consentItems.map((item) => item.id)
      return
    }
    const activeCat = categories.value.find((cat) => cat.id === activeCategoryId.value)
    if (activeCat) {
      const ids = activeCat.items.map((item) => item.id)
      uploadedIds.value = Array.from(new Set([...uploadedIds.value, ...ids]))
    }
    return
  }

  if (mode.value === 'djp' && manualOpen.value) {
    if (manualStep.value === 'verify') {
      npwp.value = '09.456.789.0-123.000'
      verified.value = true
      manualConsent.value = true
    } else {
      credentials.value = {
        picNpwp: '8726374837261909',
        signatoryNpwp: '3174011205880001',
        signatoryName: 'Budi Santoso',
        passphrase: 'demo-passphrase',
        authenticationKey: 'ACH-DEMO-KEY-2026',
      }
    }
  }
})

onMounted(() => document.getElementById('apply-step-title')?.focus({ preventScroll: true }))

onBeforeUnmount(() => {
  window.clearTimeout(uploadTimer)
  window.clearTimeout(replaceTimer)
  window.clearTimeout(submitTimer)
})
</script>

<template>
  <div class="apply flex h-dvh w-screen flex-col overflow-hidden bg-surface text-default">
    <CredorFinancingOnboardingDialog v-model:open="onboardingOpen" />

    <header class="h-14 shrink-0 border-b border-divider bg-surface">
      <div class="mx-auto flex h-full w-full max-w-5xl items-center gap-3 px-4 sm:px-6">
        <button
          type="button"
          class="-ml-1.5 inline-flex size-8 items-center justify-center rounded-full text-default transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-40"
          :disabled="submitting"
          aria-label="Close application"
          @click="goHome()"
        >
          <img class="size-5" src="/icons/ui-actions/close.svg" alt="" aria-hidden="true" />
        </button>
        <span class="h-4.5 w-px bg-subtle" aria-hidden="true"></span>
        <span class="text-sm leading-5 font-semibold text-default">Financing Application</span>
      </div>
    </header>

    <FinancingTaskHub
      v-if="mode === 'hub'"
      :djp-status="djp.status.value"
      :docs-complete="docsComplete"
      :docs-started="docsStarted"
      :steps-done="stepsDoneCount"
      :total-steps="totalDocSteps"
      :submitting="submitting"
      @open-djp="openDjpFromHub"
      @open-documents="openDocumentsFromHub"
      @submit="submit"
      @cancel="goHome()"
    >
      <template v-if="partner || selectedInvoice || showProductContext" #context>
        <section
          class="apply__context"
          aria-label="Application context"
        >
          <div v-if="showProductContext" class="apply__context-row apply__context-row--product">
            <span class="apply__product-badge" aria-hidden="true">
              <span
                class="apply__product-icon"
                style="--mask-icon: url('/icons/business-payments/payments.svg')"
              ></span>
            </span>
            <div class="apply__context-identity">
              <span class="apply__context-eyebrow">Applying for</span>
              <span class="apply__context-name">{{ product.name }}</span>
              <span class="apply__meta">{{ productContextMeta }}</span>
            </div>
          </div>

          <div v-if="partner" class="apply__context-row">
            <Avatar :initials="partner.initials" />
            <div class="apply__context-identity">
              <span class="apply__context-name">{{ partner.name }}</span>
              <span class="apply__meta">
                Verified partner · {{ partner.transactionCount }} transactions · avg {{ partner.averageTransaction }}
              </span>
            </div>
          </div>

          <div v-if="selectedInvoice" class="apply__context-row">
            <Avatar :initials="initials(selectedInvoice.counterparty)" />
            <div class="apply__context-identity">
              <span class="apply__context-name">{{ selectedInvoice.counterparty }}</span>
              <span class="apply__meta">{{ tab.counterpartyLabel }} · {{ selectedInvoice.invoiceNumber }}</span>
            </div>
            <div class="apply__context-due">
              <span class="apply__due-note" :class="{ 'apply__due-note--overdue': selectedInvoice.overdue }">
                {{ selectedInvoice.dueNote }}
              </span>
              <span class="apply__meta">Due {{ selectedInvoice.dueDate }}</span>
            </div>
            <span class="apply__context-amount">{{ formatRupiah(selectedInvoice.amount) }}</span>
          </div>
        </section>
      </template>
    </FinancingTaskHub>

    <FinancingDocumentStep
      v-else-if="mode === 'documents'"
      v-model:active-category-id="activeCategoryId"
      :categories="categories"
      :djp-connected="isDjpConnected"
      :direct-mode="directDocumentMode"
      :bank-accounts="bankAccounts"
      :consent-items="consentItems"
      :bank-id="bankId"
      :consents="consents"
      :submitting="submitting"
      :is-ready="isReady"
      :file-name-for="fileNameFor"
      :uploading-id="uploadingId"
      :replacing-id="replacingId"
      @update:bank-id="bankId = $event"
      @toggle-consent="toggleConsent"
      @upload="upload"
      @replace="replace"
      @view="view"
      @back-to-hub="directDocumentMode ? goHome() : ((navDirection = 'back'), (mode = 'hub'))"
      @submit="submit"
    >
      <template v-if="partner || selectedInvoice || showProductContext" #context>
        <section
          class="apply__context mb-6"
          aria-label="Application context"
        >
          <div v-if="showProductContext" class="apply__context-row apply__context-row--product">
            <span class="apply__product-badge" aria-hidden="true">
              <span
                class="apply__product-icon"
                style="--mask-icon: url('/icons/business-payments/payments.svg')"
              ></span>
            </span>
            <div class="apply__context-identity">
              <span class="apply__context-eyebrow">Applying for</span>
              <span class="apply__context-name">{{ product.name }}</span>
              <span class="apply__meta">{{ productContextMeta }}</span>
            </div>
          </div>

          <div v-if="partner" class="apply__context-row">
            <Avatar :initials="partner.initials" />
            <div class="apply__context-identity">
              <span class="apply__context-name">{{ partner.name }}</span>
              <span class="apply__meta">
                Verified partner · {{ partner.transactionCount }} transactions · avg {{ partner.averageTransaction }}
              </span>
            </div>
          </div>

          <div v-if="selectedInvoice" class="apply__context-row">
            <Avatar :initials="initials(selectedInvoice.counterparty)" />
            <div class="apply__context-identity">
              <span class="apply__context-name">{{ selectedInvoice.counterparty }}</span>
              <span class="apply__meta">{{ tab.counterpartyLabel }} · {{ selectedInvoice.invoiceNumber }}</span>
            </div>
            <div class="apply__context-due">
              <span class="apply__due-note" :class="{ 'apply__due-note--overdue': selectedInvoice.overdue }">
                {{ selectedInvoice.dueNote }}
              </span>
              <span class="apply__meta">Due {{ selectedInvoice.dueDate }}</span>
            </div>
            <span class="apply__context-amount">{{ formatRupiah(selectedInvoice.amount) }}</span>
          </div>
        </section>
      </template>
    </FinancingDocumentStep>

    <main v-else class="min-h-0 flex-1 overflow-y-auto">
      <div class="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-6 sm:px-6 sm:py-8">
        <button
          type="button"
          class="apply__back"
          :disabled="submitting"
          @click="handleBackButton"
        >
          <span class="apply__back-icon" aria-hidden="true"></span>
          <span>
            {{
              mode === 'djp' && manualOpen
                ? 'Back to Connect DJP Online'
                : 'Back to Hub'
            }}
          </span>
        </button>

        <!-- Context strip when opened from a specific partner, invoice row, or financing product card -->
        <section
          v-if="partner || selectedInvoice || showProductContext"
          class="apply__context"
          aria-label="Application context"
        >
          <div v-if="showProductContext" class="apply__context-row apply__context-row--product">
            <span class="apply__product-badge" aria-hidden="true">
              <span
                class="apply__product-icon"
                style="--mask-icon: url('/icons/business-payments/payments.svg')"
              ></span>
            </span>
            <div class="apply__context-identity">
              <span class="apply__context-eyebrow">Applying for</span>
              <span class="apply__context-name">{{ product.name }}</span>
              <span class="apply__meta">{{ productContextMeta }}</span>
            </div>
          </div>

          <div v-if="partner" class="apply__context-row">
            <Avatar :initials="partner.initials" />
            <div class="apply__context-identity">
              <span class="apply__context-name">{{ partner.name }}</span>
              <span class="apply__meta">
                Verified partner · {{ partner.transactionCount }} transactions · avg {{ partner.averageTransaction }}
              </span>
            </div>
          </div>

          <div v-if="selectedInvoice" class="apply__context-row">
            <Avatar :initials="initials(selectedInvoice.counterparty)" />
            <div class="apply__context-identity">
              <span class="apply__context-name">{{ selectedInvoice.counterparty }}</span>
              <span class="apply__meta">{{ tab.counterpartyLabel }} · {{ selectedInvoice.invoiceNumber }}</span>
            </div>
            <div class="apply__context-due">
              <span class="apply__due-note" :class="{ 'apply__due-note--overdue': selectedInvoice.overdue }">
                {{ selectedInvoice.dueNote }}
              </span>
              <span class="apply__meta">Due {{ selectedInvoice.dueDate }}</span>
            </div>
            <span class="apply__context-amount">{{ formatRupiah(selectedInvoice.amount) }}</span>
          </div>
        </section>

        <Transition :name="navDirection === 'forward' ? 'slide-forward' : 'slide-back'" mode="out-in">
          <div :key="screenKey" class="apply__screen">
            <div class="apply__djp-step">
              <template v-if="manualOpen">
                <div class="apply__heading">
                  <h1 id="apply-step-title" tabindex="-1">Enter company details manually</h1>
                </div>
                <PersonalisationVerifyStep
                  v-if="manualStep === 'verify'"
                  :company="verifiedCompany"
                  :npwp="npwp"
                  :verifying="verifying"
                  :verified="verified"
                  :consent="manualConsent"
                  @update:npwp="npwp = $event"
                  @update:consent="manualConsent = $event"
                  @verify="verifyManualNpwp"
                />
                <PersonalisationCoretaxStep
                  v-else
                  :company="verifiedCompany"
                  :credentials="credentials"
                  @update:credentials="credentials = $event"
                />
                <div class="apply__step-footer">
                  <Button
                    type="button"
                    variant="outline"
                    color="neutral"
                    @click="navDirection = 'back'; manualOpen = false"
                  >
                    Back to Connect DJP
                  </Button>
                  <Button type="button" color="primary" :disabled="!canContinueManual" @click="continueManual">
                    Save &amp; Continue
                  </Button>
                </div>
              </template>

              <template v-else>
                <DjpConnectCard
                  :status="djp.status.value"
                  :done-count="djp.doneCount.value"
                  :seconds-left="djp.secondsLeft.value"
                  :connected-at="djp.connectedAt.value"
                  context="financing"
                  :manual-key="djp.manualKey.value"
                  @connect="openLoginDialog"
                  @manual="openManual"
                />
                <div v-if="djp.status.value === 'connected'" class="apply__step-footer">
                  <Button
                    type="button"
                    color="primary"
                    @click="navDirection = 'back'; mode = 'hub'"
                  >
                    Back to Hub
                  </Button>
                </div>
              </template>
            </div>
          </div>
        </Transition>
      </div>
    </main>

    <DjpLoginDialog
      v-model:open="djpDialogOpen"
      v-model:phase="djpDialogPhase"
      :done-count="djp.doneCount.value"
      :seconds-left="djp.secondsLeft.value"
      @signed-in="djp.start"
      @cancel="djp.cancel"
      @manual="openManual"
    />

    <FinancingDocumentPreview
      v-if="preview"
      v-model:open="previewOpen"
      :label="preview.label"
      :file-name="preview.fileName"
      :return-focus="preview.trigger"
    />
  </div>
</template>

<style scoped>
.apply {
  display: flex;
  height: 100%;
  min-height: 0;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  background: var(--semantic-bg-ach-color-bg-surface);
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-body), sans-serif;
}

.apply :deep(.ach-button--outlined.ach-button--color-neutral) {
  border-color: var(--component-card-border);
}

.apply__topbar {
  display: flex;
  height: 56px;
  flex-shrink: 0;
  align-items: center;
  padding: 0 var(--primitives-padding-5);
  border-bottom: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
  background: var(--semantic-bg-ach-color-bg-surface);
}

.apply__topbar-left {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-3);
}

.apply__close {
  display: inline-flex;
  width: 32px;
  height: 32px;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-sm);
  background: transparent;
  color: var(--semantic-icon-ach-color-icon-default);
  cursor: pointer;
}

.apply__close:hover:not(:disabled) {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.apply__close:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.apply__close:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 2px;
}

.apply__close img {
  width: 20px;
  height: 20px;
}

.apply__topbar-divider {
  width: 1px;
  height: 18px;
  background: var(--semantic-border-ach-color-border-default);
}

.apply__topbar-title {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
}

.apply__stage {
  display: flex;
  min-height: 0;
  flex: 1;
  justify-content: center;
  overflow-x: hidden;
  overflow-y: auto;
  padding: var(--primitives-padding-8) var(--primitives-padding-6) 0;
}

.apply__container {
  display: flex;
  width: 100%;
  min-height: 100%;
  max-width: 620px;
  flex-direction: column;
  gap: var(--primitives-padding-4);
}

.apply__back {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: var(--primitives-padding-1);
  padding: var(--primitives-padding-1) 0;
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

.apply__back:hover:not(:disabled) {
  color: var(--semantic-text-ach-color-text-default);
}

.apply__back:disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

.apply__back:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: var(--primitives-border-width-2);
}

.apply__back-icon {
  width: 16px;
  height: 16px;
  background: currentColor;
  mask: url('/icons/ui-actions/arrow-back.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/arrow-back.svg') center / contain no-repeat;
}

.apply__context {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-lg);
  background: var(--component-card-background);
}

.apply__context-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  align-items: center;
  gap: var(--primitives-padding-3);
}

.apply__context-row--product {
  grid-template-columns: auto minmax(0, 1fr);
}

.apply__product-badge {
  display: grid;
  width: 40px;
  height: 40px;
  flex-shrink: 0;
  place-items: center;
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-info-ach-color-bg-info-surface);
  color: var(--semantic-icon-info-ach-color-icon-info);
}

.apply__product-icon {
  display: block;
  width: 20px;
  height: 20px;
  background: currentColor;
  mask: var(--mask-icon) center / contain no-repeat;
  -webkit-mask: var(--mask-icon) center / contain no-repeat;
}

.apply__context-eyebrow {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-xs);
}

.apply__context-identity,
.apply__context-due {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.apply__context-name {
  overflow: hidden;
  font-size: var(--primitives-font-sizes-md);
  font-weight: 500;
  line-height: var(--primitives-line-heights-md);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.apply__meta {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.apply__due-note {
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 500;
  line-height: var(--primitives-line-heights-sm);
  white-space: nowrap;
}

.apply__due-note--overdue {
  color: var(--semantic-text-error-ach-color-text-error);
}

.apply__context-amount {
  font-size: var(--primitives-font-sizes-md);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: var(--primitives-line-heights-md);
  text-align: right;
  white-space: nowrap;
}

.apply__djp-step,
.apply__disbursement {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
}

.apply__heading {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.apply__heading h1 {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-2xl);
  font-weight: 700;
  line-height: var(--primitives-line-heights-2xl);
}

.apply__step-intro {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.apply__sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.apply__banks {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  margin: 0;
  padding: 0;
  border: 0;
}

.apply__bank {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-lg);
  background: var(--component-card-background);
  cursor: pointer;
}

.apply__bank:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.apply__bank-header {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.apply__bank-name {
  font-size: var(--primitives-font-sizes-md);
  font-weight: 600;
  line-height: var(--primitives-line-heights-md);
}

.apply__bank-facts {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
  margin: 0;
  padding-left: calc(16px + var(--primitives-padding-2));
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.apply__bank-facts div {
  display: flex;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
}

.apply__bank-facts dt {
  color: var(--semantic-text-ach-color-text-secondary);
}

.apply__bank-facts dd {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-variant-numeric: tabular-nums;
}

.apply__fine-print {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.apply__consents {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
}

.apply__step-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
  padding-top: var(--primitives-padding-4);
  border-top: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
}

.apply__blocker {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.apply__step-actions {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-3);
  margin-left: auto;
}

.apply__screen {
  display: flex;
  flex: 1;
  flex-direction: column;
}

.slide-forward-enter-active,
.slide-forward-leave-active,
.slide-back-enter-active,
.slide-back-leave-active {
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease;
}

.slide-forward-enter-from {
  opacity: 0;
  transform: translateX(24px);
}

.slide-forward-leave-to {
  opacity: 0;
  transform: translateX(-24px);
}

.slide-back-enter-from {
  opacity: 0;
  transform: translateX(-24px);
}

.slide-back-leave-to {
  opacity: 0;
  transform: translateX(24px);
}

@media (prefers-reduced-motion: reduce) {
  .slide-forward-enter-active,
  .slide-forward-leave-active,
  .slide-back-enter-active,
  .slide-back-leave-active {
    transition: none;
  }
}
</style>
