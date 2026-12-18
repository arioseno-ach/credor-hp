<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useSnackbar } from '@/composables/useSnackbar'
import { cn } from '@/lib/utils'
import type {
  BankAccount,
  DocumentCategory,
  DocumentItem,
} from '@/components/credor/financing-submit/requirements'
import { verifiedCompany } from '@/components/credor/personalisation'
import FinancingDocGroupSheet, { type DocStepSummary } from './FinancingDocGroupSheet.vue'
import FinancingUploadRow from './FinancingUploadRow.vue'

const props = defineProps<{
  categories: DocumentCategory[]
  activeCategoryId: string
  djpConnected: boolean
  directMode?: boolean
  bankAccounts: BankAccount[]
  consentItems: readonly { id: string; label: string }[]
  bankId: string | null
  consents: string[]
  submitting?: boolean
  isReady: (item: DocumentItem) => boolean
  fileNameFor: (item: DocumentItem) => string
  uploadingId: string | null
  replacingId: string | null
}>()

const emit = defineEmits<{
  'update:activeCategoryId': [id: string]
  'update:bankId': [id: string]
  toggleConsent: [id: string, checked: boolean]
  upload: [item: DocumentItem]
  replace: [item: DocumentItem]
  view: [item: DocumentItem]
  backToHub: []
  submit: []
}>()

const groupsOpen = ref(false)
const showError = ref(false)
const stepDirection = ref<'forward' | 'back'>('forward')
const expandedReviewGroups = ref<string[]>([])
const { show: showSnackbar } = useSnackbar()

function inviteColleague() {
  showSnackbar({
    variant: 'success',
    title: 'Invite link copied',
    description: 'Share the link with a colleague so they can help upload documents.',
  })
}

function chatWithCredor() {
  showSnackbar({
    variant: 'neutral',
    title: 'Chat with Credor',
    description: 'Our Credor team is ready to help with your financing documents.',
  })
}

function setupMeeting() {
  showSnackbar({
    variant: 'neutral',
    title: 'Setup meeting',
    description: 'Schedule a short walkthrough call with our Credor onboarding team.',
  })
}

const isDisbursementComplete = computed(
  () => props.bankId !== null && props.consents.length === props.consentItems.length,
)

const categoryReviewList = computed(() =>
  props.categories.map((category) => {
    const missingRequired = category.items.filter(
      (item) => !item.optional && !props.isReady(item),
    ).length
    const readyCount = category.items.filter((item) => props.isReady(item)).length
    return {
      category,
      readyCount,
      total: category.items.length,
      missingRequired,
      complete: missingRequired === 0,
    }
  }),
)

const missingDocsCount = computed(() =>
  categoryReviewList.value.reduce((sum, entry) => sum + entry.missingRequired, 0),
)

const missingDisbursementCount = computed(
  () => (props.bankId ? 0 : 1) + Math.max(0, props.consentItems.length - props.consents.length),
)

const totalMissingCount = computed(() => missingDocsCount.value + missingDisbursementCount.value)
const allRequirementsComplete = computed(() => totalMissingCount.value === 0)

const selectedBankAccount = computed(
  () => props.bankAccounts.find((account) => account.id === props.bankId) ?? null,
)

const stepSummaries = computed<DocStepSummary[]>(() => [
  ...categoryReviewList.value.map((entry) => ({
    id: entry.category.id,
    label: entry.category.label,
    readyCount: entry.readyCount,
    total: entry.total,
    complete: entry.complete,
  })),
  {
    id: 'disbursement',
    label: 'Disbursement account',
    readyCount: 0,
    total: 0,
    complete: isDisbursementComplete.value,
  },
  {
    id: 'review',
    label: 'Review documents',
    readyCount: 0,
    total: 0,
    complete: allRequirementsComplete.value,
  },
])

