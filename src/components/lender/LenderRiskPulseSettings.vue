<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { Button } from '@/components/ui/button'
import { useSnackbar } from '@/composables/useSnackbar'
import { useLenderRiskPulseConfig } from '@/lib/lender/risk-pulse-config'
import LenderRiskPulseDatapointsView from './LenderRiskPulseDatapointsView.vue'
import LenderRiskPulseLayersView from './LenderRiskPulseLayersView.vue'

type RiskPulseSettingsTab = 'layers' | 'datapoints'

const tabs: Array<{ id: RiskPulseSettingsTab; label: string }> = [
  { id: 'layers', label: 'Layer and Category' },
  { id: 'datapoints', label: 'Datapoints' },
]

const snackbar = useSnackbar()
const {
  isDraftDirty,
  saveDraftScoringProfile,
  discardDraftScoringProfile,
} = useLenderRiskPulseConfig()

const activeTab = ref<RiskPulseSettingsTab>('layers')
const datapointsViewRef = ref<InstanceType<typeof LenderRiskPulseDatapointsView> | null>(null)

function selectTab(next: RiskPulseSettingsTab) {
  activeTab.value = next
}

function handleTabKeydown(event: KeyboardEvent, index: number) {
  let nextIndex: number | null = null
  if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length
  else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length
  else if (event.key === 'Home') nextIndex = 0
  else if (event.key === 'End') nextIndex = tabs.length - 1
  if (nextIndex === null) return

  event.preventDefault()
  const nextTab = tabs[nextIndex]
  activeTab.value = nextTab.id
  nextTick(() => {
    document.getElementById(`rp-settings-tab-${nextTab.id}`)?.focus()
  })
}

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
  activeTab.value = 'datapoints'
  datapointsViewRef.value?.filterBy(payload.layerName, payload.categoryName)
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

    <div class="rp-settings__tabs-bar">
      <div
        class="rp-settings__tabs"
        role="tablist"
        aria-label="RiskPulse configuration sections"
      >
        <button
          v-for="(tab, index) in tabs"
          :id="`rp-settings-tab-${tab.id}`"
          :key="tab.id"
          type="button"
          role="tab"
          class="rp-settings__tab"
          :class="{ 'rp-settings__tab--active': activeTab === tab.id }"
          :aria-selected="activeTab === tab.id"
          :aria-controls="`rp-settings-panel-${tab.id}`"
          :tabindex="activeTab === tab.id ? 0 : -1"
          @click="selectTab(tab.id)"
          @keydown="handleTabKeydown($event, index)"
        >
          {{ tab.label }}
        </button>
      </div>
    </div>

    <div
      v-show="activeTab === 'layers'"
      id="rp-settings-panel-layers"
      role="tabpanel"
      aria-labelledby="rp-settings-tab-layers"
      class="rp-settings__panel"
    >
      <LenderRiskPulseLayersView @filter-datapoints="handleFilterDatapoints" />
    </div>

    <div
      v-show="activeTab === 'datapoints'"
      id="rp-settings-panel-datapoints"
      role="tabpanel"
      aria-labelledby="rp-settings-tab-datapoints"
      class="rp-settings__panel"
    >
      <LenderRiskPulseDatapointsView ref="datapointsViewRef" />
    </div>
  </div>
</template>

<style scoped>
.rp-settings {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-5);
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

.rp-settings__tabs-bar {
  border-bottom: var(--primitives-border-width-default) solid var(--component-tabs-line-border);
}

.rp-settings__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--primitives-padding-6);
}

.rp-settings__tab {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2) 0 var(--primitives-padding-3);
  border: 0;
  border-bottom: var(--primitives-border-width-2) solid transparent;
  background: none;
  color: var(--component-tabs-line-item-text-inactive);
  cursor: pointer;
  font-family: inherit;
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 500;
  line-height: var(--primitives-line-heights-sm);
  white-space: nowrap;
  transition:
    color var(--component-tabs-indicator-duration) var(--component-tabs-indicator-easing),
    border-color var(--component-tabs-indicator-duration) var(--component-tabs-indicator-easing);
}

.rp-settings__tab:hover {
  color: var(--component-tabs-line-item-text-active);
  border-bottom-color: var(--component-tabs-line-item-indicator-hover);
}

.rp-settings__tab:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: var(--primitives-border-width-2);
  border-radius: var(--primitives-border-radius-xs);
}

.rp-settings__tab--active,
.rp-settings__tab--active:hover {
  border-bottom-color: var(--component-tabs-line-item-indicator);
  color: var(--component-tabs-line-item-text-active);
  font-weight: 600;
}

.rp-settings__panel {
  min-width: 0;
}

@media (prefers-reduced-motion: reduce) {
  .rp-settings__tab {
    transition: none;
  }
}
</style>
