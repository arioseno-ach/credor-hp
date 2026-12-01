<script setup lang="ts">
import { ref } from 'vue'
import { Button } from '@/components/ui/button'
import { useSnackbar } from '@/composables/useSnackbar'
import { useLenderRiskPulseConfig } from '@/lib/lender/risk-pulse-config'
import LenderRiskPulseDatapointsView from './LenderRiskPulseDatapointsView.vue'
import LenderRiskPulseLayersView from './LenderRiskPulseLayersView.vue'

const snackbar = useSnackbar()
const {
  isDraftDirty,
  saveDraftScoringProfile,
  discardDraftScoringProfile,
} = useLenderRiskPulseConfig()

const datapointsSectionEl = ref<HTMLElement | null>(null)
const datapointsViewRef = ref<InstanceType<typeof LenderRiskPulseDatapointsView> | null>(null)

function handleSave() {
  saveDraftScoringProfile()
  snackbar.show({
    variant: 'success',
    title: 'Saved',
    description: 'RiskPulse scoring configuration saved.',
  })
}

function handleDiscard() {
  discardDraftScoringProfile()
  snackbar.show({
    variant: 'neutral',
    title: 'Changes discarded',
    description: 'Reverted unsaved RiskPulse edits.',
  })
}

function handleFilterDatapoints(payload: { layerName: string; categoryName?: string }) {
  datapointsViewRef.value?.filterBy(payload.layerName, payload.categoryName)
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  datapointsSectionEl.value?.scrollIntoView({
    behavior: prefersReducedMotion ? 'auto' : 'smooth',
    block: 'start',
  })
}
</script>

<template>
  <div class="rp-settings">
    <header class="rp-settings__header">
      <div class="rp-settings__heading-group">
        <h2 class="rp-settings__title">RiskPulse</h2>
        <p class="rp-settings__subtitle">
          Manage scoring weights across layers, categories, and datapoints.
        </p>
      </div>

      <div class="rp-settings__actions">
        <Button
          v-if="isDraftDirty"
          type="button"
          variant="outline"
          color="neutral"
          size="small"
          @click="handleDiscard"
        >
          Discard
        </Button>

        <Button
          type="button"
          variant="default"
          color="primary"
          size="small"
          :disabled="!isDraftDirty"
          @click="handleSave"
        >
          Save changes
        </Button>
      </div>
    </header>

    <LenderRiskPulseLayersView @filter-datapoints="handleFilterDatapoints" />

    <div ref="datapointsSectionEl" class="rp-settings__section-divider">
      <LenderRiskPulseDatapointsView ref="datapointsViewRef" />
    </div>
  </div>
</template>

<style scoped>
.rp-settings {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-6);
  min-width: 0;
}

.rp-settings__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--primitives-padding-4);
}

.rp-settings__heading-group {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
  min-width: 0;
}

.rp-settings__title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 700;
  line-height: var(--primitives-line-heights-lg);
}

.rp-settings__subtitle {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-sm);
}

.rp-settings__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.rp-settings__section-divider {
  padding-top: var(--primitives-padding-6);
  border-top: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
  min-width: 0;
}
</style>