const activeIndex = computed(() =>
  Math.max(
    0,
    stepSummaries.value.findIndex((item) => item.id === props.activeCategoryId),
  ),
)
const activeStep = computed(() => stepSummaries.value[activeIndex.value] ?? stepSummaries.value[0])
const activeCategory = computed(
  () => props.categories.find((cat) => cat.id === activeStep.value.id) ?? null,
)
const isDisbursementStep = computed(() => activeStep.value.id === 'disbursement')
const isReviewStep = computed(() => activeStep.value.id === 'review')
const activeComplete = computed(() => activeStep.value.complete)
const allComplete = computed(() => allRequirementsComplete.value)

const overallProgress = computed(() => {
  const requiredDocs = props.categories.flatMap((cat) =>
    cat.items.filter((item) => !item.optional),
  )
  // Include bank account + each consent item in overall progress
  const totalItems = requiredDocs.length + 1 + props.consentItems.length
  if (!totalItems) return 100
  const readyDocs = requiredDocs.filter((item) => props.isReady(item)).length
  const readyDisbursement = (props.bankId ? 1 : 0) + props.consents.length
  return Math.round(((readyDocs + readyDisbursement) / totalItems) * 100)
})

const disbursementError = computed(() => {
  if (!props.bankId) return 'Choose a disbursement account to continue.'
  if (props.consents.length < props.consentItems.length) return 'Tick all consent boxes to continue.'
  return ''
})

const ringLength = 2 * Math.PI * 20

watch(
  () => activeIndex.value,
  (next, prev) => {
    showError.value = false
    stepDirection.value = next >= prev ? 'forward' : 'back'
    if (stepSummaries.value[next]?.id === 'review') {
      const incompleteIds = categoryReviewList.value
        .filter((entry) => !entry.complete)
        .map((entry) => entry.category.id)
      expandedReviewGroups.value = incompleteIds.length
        ? incompleteIds
        : props.categories.length
          ? [props.categories[0].id]
          : []
    }
  },
)

