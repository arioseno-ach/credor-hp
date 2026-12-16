<script setup lang="ts">
import { computed, ref } from 'vue'
import { prototypeScenarios } from '@/lib/prototype/scenarios'
import { usePrototypeState } from '@/lib/prototype/usePrototypeState'
import { usePartnerAccess } from '@/composables/usePartnerAccess'
import { useAppView } from '@/composables/useAppView'
import { triggerDemoFill } from '@/composables/useDemoFill'
import type { PrototypeStage, RiskPulseView } from '@/lib/prototype/types'

const {
  state,
  scenario,
  showPartners,
  showTransactions,
  setStage,
  toggleModule,
  setRiskPulse,
  setScoreTier,
  togglePrefilledDocuments,
} = usePrototypeState()
const { partnerSeedMode, setPartnerSeedMode } = usePartnerAccess()

const collapsed = ref(true)
const { view } = useAppView()
const chromeHidden =
  typeof window !== 'undefined' &&
  new URLSearchParams(window.location.search).get('chrome') === '0'

const stages: { id: PrototypeStage; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'personalising', label: 'Personalisasi jalan' },
  { id: 'complete', label: 'Personalisasi selesai' },
]

const riskPulseViews: { id: RiskPulseView; label: string }[] = [
  { id: 'ready', label: 'Normal' },
  { id: 'syncing', label: 'Sync' },
  { id: 'empty', label: 'Kosong' },
  { id: 'error', label: 'Error' },
]

const scoreTiers = [
  { id: 'auto', label: 'Skor asli' },
  { id: 'low', label: 'Rendah' },
  { id: 'mid', label: 'Tengah' },
  { id: 'high', label: 'Tinggi' },
] as const

const activeStageLabel = computed(
  () => stages.find((stage) => stage.id === state.stage)?.label ?? state.stage,
)
</script>

<template>
  <aside
    v-if="!chromeHidden"
    class="scenario-bar"
    :class="{ 'scenario-bar--collapsed': collapsed, 'scenario-bar--raised': view.name === 'apply' }"
    aria-label="Prototype controls"
  >
    <div class="scenario-bar__header">
      <span class="scenario-bar__label">Prototype</span>
      <span v-if="collapsed" class="scenario-bar__current">{{ activeStageLabel }}</span>
      <button
        type="button"
        class="scenario-bar__collapse"
        :aria-expanded="!collapsed"
        @click="collapsed = !collapsed"
      >
        {{ collapsed ? 'Tampilkan' : 'Sembunyikan' }}
      </button>
    </div>

    <template v-if="!collapsed">
      <div class="scenario-bar__stages" role="group" aria-label="Personalization stage">
        <button
          v-for="stage in stages"
          :key="stage.id"
          type="button"
          class="scenario-bar__stage"
          :class="{ 'scenario-bar__stage--active': stage.id === state.stage }"
          :aria-pressed="stage.id === state.stage"
          @click="setStage(stage.id)"
        >
          {{ stage.label }}
        </button>
      </div>

      <div class="scenario-bar__toggles">
        <label class="scenario-bar__toggle">
          <input
            type="checkbox"
            :checked="showPartners"
            @change="toggleModule('partners')"
          />
          <span>Partners</span>
        </label>

        <label class="scenario-bar__toggle">
          <input
            type="checkbox"
            :checked="showTransactions"
            @change="toggleModule('transactions')"
          />
          <span>Transaksi</span>
        </label>

        <label class="scenario-bar__toggle">
          <input
            type="checkbox"
            :checked="!!state.modules.salesEmpty"
            @change="toggleModule('salesEmpty')"
          />
          <span>Sales kosong</span>
        </label>

        <label class="scenario-bar__toggle">
          <input
            type="checkbox"
            :checked="!!state.modules.purchasesEmpty"
            @change="toggleModule('purchasesEmpty')"
          />
          <span>Purchase kosong</span>
        </label>

        <label class="scenario-bar__toggle">
          <input
            type="checkbox"
            :checked="state.prefilledDocuments"
            @change="togglePrefilledDocuments()"
          />
          <span>Dokumen terisi</span>
        </label>
      </div>

      <div class="scenario-bar__actions">
        <button
          type="button"
          class="scenario-bar__fill-btn"
          @click="triggerDemoFill()"
        >
          Fill document
        </button>
      </div>

      <div class="scenario-bar__risk">
        <span class="scenario-bar__label">Risk Pulse</span>
        <div class="scenario-bar__stages" role="group" aria-label="Risk Pulse page state">
          <button
            v-for="item in riskPulseViews"
            :key="item.id"
            type="button"
            class="scenario-bar__stage"
            :class="{ 'scenario-bar__stage--active': item.id === (state.modules.riskPulse ?? 'ready') }"
            :aria-pressed="item.id === (state.modules.riskPulse ?? 'ready')"
            @click="setRiskPulse(item.id)"
          >
            {{ item.label }}
          </button>
        </div>
        <div class="scenario-bar__stages" role="group" aria-label="Simulated score">
          <button
            v-for="item in scoreTiers"
            :key="item.id"
            type="button"
            class="scenario-bar__stage"
            :class="{ 'scenario-bar__stage--active': item.id === (state.modules.scoreTier ?? 'auto') }"
            :aria-pressed="item.id === (state.modules.scoreTier ?? 'auto')"
            @click="setScoreTier(item.id)"
          >
            {{ item.label }}
          </button>
        </div>
        <label class="scenario-bar__toggle">
          <input
            type="checkbox"
            :checked="!!state.modules.summaryDown"
            @change="toggleModule('summaryDown')"
          />
          <span>Summary LLM gagal</span>
        </label>
        <label class="scenario-bar__toggle">
          <input
            type="checkbox"
            :checked="partnerSeedMode === 'populated'"
            @change="setPartnerSeedMode(partnerSeedMode === 'populated' ? 'empty' : 'populated')"
          />
          <span>Partner sudah share (5)</span>
        </label>
      </div>

      <p class="scenario-bar__description">{{ scenario.description }}</p>
    </template>

    <span class="sr-only">{{ prototypeScenarios.length }} preset scenario tersedia</span>
  </aside>
