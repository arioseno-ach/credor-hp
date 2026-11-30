<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAppView } from '@/composables/useAppView'
import RiskPartnerRequestDialog from './RiskPartnerRequestDialog.vue'
import RiskPartnerTable from './RiskPartnerTable.vue'
import type { PartnerScore } from './partner-access'

// One partner table everywhere: the Company Health chapter previews the first few rows of the Partners page table.
const props = withDefaults(defineProps<{ partners: PartnerScore[]; limit?: number; idPrefix?: string }>(), {
  limit: undefined,
  idPrefix: 'rp-partner',
})

const { openPartnerReport, openConsentPage } = useAppView()

const rows = computed(() => (props.limit ? props.partners.slice(0, props.limit) : props.partners))

const requestOpen = ref(false)
const activeId = ref<string | null>(null)
const active = computed(() => props.partners.find((partner) => partner.id === activeId.value) ?? null)

function openRequest(id: string) {
  activeId.value = id
  requestOpen.value = true
}

// Back to the row's first action after the request dialog closes; a row without one takes focus itself.
function focusRow() {
  const row = document.getElementById(`${props.idPrefix}-${activeId.value}`)
  ;(row?.querySelector<HTMLElement>('.ptable__actions button') ?? row)?.focus()
}

defineExpose({ openRequest })
</script>

<template>
  <RiskPartnerTable
    :partners="rows"
    :id-prefix="idPrefix"
    :compact="!!limit"
    @request="openRequest"
    @share="openRequest"
    @open="openConsentPage"
    @report="openPartnerReport"
  />
  <RiskPartnerRequestDialog v-model:open="requestOpen" :partner="active" @closed="focusRow" />
</template>