function advance(validateCurrent: boolean) {
  if (validateCurrent && !isReviewStep.value && !activeComplete.value) {
    showError.value = true
    return
  }
  showError.value = false

  // Always allow stepping forward through every step up to Review documents.
  if (activeIndex.value < stepSummaries.value.length - 1) {
    emit('update:activeCategoryId', stepSummaries.value[activeIndex.value + 1].id)
    return
  }

  // On Review documents (last step):
  if (props.directMode) {
    if (!allComplete.value) {
      showError.value = true
      return
    }
    emit('submit')
  } else {
    emit('backToHub')
  }
}
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <main class="min-h-0 flex-1 overflow-y-auto">
      <div class="mx-auto grid w-full max-w-5xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-5 lg:gap-8">
        <!-- Left Column: Sticky Step Navigation -->
        <aside class="hidden lg:col-span-1 lg:col-start-1 lg:row-start-1 lg:block" aria-label="Document steps">
          <nav class="sticky top-6 relative border-l-2 border-divider">
            <span
              class="pointer-events-none absolute -left-0.5 top-1 h-7 w-0.5 bg-primary transition-transform duration-200"
              :style="{ transform: `translateY(${activeIndex * 36}px)` }"
              aria-hidden="true"
            />
            <ul class="m-0 flex list-none flex-col p-0">
              <li v-for="step in stepSummaries" :key="step.id">
                <button
                  type="button"
                  :class="
                    cn(
                      'flex h-9 w-full items-center gap-2 pl-3 text-left text-xs leading-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
                      step.id === activeStep.id
                        ? 'font-semibold text-default'
                        : 'font-normal text-secondary hover:text-default',
                    )
                  "
                  :aria-current="step.id === activeStep.id ? 'step' : undefined"
                  @click="emit('update:activeCategoryId', step.id)"
                >
                  <span
                    class="doc-step__mask-icon size-4 shrink-0"
                    :class="step.complete ? 'text-icon-success' : 'text-secondary'"
                    :style="{
                      '--mask-icon': step.complete
                        ? `url('/icons/ui-actions/check-circle.svg')`
                        : `url('/icons/ui-actions/circle-dashed.svg')`,
                    }"
                    aria-hidden="true"
                  />
                  <span class="truncate">{{ step.label }}</span>
                </button>
              </li>
            </ul>
          </nav>
        </aside>

        <!-- Center Column: Header + Form/Documents -->
        <div class="min-w-0 lg:col-span-3 lg:col-start-2 lg:row-start-1">
          <slot name="context" />

          <button
            v-if="!directMode"
            type="button"
            class="mb-4 inline-flex items-center gap-1 rounded-xs py-1 text-sm leading-5 font-medium text-secondary transition-colors hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            :disabled="submitting"
            @click="emit('backToHub')"
          >
            <span
              class="doc-step__mask-icon size-4"
              style="--mask-icon: url('/icons/ui-actions/arrow-back.svg')"
              aria-hidden="true"
            />
            <span>Back to Hub</span>
          </button>

          <div class="flex items-center justify-between gap-3">
            <div class="flex min-w-0 flex-1 flex-col gap-1">
              <p class="m-0 text-xs leading-4 font-medium text-secondary">Financing documents</p>
              <h1 id="apply-step-title" tabindex="-1" class="m-0 text-xl leading-7 font-semibold text-default">
                <button
                  type="button"
                  class="-mx-1 inline-flex items-center gap-1 rounded-sm p-1 text-left text-xl leading-7 font-semibold text-default hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-brand lg:hidden"
                  aria-haspopup="dialog"
                  @click="groupsOpen = true"
                >
                  <span>{{ activeStep.label }}</span>
                  <span
                    class="doc-step__mask-icon size-5 text-secondary"
                    style="--mask-icon: url('/icons/ui-actions/expand-more.svg')"
                    aria-hidden="true"
                  />
                </button>
                <span class="hidden lg:inline">{{ activeStep.label }}</span>
              </h1>
            </div>

            <div class="doc-step__ring-wrap" :aria-label="`Overall documents ${overallProgress}% complete`">
              <svg class="doc-step__ring" viewBox="0 0 44 44" aria-hidden="true">
                <circle class="doc-step__ring-track" cx="22" cy="22" r="20" />
                <circle
                  class="doc-step__ring-value"
                  cx="22"
                  cy="22"
                  r="20"
                  :stroke-dasharray="ringLength"
                  :stroke-dashoffset="ringLength * (1 - overallProgress / 100)"
                />
              </svg>
              <span class="doc-step__ring-label">{{ overallProgress }}%</span>
            </div>
          </div>

          <div class="-mx-1 mt-6 overflow-x-hidden px-1">
            <Transition :name="stepDirection === 'forward' ? 'step-forward' : 'step-back'" mode="out-in">
              <div :key="activeStep.id" class="flex flex-col gap-4">
                <template v-if="isReviewStep">
                  <div
                    v-if="totalMissingCount > 0"
                    role="status"
                    class="doc-step__review-banner doc-step__review-banner--warning"
                  >
                    {{ totalMissingCount }}
                    {{ totalMissingCount === 1 ? 'required item needs' : 'required items need' }}
                    attention. You can upload or edit documents directly below.
                  </div>

                  <div
                    v-else
                    role="status"
                    class="doc-step__review-banner doc-step__review-banner--success"
                  >
                    All required documents and disbursement details are ready.
                  </div>

                  <Accordion
                    v-model="expandedReviewGroups"
                    type="multiple"
                    class="flex flex-col gap-4"
                    aria-label="Review documents by category"
                  >
                    <AccordionItem
                      v-for="entry in categoryReviewList"
                      :key="entry.category.id"
                      :value="entry.category.id"
                    >
                      <AccordionTrigger>
                        <span class="doc-step__acc-head">
                          <span class="doc-step__acc-title">{{ entry.category.label }}</span>
                          <span class="doc-step__acc-meta">
                            <template v-if="entry.missingRequired > 0">
                              {{ entry.missingRequired }}
                              {{ entry.missingRequired === 1 ? 'required document missing' : 'required documents missing' }}
                            </template>
                            <template v-else>
                              {{ entry.readyCount }}/{{ entry.total }} documents ready
                            </template>
                          </span>
                        </span>
                        <span
                          v-if="entry.complete"
                          class="doc-step__mask-icon doc-step__acc-done-icon"
                          style="--mask-icon: url('/icons/ui-actions/check-circle.svg')"
                          aria-hidden="true"
                        ></span>
                        <span v-else class="doc-step__acc-missing-dot" aria-hidden="true"></span>
                      </AccordionTrigger>

                      <AccordionContent>
                        <ul class="m-0 flex list-none flex-col divide-y divide-divider rounded-lg border border-subtle bg-surface px-4 py-1">
                          <FinancingUploadRow
                            v-for="item in entry.category.items"
                            :key="item.id"
                            :item="item"
                            :ready="isReady(item)"
                            :uploading="uploadingId === item.id"
                            :replacing="replacingId === item.id"
                            :busy="uploadingId !== null || replacingId !== null"
                            :file-name="fileNameFor(item)"
                            @upload="emit('upload', item)"
                            @replace="emit('replace', item)"
                            @view="emit('view', item)"
                          />
                        </ul>
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>

                  <div class="flex items-center justify-between gap-4 rounded-lg border border-subtle bg-surface-secondary p-4">
                    <div class="doc-step__review-disbursement-copy">
                      <p class="doc-step__acc-title">Disbursement account &amp; consents</p>
                      <p class="doc-step__acc-meta">
                        <template v-if="isDisbursementComplete && selectedBankAccount">
                          Bank {{ selectedBankAccount.bank }} · {{ selectedBankAccount.number }} · All consents confirmed
                        </template>
                        <template v-else-if="!selectedBankAccount">
                          No disbursement account selected yet
                        </template>
                        <template v-else>
                          Bank {{ selectedBankAccount.bank }} selected ·
                          {{ consentItems.length - consents.length }} consent box remaining
                        </template>
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      color="neutral"
                      size="small"
                      @click="emit('update:activeCategoryId', 'disbursement')"
                    >
                      {{ isDisbursementComplete ? 'Edit' : 'Complete' }}
                    </Button>
                  </div>
                </template>

                <template v-else-if="isDisbursementStep">
                  <p class="m-0 text-sm leading-5 text-secondary">
                    Choose where approved financing funds will be disbursed and confirm the required consents.
                  </p>

                  <fieldset class="m-0 flex flex-col gap-3 border-0 p-0">
                    <legend class="doc-step__sr-only">Disbursement account</legend>
                    <label
                      v-for="account in bankAccounts"
                      :key="account.id"
                      :class="
                        cn(
                          'flex min-h-14 cursor-pointer flex-col gap-2 rounded-xl border px-4 py-3 transition-colors',
                          bankId === account.id
                            ? 'border-brand bg-info-surface-subtle'
                            : 'border-subtle bg-surface hover:bg-surface-hover',
                        )
                      "
                    >
                      <span class="doc-step__bank-header">
                        <input
                          type="radio"
                          name="apply-bank"
                          :checked="bankId === account.id"
                          @change="emit('update:bankId', account.id)"
                        />
                        <span class="doc-step__bank-name">Bank {{ account.bank }}</span>
                      </span>
                      <dl class="doc-step__bank-facts">
                        <div><dt>Account holder</dt><dd>{{ account.holder }}</dd></div>
                        <div><dt>Account number</dt><dd>{{ account.number }}</dd></div>
                        <div><dt>Bank reconciliation</dt><dd>{{ account.note }}</dd></div>
                      </dl>
                    </label>
                  </fieldset>

                  <p class="m-0 text-xs leading-4 text-secondary">
                    Financing partners are licensed and supervised by OJK. You review and accept a lender
                    offer before any funds are disbursed.
                  </p>

                  <div class="flex flex-col gap-3">
                    <Checkbox
                      v-for="item in consentItems"
                      :key="item.id"
                      :model-value="consents.includes(item.id)"
                      :label="item.label"
                      @update:model-value="emit('toggleConsent', item.id, $event)"
                    />
                  </div>
                </template>

                <template v-else-if="activeCategory">
                  <section :aria-label="`Documents in ${activeCategory.label}`">
                    <ul class="m-0 flex list-none flex-col divide-y divide-divider p-0">
                      <FinancingUploadRow
                        v-for="item in activeCategory.items"
                        :key="item.id"
                        :item="item"
                        :ready="isReady(item)"
                        :uploading="uploadingId === item.id"
                        :replacing="replacingId === item.id"
                        :busy="uploadingId !== null || replacingId !== null"
                        :file-name="fileNameFor(item)"
                        @upload="emit('upload', item)"
                        @replace="emit('replace', item)"
                        @view="emit('view', item)"
                      />
                    </ul>
                  </section>

                  <div
                    v-if="activeCategory.id === 'company' && djpConnected"
                    class="mt-4 flex flex-col gap-2 rounded-xl border border-subtle bg-surface-secondary px-4 py-3"
                  >
                    <p class="doc-step__verified">
                      <span
                        class="doc-step__mask-icon doc-step__verified-icon"
                        style="--mask-icon: url('/icons/ui-actions/check-circle.svg')"
                        aria-hidden="true"
                      ></span>
                      <span>DJP Online connected · {{ verifiedCompany.name }}</span>
                    </p>
                    <dl class="doc-step__facts">
                      <div><dt>NPWP</dt><dd>{{ verifiedCompany.npwp }}</dd></div>
                      <div><dt>NITKU</dt><dd>{{ verifiedCompany.nitku }}</dd></div>
                    </dl>
                  </div>
                </template>
              </div>
            </Transition>
          </div>
        </div>

        <!-- Right Column: Help & Support -->
        <aside
          class="mt-6 border-t border-divider pt-6 lg:col-span-1 lg:col-start-5 lg:row-start-1 lg:mt-0 lg:self-start lg:border-0 lg:pt-0"
          aria-label="Help and support"
        >
          <div class="lg:sticky lg:top-6">
            <h2 class="mb-3 text-xs leading-4 font-medium text-secondary">
              Need help with documents?
            </h2>
            <div class="-mx-2 flex flex-col gap-3">
              <Button
                type="button"
                variant="ghost"
                size="small"
                class="justify-start px-2 text-xs leading-4 text-default"
                @click="setupMeeting"
              >
                <template #leadingIcon>
                  <span
                    class="doc-step__mask-icon size-4 text-secondary"
                    style="--mask-icon: url('/icons/common-actions/event.svg')"
                    aria-hidden="true"
                  />
                </template>
                Book a call
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="small"
                class="justify-start px-2 text-xs leading-4 text-default"
                @click="chatWithCredor"
              >
                <template #leadingIcon>
                  <span
                    class="doc-step__mask-icon size-4 text-secondary"
                    style="--mask-icon: url('/icons/communications/chat.svg')"
                    aria-hidden="true"
                  />
                </template>
                Chat with Credor
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="small"
                class="justify-start px-2 text-xs leading-4 text-default"
                @click="inviteColleague"
              >
                <template #leadingIcon>
                  <span
                    class="doc-step__mask-icon size-4 text-secondary"
                    style="--mask-icon: url('/icons/social/group-add.svg')"
                    aria-hidden="true"
                  />
                </template>
                Ask a colleague
              </Button>
            </div>
          </div>
        </aside>
      </div>
    </main>

    <!-- Sticky Footer -->
    <footer class="shrink-0 border-t border-divider bg-surface">
      <div class="mx-auto grid w-full max-w-5xl grid-cols-1 items-center gap-6 px-4 py-3.5 sm:px-6 lg:grid-cols-5 lg:gap-8">
        <p
          v-if="showError && !activeComplete"
          role="alert"
          class="m-0 text-sm leading-5 text-error lg:col-span-3 lg:col-start-2"
        >
          {{
            isReviewStep
              ? 'Complete the missing required items above before submitting.'
              : isDisbursementStep
                ? disbursementError
                : 'Upload the required documents in this step, or choose Skip for now to continue with another step.'
          }}
        </p>

        <div class="flex items-center justify-end gap-3 lg:col-span-3 lg:col-start-2">
          <Button
            v-if="!isReviewStep && !activeComplete"
            type="button"
            variant="outline"
            color="neutral"
            :disabled="submitting"
            @click="advance(false)"
          >
            Skip for now
          </Button>
          <Button
            type="button"
            color="primary"
            :disabled="submitting || (directMode && isReviewStep && !allComplete)"
            :aria-busy="submitting"
            @click="advance(true)"
          >
            {{
              isReviewStep
                ? directMode
                  ? submitting
                    ? 'Submitting…'
                    : 'Submit documents'
                  : 'Back to Hub'
                : 'Continue'
            }}
          </Button>
        </div>
      </div>
    </footer>

    <FinancingDocGroupSheet
      v-model:open="groupsOpen"
      :steps="stepSummaries"
      :active-step-id="activeStep.id"
      @select="(id) => emit('update:activeCategoryId', id)"
    />
  </div>
