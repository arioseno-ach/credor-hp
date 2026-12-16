<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { verifiedCompany } from '@/components/credor/personalisation'
import { usePartnerAccess } from '@/composables/usePartnerAccess'
import { useSnackbar } from '@/composables/useSnackbar'
import RiskConsentIllustration from './RiskConsentIllustration.vue'
import { ACCESS_DAYS, formatNpwp } from './partner-access'

// Review a received Company Health request in place. The company is already connected to DJP, so no re-auth is needed.
const props = defineProps<{ requestId: string | null }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const { received, answerReceived } = usePartnerAccess()
const { show } = useSnackbar()

const item = computed(() => received.value.find((entry) => entry.id === props.requestId))
const open = computed({
  get: () => !!props.requestId && !!item.value,
  set: (value: boolean) => {
    if (!value) emit('close')
  },
})

const agreed = ref(false)
const submitted = ref(false)
const consentError = computed(() => (submitted.value && !agreed.value ? 'Tick the agreement before approving.' : ''))

watch(
  () => props.requestId,
  () => {
    agreed.value = false
    submitted.value = false
  },
)

const dialogStyle = {
  width: 'min(calc(100% - 2rem), 560px)',
  maxWidth: '560px',
  maxHeight: 'calc(100vh - 3rem)',
  overflowY: 'auto',
} as const

function approve() {
  submitted.value = true
  if (!agreed.value || !item.value) return
  answerReceived(item.value.id, true)
  show({
    variant: 'success',
    title: 'You approved the request',
    description: `${item.value.name} can see your Company Health report for ${ACCESS_DAYS} days.`,
  })
  emit('close')
}

function reject() {
  if (!item.value) return
  answerReceived(item.value.id, false)
  show({
    variant: 'neutral',
    title: 'You rejected the request',
    description: `${item.value.name} will not see your Company Health report.`,
  })
  emit('close')
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent v-if="item" :style="dialogStyle">
      <div class="rcd">
        <RiskConsentIllustration :owner="verifiedCompany.name" :requester="item.name" />
        <div class="rcd__head">
          <DialogTitle class="rcd__title">{{ item.name }} asks to see your Company Health report</DialogTitle>
          <DialogDescription class="rcd__text">
            They want to review your Company Health report before their next deal. Nothing is shared unless you approve.
          </DialogDescription>
        </div>

        <dl class="rcd__facts">
          <div><dt>Requested by</dt><dd>{{ item.name }}</dd></div>
          <div><dt>Their NPWP</dt><dd>{{ formatNpwp(item.npwp) }}</dd></div>
          <div><dt>Consent code</dt><dd>{{ item.consentCode }}</dd></div>
          <div><dt>Access for</dt><dd>{{ ACCESS_DAYS }} days</dd></div>
        </dl>

        <div class="rcd__share">
          <div>
            <h3 class="rcd__h">They will see</h3>
            <ul class="rcd__list rcd__list--shared">
              <li>Your Company Health score and its band</li>
              <li>The areas and indicators behind the score</li>
              <li>A PDF copy of the report</li>
            </ul>
          </div>
          <div>
            <h3 class="rcd__h">Stays private</h3>
            <ul class="rcd__list rcd__list--private">
              <li>Your transactions and invoices</li>
              <li>Your tax filings</li>
            </ul>
          </div>
        </div>
        <p class="rcd__note">You can revoke access at any time in Achilles. A PDF they already downloaded stays with them.</p>

        <div class="rcd__consent">
          <Checkbox v-model="agreed">
            I agree to share my Company Health report with {{ item.name }} for {{ ACCESS_DAYS }} days, in Achilles and as a PDF.
          </Checkbox>
          <p v-if="consentError" class="rcd__error" role="alert">{{ consentError }}</p>
        </div>

        <footer class="rcd__actions">
          <Button variant="outline" color="neutral" type="button" @click="reject">Reject</Button>
          <Button type="button" @click="approve">Approve</Button>
        </footer>
      </div>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.rcd {
  padding: var(--primitives-padding-6);
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
}

.rcd__head {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
}

.rcd__title {
  margin: 0;
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 700;
  line-height: var(--primitives-line-heights-lg);
}

.rcd__text,
.rcd__note {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.rcd__note {
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.rcd__facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--primitives-padding-2) var(--primitives-padding-6);
  margin: 0;
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.rcd__facts dt {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.rcd__facts dd {
  margin: 0;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
  font-variant-numeric: tabular-nums;
}

.rcd__share {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--primitives-padding-6);
}

.rcd__h {
  margin: 0;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
}

.rcd__list {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
  margin: var(--primitives-padding-1) 0 0;
  padding: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
  list-style: none;
}

.rcd__list li {
  display: flex;
  align-items: flex-start;
  gap: var(--primitives-padding-2);
}

.rcd__list li::before {
  width: 16px;
  height: 16px;
  flex: 0 0 16px;
  margin-top: 2px;
  content: '';
}

.rcd__list--shared li::before {
  background: var(--semantic-text-success-ach-color-text-success);
  mask: url('/icons/ui-actions/check.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/check.svg') center / contain no-repeat;
}

.rcd__list--private li::before {
  background: var(--semantic-text-ach-color-text-secondary);
  mask: url('/icons/ui-actions/close.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/close.svg') center / contain no-repeat;
}

.rcd__consent {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  padding-top: var(--primitives-padding-3);
  border-top: var(--primitives-border-width-default) solid var(--component-divider-subtle);
}

.rcd__error {
  margin: 0;
  color: var(--semantic-text-error-ach-color-text-error);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.rcd__actions {
  display: flex;
  gap: var(--primitives-padding-3);
}

.rcd__actions > * {
  flex: 1;
}

@media (max-width: 560px) {
  .rcd__facts,
  .rcd__share {
    grid-template-columns: 1fr;
  }
}
</style>