</template>

<style scoped>
.scenario-bar {
  position: fixed;
  z-index: 50;
  right: var(--primitives-padding-6);
  bottom: var(--primitives-padding-6);
  display: flex;
  width: 340px;
  max-width: calc(100vw - 2 * var(--primitives-padding-4));
  flex-direction: column;
  gap: var(--primitives-padding-3);
  box-sizing: border-box;
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid
    var(--semantic-border-ach-color-border-default);
  border-radius: var(--primitives-border-radius-lg);
  background: var(--semantic-bg-ach-color-bg-surface);
  box-shadow:
    calc(var(--primitives-shadows-lg-shadow-1-x) * 1px)
      calc(var(--primitives-shadows-lg-shadow-1-y) * 1px)
      calc(var(--primitives-shadows-lg-shadow-1-blur) * 1px)
      calc(var(--primitives-shadows-lg-shadow-1-spread) * 1px)
      var(--primitives-shadows-lg-color),
    calc(var(--primitives-shadows-lg-shadow-2-x) * 1px)
      calc(var(--primitives-shadows-lg-shadow-2-y) * 1px)
      calc(var(--primitives-shadows-lg-shadow-2-blur) * 1px)
      calc(var(--primitives-shadows-lg-shadow-2-spread) * 1px)
      var(--primitives-shadows-lg-color);
  color: var(--semantic-text-ach-color-text-secondary);
  font-family: var(--primitives-font-families-body), sans-serif;
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-2xs);
}

/* Sits above the apply page's sticky action bar so it never covers Save & Continue. */
.scenario-bar--raised {
  bottom: calc(var(--primitives-padding-6) * 4);
}

.scenario-bar--collapsed {
  width: auto;
  padding-block: var(--primitives-padding-2);
}

.scenario-bar__header {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.scenario-bar__label {
  color: var(--semantic-text-ach-color-text-subtle);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
}

.scenario-bar__current {
  font-weight: 500;
  white-space: nowrap;
}

.scenario-bar__toggles {
  display: flex;
  flex-wrap: wrap;
  gap: var(--primitives-padding-2) var(--primitives-padding-4);
}

.scenario-bar__risk {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
}

.scenario-bar__stages {
  display: flex;
  padding: var(--primitives-padding-1);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.scenario-bar__stage {
  min-height: 24px;
  padding: 0 var(--primitives-padding-2);
  border: 0;
  border-radius: var(--primitives-border-radius-sm);
  background: none;
  color: var(--component-tabs-line-item-text-inactive);
  cursor: pointer;
  font-family: inherit;
  font-size: var(--primitives-font-sizes-2xs);
  flex: 1 1 0;
  font-weight: 500;
  line-height: var(--primitives-line-heights-4xs);
  white-space: nowrap;
}

.scenario-bar__stage--active {
  background: var(--component-tabs-segmented-item-background-active);
  color: var(--component-tabs-segmented-item-text);
  box-shadow:
    calc(var(--primitives-shadows-sm-shadow-1-x) * 1px)
      calc(var(--primitives-shadows-sm-shadow-1-y) * 1px)
      calc(var(--primitives-shadows-sm-shadow-1-blur) * 1px)
      var(--primitives-shadows-sm-color);
}

.scenario-bar__stage:focus-visible,
.scenario-bar__toggle input:focus-visible,
.scenario-bar__collapse:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: var(--primitives-border-width-2);
}

.scenario-bar__toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-1);
  cursor: pointer;
  white-space: nowrap;
}

.scenario-bar__description {
  margin: 0;
  color: var(--semantic-text-ach-color-text-subtle);
}

.scenario-bar__collapse {
  flex: 0 0 auto;
  margin-left: auto;
  padding: 0 var(--primitives-padding-2);
  border: 0;
  border-radius: var(--primitives-border-radius-sm);
  background: none;
  color: var(--semantic-text-ach-color-text-link);
  cursor: pointer;
  font-family: inherit;
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 500;
  white-space: nowrap;
}

.scenario-bar__actions {
  display: flex;
  gap: var(--primitives-padding-2);
}

.scenario-bar__fill-btn {
  width: 100%;
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-button-outlined-neutral-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--component-button-outlined-neutral-bg);
  color: var(--component-button-outlined-neutral-text);
  cursor: pointer;
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-xs);
}

.scenario-bar__fill-btn:hover {
  background: var(--component-button-outlined-neutral-bg-hover);
}

.scenario-bar__fill-btn:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: var(--primitives-border-width-2);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

@media (max-width: 640px) {
  .scenario-bar {
    right: var(--primitives-padding-4);
    bottom: var(--primitives-padding-4);
  }
}
</style>
