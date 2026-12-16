<script setup lang="ts">
import { Button } from '@/components/ui/button'
import { computed, ref } from 'vue'
import { usePartnerAccess } from '@/composables/usePartnerAccess'
import RiskConsentCode from './RiskConsentCode.vue'
import RiskReceivedConsentDialog from './RiskReceivedConsentDialog.vue'
import RiskStatusPill from './RiskStatusPill.vue'
import { formatNpwp } from './partner-access'

// Requests other companies sent to the signed-in company; reviewing opens a dialog in place (DJP is already connected).
const props = defineProps<{ query?: string }>()
const { received: allReceived } = usePartnerAccess()
const received = computed(() => {
  const q = (props.query ?? '').trim().toLowerCase()
  const digits = q.replace(/\D/g, '')
  if (!q) return allReceived.value
  return allReceived.value.filter(
    (item) => item.name.toLowerCase().includes(q) || (digits && item.npwp.replace(/\D/g, '').includes(digits)),
  )
})
const reviewId = ref<string | null>(null)

const status = {
  pending: { tone: 'warning', label: 'Needs your reply' },
  accepted: { tone: 'success', label: 'Approved' },
  declined: { tone: 'error', label: 'Declined' },
  revoked: { tone: 'neutral', label: 'Revoked' },
} as const
</script>

<template>
  <div v-if="received.length" class="table-wrap">
    <table class="ptable">
      <thead>
        <tr>
          <th scope="col">Requested by</th>
          <th scope="col">Consent</th>
          <th scope="col">Consent code</th>
          <th scope="col">Email</th>
          <th scope="col">Requested on</th>
          <th scope="col" class="ptable__actions-head">Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in received" :id="`rp-received-${item.id}`" :key="item.id" tabindex="-1">
          <th scope="row">
            <span class="ptable__name">{{ item.name }}</span>
            <span class="ptable__sub">{{ formatNpwp(item.npwp) }}</span>
          </th>
          <td>
            <RiskStatusPill v-bind="status[item.status]" />
            <span v-if="item.status === 'accepted'" class="ptable__sub">Until {{ item.accessUntil }}</span>
          </td>
          <td><RiskConsentCode :code="item.consentCode" /></td>
          <td class="ptable__email">{{ item.email.split('@')[0] }}@<wbr>{{ item.email.split('@')[1] }}</td>
          <td>{{ item.requestedOn }}</td>
          <td class="ptable__actions">
            <Button
              v-if="item.status === 'pending'"
              size="small"
              type="button"
              :aria-label="`Review request from ${item.name}`"
              @click="reviewId = item.id"
            >
              Review
            </Button>
          </td>
        </tr>
      </tbody>
    </table>
    <div class="ptable__footer">
      <span>1-{{ received.length }} of {{ received.length }} {{ received.length === 1 ? 'result' : 'results' }}</span>
    </div>
  </div>
  <p v-else class="ptable__empty">{{ query ? 'No request matches your search.' : 'No company has asked to see your report yet.' }}</p>
  <RiskReceivedConsentDialog :request-id="reviewId" @close="reviewId = null" />
</template>

<style scoped src="./partner-table.css"></style>
