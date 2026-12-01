<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { Button } from '@/components/ui/button'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { consentLink } from '@/composables/useAppView'
import { usePartnerAccess } from '@/composables/usePartnerAccess'
import RiskEmailChipsInput from './RiskEmailChipsInput.vue'
import { ACCESS_DAYS, formatNpwp, type PartnerScore } from './partner-access'

const props = defineProps<{
  partner: PartnerScore
  justCreated?: boolean
}>()

const emits = defineEmits<{
  close: []
}>()

const { copyConsentLink, sendRequestEmails } = usePartnerAccess()

const emails = ref<string[]>([])
const emailDraft = ref('')
const copiedJustNow = ref(false)
const sending = ref(false)
const emailInputRef = ref<InstanceType<typeof RiskEmailChipsInput> | null>(null)

let sendTimer: number | undefined
let copyTimer: number | undefined

const shareUrl = computed(() => consentLink(props.partner.id))
const hasRecipientInput = computed(() => emails.value.length > 0 || emailDraft.value.trim().length > 0)

async function copyStayOpen() {
  if (sending.value) return
  const ok = await copyConsentLink(props.partner.id, false)
  if (ok) {
    copiedJustNow.value = true
    window.clearTimeout(copyTimer)
    copyTimer = window.setTimeout(() => {
      copiedJustNow.value = false
    }, 2000)
  }
}

async function copyAndClose() {
  if (sending.value) return
  const ok = await copyConsentLink(props.partner.id, false)
  if (ok) emits('close')
}

function sendViaEmail() {
  if (sending.value) return
  const valid = emailInputRef.value?.commitDraft() ?? true
  if (!valid) {
    emailInputRef.value?.focusInput()
    return
  }
  if (!emails.value.length) return

  const recipients = [...emails.value]
  sending.value = true
  sendTimer = window.setTimeout(() => {
    sending.value = false
    sendRequestEmails(props.partner.id, recipients)
    emits('close')
  }, 600)
}

onBeforeUnmount(() => {
  window.clearTimeout(sendTimer)
  window.clearTimeout(copyTimer)
})
</script>

<template>
  <div class="gshare">
    <header class="gshare__header">
      <div class="gshare__titles">
        <p v-if="justCreated" class="gshare__created">
          <span class="gshare__created-icon" aria-hidden="true"></span>
          Link created<template v-if="partner.consentCode"> · Code {{ partner.consentCode }}</template>
        </p>
        <DialogTitle class="gshare__title">
          {{ justCreated ? 'Consent link created' : `Share request with ${partner.name}` }}
        </DialogTitle>
        <DialogDescription class="gshare__subtitle">
          Copy the consent link to send to {{ partner.name }}, or enter their email addresses below to send via email.
        </DialogDescription>
      </div>
      <button
        type="button"
        class="gshare__close"
        aria-label="Close"
        :disabled="sending"
        @click="emits('close')"
      >
        <img src="/icons/ui-actions/close.svg" alt="" aria-hidden="true">
      </button>
    </header>

    <div class="gshare__body">
      <section class="gshare-access" aria-labelledby="gshare-access-heading">
        <h3 id="gshare-access-heading" class="gshare-access__heading">Consent link</h3>
        <div class="gshare-access__card">
          <div class="gshare-access__row">
            <span class="gshare-access__badge" aria-hidden="true">
              <span class="gshare-access__badge-icon"></span>
            </span>
            <div class="gshare-access__info">
              <p class="gshare-access__title">Anyone at {{ partner.name }} with the link</p>
              <p class="gshare-access__desc">
                Can verify NPWP {{ formatNpwp(partner.npwp) }} by connecting their DJP Online account to share their report for
                {{ ACCESS_DAYS }} days.
              </p>
            </div>
          </div>

          <div class="gshare-access__url-row">
            <span class="gshare-access__url">{{ shareUrl }}</span>
            <button
              type="button"
              class="gshare-access__inline-copy"
              :aria-label="copiedJustNow ? 'Link copied' : 'Copy consent link'"
              :disabled="sending"
              @click="copyStayOpen"
            >
              <span
                class="gshare__btn-icon"
                :class="copiedJustNow ? 'gshare__btn-icon--check' : 'gshare__btn-icon--copy'"
                aria-hidden="true"
              ></span>
              <span>{{ copiedJustNow ? 'Copied' : 'Copy' }}</span>
            </button>
          </div>
        </div>
      </section>

      <RiskEmailChipsInput
        id="share-panel-emails"
        ref="emailInputRef"
        v-model="emails"
        v-model:draft="emailDraft"
        :suggested-email="partner.email"
        :sent-emails="partner.sentEmails ?? []"
        :disabled="sending"
      />
    </div>

    <!-- When emails are entered: Copy link stays available on the left, and Send via email is the main CTA.
         When no emails are entered: Copy link IS the main primary CTA on the right. -->
    <footer class="gshare__footer" :class="{ 'gshare__footer--split': hasRecipientInput }">
      <template v-if="hasRecipientInput">
        <Button
          variant="outline"
          color="neutral"
          type="button"
          :disabled="sending"
          @click="copyStayOpen"
        >
          <template #leadingIcon>
            <span
              class="gshare__btn-icon"
              :class="copiedJustNow ? 'gshare__btn-icon--check' : 'gshare__btn-icon--link'"
              aria-hidden="true"
            ></span>
          </template>
          {{ copiedJustNow ? 'Link copied' : 'Copy link' }}
        </Button>

        <div class="gshare__right">
          <Button variant="ghost" color="neutral" type="button" :disabled="sending" @click="emits('close')">
            Close
          </Button>
          <Button type="button" :disabled="sending" :aria-busy="sending" @click="sendViaEmail">
            {{
              sending
                ? 'Sending…'
                : `Send via email${emails.length > 1 ? ` (${emails.length})` : ''}`
            }}
          </Button>
        </div>
      </template>

      <template v-else>
        <Button variant="outline" color="neutral" type="button" @click="emits('close')">
          Close
        </Button>
        <Button type="button" @click="copyAndClose">
          <template #leadingIcon>
            <span class="gshare__btn-icon gshare__btn-icon--link" aria-hidden="true"></span>
          </template>
          Copy link
        </Button>
      </template>
    </footer>
  </div>
