<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button } from '@/components/ui/button'
import RiskIconAction from '@/components/credor/risk-pulse/RiskIconAction.vue'
import RiskPartnerRequestDialog from '@/components/credor/risk-pulse/RiskPartnerRequestDialog.vue'
import RiskPulseSummaryCard from '@/components/credor/risk-pulse/RiskPulseSummaryCard.vue'
import { npwpDigits, PARTNER_REPORT_URL } from '@/components/credor/risk-pulse/partner-access'
import { partnerReportLink } from '@/composables/useAppView'
import { usePartnerAccess } from '@/composables/usePartnerAccess'

/**
 * The buyer's RiskPulse score while creating a sale. One anatomy for every state:
 * the RiskPulse mark and the actions on top; what it means on the left and the score on the right below.
 * A score the buyer has not shared is blurred, never shown.
 */
const props = defineProps<{ npwp: string; email: string; name: string; initialRequestOpen?: boolean }>()

const { partners, lookup, addFromDirectory, addBuyer, copyConsentLink } = usePartnerAccess()

const digits = computed(() => npwpDigits(props.npwp))
const valid = computed(() => digits.value.length === 15 || digits.value.length === 16)

const partner = computed(() =>
  valid.value ? partners.value.find((item) => item.npwp === digits.value || item.npwp === `0${digits.value}`) : undefined,
)
const registered = computed(() => {
  if (!valid.value || partner.value) return null
  const result = lookup(digits.value)
  return result.kind === 'registered' ? result.partner : null
})

const company = computed(() => partner.value?.name ?? registered.value?.name ?? (props.name.trim() || 'This buyer'))

// Every company has a score from its tax data, so there is no "no score" state: unshared is simply hidden.
type State = 'shared' | 'hidden' | 'pending' | 'declined'
const state = computed<State>(() => {
  if (partner.value?.status === 'unlocked') return 'shared'
  if (partner.value?.status === 'pending') return 'pending'
  if (partner.value?.status === 'declined') return 'declined'
  return 'hidden'
})

const caption = computed(() => {
  switch (state.value) {
    case 'pending':
      return `Waiting for ${company.value} to approve. Sent ${partner.value?.requestedOn}.`
    case 'declined':
      return `${company.value} declined your last request. You can ask again.`
    default:
      if (partner.value?.accessExpired) {
        return `Access to ${company.value}'s score expired or was revoked. Request their score again to see it.`
      }
      return 'Lower the risk on this deal by knowing who you sell to. Request their score to see it.'
  }
})

const requestOpen = ref(Boolean(props.initialRequestOpen))

function openRequest() {
  if (registered.value) addFromDirectory(registered.value.id)
  else if (!partner.value) addBuyer({ name: company.value, npwp: props.npwp, email: props.email })
  requestOpen.value = true
}

function focusPanel() {
  document.getElementById('buyer-pulse')?.focus()
}
</script>

<template>
  <template v-if="valid">
    <RiskPulseSummaryCard
      id="buyer-pulse"
      :unlocked="state === 'shared' && Boolean(partner)"
      :score="partner?.score"
      :seed="partner?.npwp ?? digits"
      :caption="caption"
      :note="partner ? `Shared until ${partner.accessUntil}` : ''"
      :data-state="state"
      :aria-label="`RiskPulse score of ${company}`"
    >
      <template #actions>
        <template v-if="state === 'shared' && partner">
          <RiskIconAction
            icon="/icons/common-actions/visibility.svg"
            label="View report"
            :aria-label="`View report of ${partner.name}`"
            :href="partnerReportLink(partner.id)"
          />
          <RiskIconAction
            icon="/icons/ui-actions/file-download.svg"
            label="Download PDF"
            :aria-label="`Download PDF report of ${partner.name}`"
            :href="PARTNER_REPORT_URL"
          />
        </template>
        <template v-else-if="state === 'pending' && partner">
          <RiskIconAction
            icon="/icons/communications/link.svg"
            label="Copy link"
            :aria-label="`Copy consent link for ${partner.name}`"
            @click="copyConsentLink(partner.id)"
          />
          <RiskIconAction
            icon="/icons/social/share.svg"
            label="Share or send by email"
            :aria-label="`Share consent request with ${partner.name}`"
            @click="requestOpen = true"
          />
        </template>
        <!-- White on the glow: the one action here, without the weight of a dark primary button. -->
        <Button v-else class="bp__request" color="inverse" size="small" type="button" @click="openRequest">
          {{ state === 'declined' ? 'Request again' : 'Request score' }}
        </Button>
      </template>
    </RiskPulseSummaryCard>

    <RiskPartnerRequestDialog v-model:open="requestOpen" :partner="partner ?? null" @closed="focusPanel" />
  </template>
</template>

<style scoped>
.bp__request.ach-button--solid.ach-button--color-inverse {
  border: 0;
  box-shadow:
    calc(var(--primitives-shadows-sm-shadow-1-x) * 1px)
      calc(var(--primitives-shadows-sm-shadow-1-y) * 1px)
      calc(var(--primitives-shadows-sm-shadow-1-blur) * 1px)
      var(--primitives-shadows-sm-color);
}
</style>