</template>

<style scoped>
.doc-step {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--primitives-padding-4);
}

.doc-step__header {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-3);
}

.doc-step__title-wrap {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.doc-step__product {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.doc-step__heading {
  margin: 0;
}

.doc-step__group-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-1);
  margin: 0 calc(-1 * var(--primitives-padding-1));
  padding: var(--primitives-padding-1);
  border: 0;
  border-radius: var(--primitives-border-radius-sm);
  background: transparent;
  color: var(--semantic-text-ach-color-text-default);
  cursor: pointer;
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-xl);
  font-weight: 700;
  line-height: var(--primitives-line-heights-xl);
  text-align: left;
}

.doc-step__group-btn:hover {
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.doc-step__group-btn:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 2px;
}

.doc-step__chevron {
  display: block;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  background: var(--semantic-icon-ach-color-icon-secondary);
  mask: var(--mask-icon) center / contain no-repeat;
  -webkit-mask: var(--mask-icon) center / contain no-repeat;
}

.doc-step__ring-wrap {
  position: relative;
  display: flex;
  width: 44px;
  height: 44px;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
}

.doc-step__ring {
  width: 44px;
  height: 44px;
  transform: rotate(-90deg);
}

.doc-step__ring-track,
.doc-step__ring-value {
  fill: none;
  stroke-width: 4;
}