</template>

<style scoped>
.gshare {
  display: flex;
  max-height: calc(100vh - 3rem);
  flex-direction: column;
}

.gshare__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-6) var(--primitives-padding-6) 0;
}

.gshare__titles {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.gshare__created {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-1);
  margin: 0 0 2px;
  color: var(--semantic-text-success-ach-color-text-success);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-xs);
  font-variant-numeric: tabular-nums;
}

.gshare__created-icon {
  width: 14px;
  height: 14px;
  flex: 0 0 14px;
  background: currentcolor;
  mask: url('/icons/ui-actions/check-circle.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/check-circle.svg') center / contain no-repeat;
}

.gshare__title {
  margin: 0;
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 600;
  line-height: var(--primitives-line-heights-lg);
}

.gshare__subtitle {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.gshare__close {
  display: grid;
  width: 28px;
  height: 28px;
  flex: 0 0 28px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-infinite);
  background: none;
  cursor: pointer;
}

.gshare__close:hover:not(:disabled) {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.gshare__close:focus-visible,
.gshare-access__inline-copy:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: var(--primitives-border-width-2);
}

.gshare__close img {
  display: block;
  width: 18px;
  height: 18px;
}

.gshare__body {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  padding: var(--primitives-padding-5) var(--primitives-padding-6);
  overflow-y: auto;
}

.gshare-access {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
}

.gshare-access__heading {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
}

.gshare-access__card {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-3);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.gshare-access__row {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-3);
}

.gshare-access__badge {
  display: grid;
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  place-items: center;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-info-ach-color-bg-info-surface);
}

.gshare-access__badge-icon {
  width: 18px;
  height: 18px;
  background: var(--semantic-icon-info-ach-color-icon-info);
  mask: url('/icons/communications/link.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/communications/link.svg') center / contain no-repeat;
}

.gshare-access__info {
  min-width: 0;
  flex: 1;
}

.gshare-access__title {
  margin: 0;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 500;
  line-height: var(--primitives-line-heights-sm);
}

.gshare-access__desc {
  margin: 2px 0 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
  font-variant-numeric: tabular-nums;
}

.gshare-access__url-row {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-1) var(--primitives-padding-1) var(--primitives-padding-1) var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-default);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--semantic-bg-ach-color-bg-surface);
}

.gshare-access__url {
  min-width: 0;
  flex: 1;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  user-select: all;
}

.gshare-access__inline-copy {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: var(--primitives-padding-1);
  padding: var(--primitives-padding-1) var(--primitives-padding-2);
  border: 0;
  border-radius: var(--primitives-border-radius-xs);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--semantic-text-ach-color-text-default);
  cursor: pointer;
  font: inherit;
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-xs);
}

.gshare-access__inline-copy:hover:not(:disabled) {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.gshare__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4) var(--primitives-padding-6);
  border-top: var(--primitives-border-width-default) solid var(--component-card-border);
  background: var(--component-card-background);
}

.gshare__footer--split {
  justify-content: space-between;
}

.gshare__right {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.gshare__btn-icon {
  display: block;
  width: 16px;
  height: 16px;
  background: currentcolor;
}

.gshare__btn-icon--link {
  mask: url('/icons/communications/link.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/communications/link.svg') center / contain no-repeat;
}

.gshare__btn-icon--copy {
  width: 14px;
  height: 14px;
  mask: url('/icons/text-formatting/content-copy.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/text-formatting/content-copy.svg') center / contain no-repeat;
}

.gshare__btn-icon--check {
  background: var(--semantic-icon-success-ach-color-icon-success);
  mask: url('/icons/ui-actions/check.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/check.svg') center / contain no-repeat;
}
</style>