.doc-step__ring-track {
  stroke: var(--semantic-border-ach-color-border-default);
}

.doc-step__ring-value {
  stroke: var(--semantic-brand-ach-color-brand-default);
  stroke-linecap: round;
  transition: stroke-dashoffset var(--semantic-motion-duration-base) ease;
}

.doc-step__ring-label {
  position: absolute;
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.doc-step__intro {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.doc-step__sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.doc-step__banks {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  margin: 0;
  padding: 0;
  border: 0;
}

.doc-step__bank {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-lg);
  background: var(--component-card-background);
  cursor: pointer;
}

.doc-step__bank:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.doc-step__bank-header {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.doc-step__bank-name {
  font-size: var(--primitives-font-sizes-md);
  font-weight: 600;
  line-height: var(--primitives-line-heights-md);
}

.doc-step__bank-facts {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
  margin: 0;
  padding-left: calc(16px + var(--primitives-padding-2));
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.doc-step__bank-facts div {
  display: flex;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
}

.doc-step__bank-facts dt {
  color: var(--semantic-text-ach-color-text-secondary);
}

.doc-step__bank-facts dd {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-variant-numeric: tabular-nums;
}

.doc-step__fine-print {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.doc-step__consents {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
}

.doc-step__company-box {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.doc-step__verified {
  display: flex;
  margin: 0;
  align-items: center;
  gap: var(--primitives-padding-1);
  color: var(--semantic-text-success-ach-color-text-success);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
}

.doc-step__mask-icon {
  display: block;
  flex-shrink: 0;
  background: currentColor;
  mask: var(--mask-icon) center / contain no-repeat;
  -webkit-mask: var(--mask-icon) center / contain no-repeat;
}

.doc-step__verified-icon {
  width: 16px;
  height: 16px;
}

.doc-step__facts {
  display: flex;
  flex-wrap: wrap;
  gap: var(--primitives-padding-2) var(--primitives-padding-6);
  margin: 0;
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.doc-step__facts div {
  display: flex;
  gap: var(--primitives-padding-2);
}

.doc-step__facts dt {
  color: var(--semantic-text-ach-color-text-secondary);
}

.doc-step__facts dd {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-variant-numeric: tabular-nums;
}

.doc-step__parallel-note {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.doc-step__list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.doc-step__list :deep(.upload-row + .upload-row) {
  border-top: var(--primitives-border-width-default) solid var(--component-card-border);
}

.doc-step__actions {
  position: sticky;
  bottom: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  margin-top: auto;
  margin-inline: calc(50% - 50vw);
  padding: var(--primitives-padding-4) max(var(--primitives-padding-6), calc(50vw - 50%))
    var(--primitives-padding-5);
  border-top: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
  background: var(--semantic-bg-ach-color-bg-surface);
}

.doc-step__error {
  margin: 0;
  color: var(--semantic-text-error-ach-color-text-error);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.doc-step__buttons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
}

.doc-step__help-actions {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-1);
  margin-left: calc(-1 * var(--primitives-padding-2));
}

.doc-step__help-btn {
  display: inline-flex;
  width: 36px;
  height: 36px;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-sm);
  background: transparent;
  color: var(--semantic-icon-ach-color-icon-secondary);
  cursor: pointer;
}

.doc-step__help-btn:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
  color: var(--semantic-text-ach-color-text-default);
}

.doc-step__help-btn:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 2px;
}

.doc-step__help-icon {
  width: 18px;
  height: 18px;
}

.doc-step__help-icon--wide {
  width: 21px;
  height: 21px;
}

.doc-step__right-actions {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.doc-step__body {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
}

.doc-step__review-banner {
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  border-radius: var(--primitives-border-radius-md);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.doc-step__review-banner--warning {
  border: var(--primitives-border-width-default) solid var(--semantic-border-warning-ach-color-border-warning);
  background: var(--semantic-bg-warning-ach-color-bg-warning-surface);
  color: var(--semantic-text-warning-ach-color-text-warning);
}

.doc-step__review-banner--success {
  border: var(--primitives-border-width-default) solid var(--semantic-border-success-ach-color-border-success);
  background: var(--semantic-bg-success-ach-color-bg-success-surface);
  color: var(--semantic-text-success-ach-color-text-success);
  font-weight: 600;
}

.doc-step__review-accordion {
  display: flex;
  flex-direction: column;
}

.doc-step__acc-head {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  text-align: left;
}

.doc-step__acc-title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
}

.doc-step__acc-meta {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-variant-numeric: tabular-nums;
  line-height: var(--primitives-line-heights-xs);
}

.doc-step__acc-done-icon {
  width: 18px;
  height: 18px;
  margin-left: var(--primitives-padding-3);
  color: var(--semantic-icon-success-ach-color-icon-success);
}

.doc-step__acc-missing-dot {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
  margin-left: var(--primitives-padding-3);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-text-error-ach-color-text-error);
}

.doc-step__review-list {
  padding: 0 var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--component-card-background);
}

.doc-step__review-disbursement {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.doc-step__review-disbursement-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}

.step-forward-enter-active,
.step-forward-leave-active,
.step-back-enter-active,
.step-back-leave-active {
  transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 160ms ease;
}

.step-forward-enter-from {
  opacity: 0;
  transform: translateX(20px);
}

.step-forward-leave-to {
  opacity: 0;
  transform: translateX(-20px);
}

.step-back-enter-from {
  opacity: 0;
  transform: translateX(-20px);
}

.step-back-leave-to {
  opacity: 0;
  transform: translateX(20px);
}

@media (prefers-reduced-motion: reduce) {
  .step-forward-enter-active,
  .step-forward-leave-active,
  .step-back-enter-active,
  .step-back-leave-active {
    transition: none;
  }
}
</style>
