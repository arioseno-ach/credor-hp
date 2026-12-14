<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button } from '@/components/ui/button'
import { useLenderRiskPulseConfig } from '@/lib/lender/risk-pulse-config'
import { getLayerVisual } from '@/lib/risk-pulse/layer-visuals'
import type {
  LenderRiskCategoryConfig,
  LenderRiskDatapointConfig,
  LenderRiskLayerConfig,
} from '@/lib/lender/types'

const {
  draftProfile,
  draftLayerWeightSum,
  isLayerWeightValid,
  markDirty,
  addDraftCategory,
} = useLenderRiskPulseConfig()

const searchQuery = ref('')
const statusFilter = ref<'all' | 'active' | 'inactive'>('all')

const expandedLayers = ref<Record<string, boolean>>({
  portfolio: true,
  'value-chain': false,
  'trade-network': false,
  borrower: false,
  transaction: false,
})

const expandedCategories = ref<Record<string, boolean>>({})
const expandedDatapoints = ref<Record<string, boolean>>({})
const newCategoryNames = ref<Record<string, string>>({})

const hasFilter = computed(
  () => searchQuery.value.trim().length > 0 || statusFilter.value !== 'all',
)

const activeDatapointCount = computed(
  () => draftProfile.value.datapoints.filter((dp) => dp.active).length,
)

function matchesDatapoint(dp: LenderRiskDatapointConfig): boolean {
  if (statusFilter.value === 'active' && !dp.active) return false
  if (statusFilter.value === 'inactive' && dp.active) return false
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return true
  const hay = `${dp.code} ${dp.id} ${dp.name} ${dp.categoryName} ${dp.definition}`.toLowerCase()
  return hay.includes(q)
}

function datapointsForCategory(
  layerName: string,
  categoryName: string,
): LenderRiskDatapointConfig[] {
  const all = draftProfile.value.datapoints.filter(
    (dp) => dp.layerName === layerName && dp.categoryName === categoryName,
  )
  return hasFilter.value ? all.filter(matchesDatapoint) : all
}

function categoriesForLayer(layerName: string): LenderRiskCategoryConfig[] {
  const all = draftProfile.value.categories.filter((cat) => cat.layerName === layerName)
  if (!hasFilter.value) return all
  const q = searchQuery.value.trim().toLowerCase()
  return all.filter((cat) => {
    const dpMatch = datapointsForCategory(layerName, cat.name).length > 0
    if (dpMatch) return true
    if (statusFilter.value === 'all' && q && cat.name.toLowerCase().includes(q)) return true
    return false
  })
}

const visibleLayers = computed(() => {
  if (!hasFilter.value) return draftProfile.value.layers
  return draftProfile.value.layers.filter(
    (layer) => categoriesForLayer(layer.name).length > 0,
  )
})

function isLayerExpanded(layer: LenderRiskLayerConfig): boolean {
  return hasFilter.value ? true : Boolean(expandedLayers.value[layer.id])
}

function isCategoryExpanded(cat: LenderRiskCategoryConfig): boolean {
  if (hasFilter.value) {
    return datapointsForCategory(cat.layerName, cat.name).length > 0
  }
  return Boolean(expandedCategories.value[cat.id])
}

function toggleLayer(layerId: string) {
  if (hasFilter.value) return
  expandedLayers.value[layerId] = !expandedLayers.value[layerId]
}

function toggleCategory(catId: string) {
  if (hasFilter.value) return
  expandedCategories.value[catId] = !expandedCategories.value[catId]
}

function toggleDatapoint(dpId: string) {
  expandedDatapoints.value[dpId] = !expandedDatapoints.value[dpId]
}

function clearFilters() {
  searchQuery.value = ''
  statusFilter.value = 'all'
}

function datapointCountForLayer(layerName: string): number {
  return draftProfile.value.datapoints.filter((dp) => dp.layerName === layerName).length
}

function formatWeightDisplay(weight: number): string {
  if (weight === 0) return '0.00'
  return Number(weight.toFixed(6)).toString()
}

function onLayerWeightInput(layer: LenderRiskLayerConfig, event: Event) {
  const parsed = Number((event.target as HTMLInputElement).value)
  layer.weight = Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0
  markDirty()
}

function onCategoryWeightInput(cat: LenderRiskCategoryConfig, event: Event) {
  const parsed = Number((event.target as HTMLInputElement).value)
  cat.weight = Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0
  markDirty()
}

function onDatapointWeightInput(dp: LenderRiskDatapointConfig, event: Event) {
  const parsed = Number((event.target as HTMLInputElement).value)
  dp.weight = Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0
  markDirty()
}

function toggleDatapointStatus(dp: LenderRiskDatapointConfig) {
  dp.active = !dp.active
  if (dp.active && dp.weight <= 0) {
    dp.weight = 0.1
  }
  markDirty()
}

function isCategoryActive(cat: LenderRiskCategoryConfig): boolean {
  const dps = draftProfile.value.datapoints.filter(
    (dp) => dp.layerName === cat.layerName && dp.categoryName === cat.name,
  )
  if (dps.length === 0) return cat.weight > 0
  return dps.some((dp) => dp.active)
}

function toggleCategoryStatus(cat: LenderRiskCategoryConfig) {
  const nextActive = !isCategoryActive(cat)
  for (const dp of draftProfile.value.datapoints) {
    if (dp.layerName === cat.layerName && dp.categoryName === cat.name) {
      dp.active = nextActive
      if (nextActive && dp.weight <= 0) {
        dp.weight = 0.1
      }
    }
  }
  markDirty()
}

function handleAddCategory(layerName: string) {
  const raw = newCategoryNames.value[layerName] ?? ''
  if (!raw.trim()) return
  const created = addDraftCategory(layerName, raw)
  if (!created) return
  newCategoryNames.value[layerName] = ''
}
</script>

<template>
  <section class="rp-layers" aria-labelledby="rp-layers-heading">
    <h3 id="rp-layers-heading" class="rp-layers__sr-only">Scoring Hierarchy</h3>

    <div class="rp-layers__toolbar" role="search" aria-label="Filter layers, categories, and datapoints">
      <div class="rp-layers__filters">
        <div class="rp-layers__search-wrap">
          <span class="rp-layers__search-icon" aria-hidden="true"></span>
          <input
            v-model="searchQuery"
            type="search"
            placeholder="Search datapoint, code, or category"
            aria-label="Search datapoint, code, or category"
            class="rp-layers__search-input"
          />
        </div>

        <div class="rp-layers__select-wrap">
          <select v-model="statusFilter" aria-label="Filter by status" class="rp-layers__select">
            <option value="all">All status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <img src="/icons/ui-actions/expand-more.svg" alt="" aria-hidden="true" class="rp-layers__select-chevron" />
        </div>

        <Button
          v-if="hasFilter"
          type="button"
          variant="outline"
          color="neutral"
          size="small"
          @click="clearFilters"
        >
          Clear
        </Button>
      </div>

      <span
        class="rp-layers__weight-summary rp-layers__tabular"
        :data-invalid="!isLayerWeightValid ? 'true' : 'false'"
      >
        Total layer weight: {{ draftLayerWeightSum.toFixed(2) }}
      </span>
    </div>

    <div class="rp-layers__grid" role="region" aria-label="Layer, Category, and Datapoints">
      <div class="rp-layers__thead">
        <span class="rp-layers__th rp-layers__th--layer">Layer</span>
        <span class="rp-layers__th">Categories</span>
        <span class="rp-layers__th">Datapoints</span>
        <span class="rp-layers__th">Weight</span>
      </div>

      <div v-if="visibleLayers.length === 0" class="rp-layers__empty">
        No layers, categories, or datapoints match the current filter.
      </div>

      <div
        v-for="layer in visibleLayers"
        :key="layer.id"
        class="rp-layers__group"
      >
        <!-- Level 1: Layer Row -->
        <div
          class="rp-layers__layer-row"
          :class="{ 'rp-layers__layer-row--open': isLayerExpanded(layer) }"
        >
          <button
            type="button"
            class="rp-layers__expand-btn"
            :aria-expanded="isLayerExpanded(layer)"
            :aria-controls="`rp-layer-panel-${layer.id}`"
            @click="toggleLayer(layer.id)"
          >
            <img
              src="/icons/ui-actions/drag-indicator.svg"
              alt=""
              aria-hidden="true"
              class="rp-layers__drag-icon"
            />
            <img
              src="/icons/ui-actions/chevron-right.svg"
              alt=""
              aria-hidden="true"
              class="rp-layers__chevron"
              :class="{ 'rp-layers__chevron--open': isLayerExpanded(layer) }"
            />
            <span
              v-if="getLayerVisual(layer.id)"
              class="rp-layers__icon-badge"
              :class="`rp-layers__icon-badge--${getLayerVisual(layer.id)!.tone}`"
              aria-hidden="true"
            >
              <span
                class="rp-layers__icon"
                :style="{ '--rp-layer-icon': `url('${getLayerVisual(layer.id)!.icon}')` }"
              ></span>
            </span>
            <span class="rp-layers__layer-copy">
              <span class="rp-layers__layer-name">{{ layer.name }}</span>
              <span v-if="getLayerVisual(layer.id)" class="rp-layers__layer-sub">
                {{ getLayerVisual(layer.id)!.subtitle }}
              </span>
            </span>
          </button>

          <span class="rp-layers__meta-cell rp-layers__tabular">
            <span class="rp-layers__count-pill">
              {{ categoriesForLayer(layer.name).length }}
              {{ categoriesForLayer(layer.name).length === 1 ? 'category' : 'categories' }}
            </span>
          </span>

          <span class="rp-layers__meta-cell rp-layers__tabular">
            {{ datapointCountForLayer(layer.name) }}
            {{ datapointCountForLayer(layer.name) === 1 ? 'datapoint' : 'datapoints' }}
          </span>

          <div class="rp-layers__weight-cell">
            <input
              type="number"
              min="0"
              max="1"
              step="0.05"
              :value="layer.weight.toFixed(2)"
              :aria-label="`${layer.name} weight`"
              class="rp-layers__weight-input rp-layers__tabular"
              @input="onLayerWeightInput(layer, $event)"
            />
          </div>
        </div>

        <!-- Level 2: Nested Category Table -->
        <div
          v-if="isLayerExpanded(layer)"
          :id="`rp-layer-panel-${layer.id}`"
          class="rp-layers__cat-panel"
        >
          <div class="rp-layers__nested-card">
            <div class="rp-layers__cat-head">
              <span class="rp-layers__nested-th">Category</span>
              <span class="rp-layers__nested-th">Datapoints</span>
              <span class="rp-layers__nested-th">Weight</span>
              <span class="rp-layers__nested-th">Status</span>
            </div>

            <div class="rp-layers__cat-list">
              <div
                v-for="cat in categoriesForLayer(layer.name)"
                :key="cat.id"
                class="rp-layers__cat-group"
              >
                <div
                  class="rp-layers__cat-row"
                  :class="{ 'rp-layers__cat-row--open': isCategoryExpanded(cat) }"
                >
                  <button
                    type="button"
                    class="rp-layers__cat-expand"
                    :aria-expanded="isCategoryExpanded(cat)"
                    :aria-controls="`rp-cat-panel-${cat.id}`"
                    @click="toggleCategory(cat.id)"
                  >
                    <img
                      src="/icons/ui-actions/chevron-right.svg"
                      alt=""
                      aria-hidden="true"
                      class="rp-layers__chevron"
                      :class="{ 'rp-layers__chevron--open': isCategoryExpanded(cat) }"
                    />
                    <span class="rp-layers__cat-name">{{ cat.name }}</span>
                  </button>

                  <div class="rp-layers__cat-dp">
                    <button
                      type="button"
                      class="rp-layers__dp-link rp-layers__tabular"
                      @click="toggleCategory(cat.id)"
                    >
                      {{ datapointsForCategory(layer.name, cat.name).length }}
                      {{ datapointsForCategory(layer.name, cat.name).length === 1 ? 'datapoint' : 'datapoints' }}
                    </button>
                  </div>

                  <div class="rp-layers__cat-weight">
                    <input
                      type="number"
                      min="0"
                      max="1"
                      step="0.01"
                      :value="formatWeightDisplay(cat.weight)"
                      :aria-label="`${cat.name} weight`"
                      class="rp-layers__weight-input rp-layers__weight-input--cat rp-layers__tabular"
                      @input="onCategoryWeightInput(cat, $event)"
                    />
                  </div>

                  <div class="rp-layers__cat-actions">
                    <label class="rp-layers__switch" :title="isCategoryActive(cat) ? 'Active' : 'Inactive'">
                      <input
                        type="checkbox"
                        role="switch"
                        :checked="isCategoryActive(cat)"
                        :aria-label="`Toggle ${cat.name} active status`"
                        @change="toggleCategoryStatus(cat)"
                      />
                      <span class="rp-layers__switch-track" aria-hidden="true"></span>
                    </label>
                  </div>
                </div>

                <!-- Level 3: Nested Datapoints Table -->
                <div
                  v-if="isCategoryExpanded(cat)"
                  :id="`rp-cat-panel-${cat.id}`"
                  class="rp-layers__dp-panel"
                >
                  <div class="rp-layers__dp-card">
                    <div class="rp-layers__dp-head">
                      <span class="rp-layers__dp-th">Code</span>
                      <span class="rp-layers__dp-th">Datapoint</span>
                      <span class="rp-layers__dp-th">What is good</span>
                      <span class="rp-layers__dp-th">Weight</span>
                      <span class="rp-layers__dp-th">Status</span>
                    </div>

                    <div
                      v-if="datapointsForCategory(layer.name, cat.name).length === 0"
                      class="rp-layers__dp-empty"
                    >
                      No datapoints in this category yet.
                    </div>

                    <div
                      v-for="dp in datapointsForCategory(layer.name, cat.name)"
                      :key="dp.id"
                      class="rp-layers__dp-row-wrap"
                      :data-inactive="!dp.active ? 'true' : 'false'"
                    >
                      <div class="rp-layers__dp-row">
                        <span class="rp-layers__dp-code rp-layers__tabular">{{ dp.code }}</span>

                        <button
                          type="button"
                          class="rp-layers__dp-name-btn"
                          :aria-expanded="Boolean(expandedDatapoints[dp.id])"
                          @click="toggleDatapoint(dp.id)"
                        >
                          {{ dp.name }}
                        </button>

                        <span class="rp-layers__dp-good">
                          {{ dp.whatIsGood.startsWith('Best in the middle') ? 'Best in the middle' : dp.whatIsGood }}
                        </span>

                        <div class="rp-layers__dp-weight">
                          <input
                            type="number"
                            min="0"
                            max="1"
                            step="0.01"
                            :value="formatWeightDisplay(dp.weight)"
                            :aria-label="`${dp.name} weight`"
                            class="rp-layers__weight-input rp-layers__weight-input--dp rp-layers__tabular"
                            @input="onDatapointWeightInput(dp, $event)"
                          />
                        </div>

                        <div class="rp-layers__dp-status">
                          <label class="rp-layers__switch" :title="dp.active ? 'Active' : 'Inactive'">
                            <input
                              type="checkbox"
                              role="switch"
                              :checked="dp.active"
                              :aria-label="`Toggle ${dp.name} active status`"
                              @change="toggleDatapointStatus(dp)"
                            />
                            <span class="rp-layers__switch-track" aria-hidden="true"></span>
                          </label>
                        </div>
                      </div>

                      <p v-if="expandedDatapoints[dp.id]" class="rp-layers__dp-def">
                        {{ dp.definition }}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div v-if="!hasFilter" class="rp-layers__cat-footer">
              <form
                class="rp-layers__add-cat"
                @submit.prevent="handleAddCategory(layer.name)"
              >
                <input
                  v-model="newCategoryNames[layer.name]"
                  type="text"
                  placeholder="Category name"
                  :aria-label="`Category name for ${layer.name}`"
                  class="rp-layers__add-input"
                />
                <Button
                  type="submit"
                  variant="outline"
                  color="neutral"
                  size="small"
                  :disabled="!newCategoryNames[layer.name]?.trim()"
                >
                  Add category
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>

      <div class="rp-layers__tfoot rp-layers__tabular">
        <span>
          {{ draftProfile.layers.length }} layers · {{ draftProfile.categories.length }} categories ·
          {{ activeDatapointCount }} / {{ draftProfile.datapoints.length }} active datapoints
        </span>
        <span :data-invalid="!isLayerWeightValid ? 'true' : 'false'" class="rp-layers__tfoot-sum">
          Total layer weight: {{ draftLayerWeightSum.toFixed(2) }}
        </span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.rp-layers {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  min-width: 0;
}

.rp-layers__tabular {
  font-variant-numeric: tabular-nums;
}

.rp-layers__sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* Toolbar */
.rp-layers__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
}

.rp-layers__filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-2);
  flex: 1 1 320px;
}

.rp-layers__search-wrap {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1 1 240px;
  max-width: 340px;
}

.rp-layers__search-icon {
  position: absolute;
  left: var(--primitives-padding-3);
  width: var(--primitives-padding-4);
  height: var(--primitives-padding-4);
  background: var(--semantic-text-ach-color-text-secondary);
  mask: url('/icons/ui-actions/search.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/search.svg') center / contain no-repeat;
  pointer-events: none;
}

.rp-layers__search-input {
  box-sizing: border-box;
  width: 100%;
  height: var(--primitives-padding-8);
  padding: 0 var(--primitives-padding-3) 0 var(--primitives-padding-9);
  border: var(--primitives-border-width-default) solid var(--component-input-border);
  border-radius: var(--primitives-border-radius-xs);
  background: var(--component-input-background);
  color: var(--component-input-text);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
}

.rp-layers__search-input:focus-visible {
  border-color: var(--component-input-border-focus);
  outline: var(--primitives-border-width-2) solid var(--component-input-border-focus);
  outline-offset: 1px;
}

.rp-layers__select-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.rp-layers__select {
  box-sizing: border-box;
  height: var(--primitives-padding-8);
  padding: 0 var(--primitives-padding-8) 0 var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-input-border);
  border-radius: var(--primitives-border-radius-xs);
  background: var(--component-input-background);
  color: var(--component-input-text);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
  appearance: none;
  cursor: pointer;
}

.rp-layers__select-chevron {
  position: absolute;
  right: var(--primitives-padding-2);
  width: var(--primitives-padding-4);
  height: var(--primitives-padding-4);
  opacity: 0.65;
  pointer-events: none;
}

.rp-layers__weight-summary {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-xs);
}

.rp-layers__weight-summary[data-invalid='true'],
.rp-layers__tfoot-sum[data-invalid='true'] {
  color: var(--semantic-fg-warning-ach-color-fg-warning-muted);
  font-weight: 600;
}

/* AG Grid-inspired flat table (no nested card-inside-card boxes) */
.rp-layers__grid {
  display: flex;
  flex-direction: column;
  overflow-x: auto;
  background: var(--component-card-background);
}

.rp-layers__thead {
  display: grid;
  grid-template-columns: minmax(240px, 1.6fr) 128px 128px 116px;
  align-items: center;
  border: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--component-table-header-text);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
}

.rp-layers__th {
  position: relative;
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  white-space: nowrap;
}

.rp-layers__th + .rp-layers__th::before {
  content: '';
  position: absolute;
  top: 25%;
  bottom: 25%;
  left: 0;
  width: 1px;
  background: var(--component-table-cell-divider);
}

.rp-layers__th--layer {
  padding-left: var(--primitives-padding-4);
}

.rp-layers__empty {
  padding: var(--primitives-padding-8);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  text-align: center;
}

.rp-layers__group {
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
}

.rp-layers__group:last-of-type {
  border-bottom: 0;
}

.rp-layers__layer-row {
  display: grid;
  grid-template-columns: minmax(240px, 1.6fr) 128px 128px 116px;
  align-items: center;
  background: var(--component-card-background);
  transition: background var(--semantic-motion-duration-fast) ease;
}

.rp-layers__layer-row:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.rp-layers__layer-row--open {
  background: var(--component-card-background);
}

.rp-layers__layer-row--open:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.rp-layers__expand-btn {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-3) var(--primitives-padding-3) var(--primitives-padding-3) var(--primitives-padding-4);
  border: 0;
  background: none;
  color: var(--semantic-text-ach-color-text-default);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.rp-layers__expand-btn:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: -2px;
  border-radius: var(--primitives-border-radius-xs);
}

.rp-layers__drag-icon {
  width: var(--primitives-padding-4);
  height: var(--primitives-padding-4);
  flex: 0 0 auto;
  opacity: 0.4;
}

.rp-layers__chevron {
  width: var(--primitives-padding-4);
  height: var(--primitives-padding-4);
  flex: 0 0 auto;
  transition: transform var(--semantic-motion-duration-fast) ease;
}

.rp-layers__chevron--open {
  transform: rotate(90deg);
}

/* Distinct layer icon badges */
.rp-layers__icon-badge {
  display: grid;
  width: var(--primitives-padding-9);
  height: var(--primitives-padding-9);
  flex: 0 0 var(--primitives-padding-9);
  place-items: center;
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--semantic-text-ach-color-text-default);
}

.rp-layers__icon {
  display: block;
  width: 18px;
  height: 18px;
  background: currentColor;
  mask: var(--rp-layer-icon) center / contain no-repeat;
  -webkit-mask: var(--rp-layer-icon) center / contain no-repeat;
}

.rp-layers__layer-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
}

.rp-layers__layer-name {
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-xs);
  letter-spacing: 0.02em;
}

.rp-layers__layer-sub {
  overflow: hidden;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rp-layers__meta-cell {
  padding: 0 var(--primitives-padding-3);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  white-space: nowrap;
}

.rp-layers__count-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px var(--primitives-padding-2);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
}

.rp-layers__weight-cell {
  display: flex;
  align-items: center;
  padding: 0 var(--primitives-padding-3);
}

.rp-layers__weight-input {
  box-sizing: border-box;
  width: 84px;
  height: var(--primitives-padding-7);
  padding: 0 var(--primitives-padding-2);
  border: var(--primitives-border-width-default) solid var(--component-input-border);
  border-radius: var(--primitives-border-radius-xs);
  background: var(--component-input-background);
  color: var(--component-input-text);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
}

.rp-layers__weight-input--cat,
.rp-layers__weight-input--dp {
  width: 88px;
}

.rp-layers__weight-input:focus-visible {
  border-color: var(--component-input-border-focus);
  outline: var(--primitives-border-width-2) solid var(--component-input-border-focus);
  outline-offset: 1px;
}

/* Level 2: Nested Category Table (AG Grid flat style, no card-inside-card) */
.rp-layers__cat-panel {
  padding: var(--primitives-padding-1) var(--primitives-padding-4) var(--primitives-padding-4) var(--primitives-padding-10);
  background: var(--component-card-background);
}

.rp-layers__nested-card {
  background: var(--component-card-background);
}

.rp-layers__cat-head {
  display: grid;
  grid-template-columns: minmax(180px, 1fr) 128px 116px 76px;
  align-items: center;
  border-radius: var(--primitives-border-radius-sm);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--component-table-header-text);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
}

.rp-layers__nested-th {
  position: relative;
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
}

.rp-layers__nested-th + .rp-layers__nested-th::before {
  content: '';
  position: absolute;
  top: 25%;
  bottom: 25%;
  left: 0;
  width: 1px;
  background: var(--component-table-cell-divider);
}

.rp-layers__nested-th--actions {
  text-align: right;
}

.rp-layers__cat-list {
  display: flex;
  flex-direction: column;
}

.rp-layers__cat-group {
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
}

.rp-layers__cat-group:last-child {
  border-bottom: 0;
}

.rp-layers__cat-row {
  display: grid;
  grid-template-columns: minmax(180px, 1fr) 128px 116px 76px;
  align-items: center;
}

.rp-layers__cat-row:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.rp-layers__cat-row--open {
  background: var(--component-card-background);
}

.rp-layers__cat-row--open:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.rp-layers__cat-expand {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  border: 0;
  background: none;
  color: var(--semantic-text-ach-color-text-default);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.rp-layers__cat-name {
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-sm);
}

.rp-layers__cat-dp,
.rp-layers__cat-weight {
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
}

.rp-layers__cat-actions {
  display: flex;
  justify-content: flex-start;
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
}

.rp-layers__dp-link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--semantic-text-ach-color-text-link);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-xs);
  cursor: pointer;
}

.rp-layers__dp-link:hover {
  text-decoration: underline;
}

/* Level 3: Nested Datapoints Table (flat on white, no extra box) */
.rp-layers__dp-panel {
  padding: var(--primitives-padding-1) 0 var(--primitives-padding-3) var(--primitives-padding-6);
  background: var(--component-card-background);
}

.rp-layers__dp-card {
  background: var(--component-card-background);
}

.rp-layers__dp-head {
  display: grid;
  grid-template-columns: 84px minmax(180px, 1.4fr) 136px 108px 76px;
  align-items: center;
  border-radius: var(--primitives-border-radius-sm);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--component-table-header-text);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
}

.rp-layers__dp-th {
  position: relative;
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
}

.rp-layers__dp-th + .rp-layers__dp-th::before {
  content: '';
  position: absolute;
  top: 25%;
  bottom: 25%;
  left: 0;
  width: 1px;
  background: var(--component-table-cell-divider);
}

.rp-layers__dp-empty {
  padding: var(--primitives-padding-4);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  text-align: center;
}

.rp-layers__dp-row-wrap {
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
}

.rp-layers__dp-row-wrap:last-child {
  border-bottom: 0;
}

.rp-layers__dp-row-wrap[data-inactive='true'] {
  opacity: 0.65;
}

.rp-layers__dp-row {
  display: grid;
  grid-template-columns: 84px minmax(180px, 1.4fr) 136px 108px 76px;
  align-items: center;
}

.rp-layers__dp-row:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.rp-layers__dp-code {
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
}

.rp-layers__dp-name-btn {
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  border: 0;
  background: none;
  color: var(--semantic-text-ach-color-text-default);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  text-align: left;
  cursor: pointer;
}

.rp-layers__dp-name-btn:hover {
  color: var(--semantic-text-ach-color-text-link);
}

.rp-layers__dp-good {
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
}

.rp-layers__dp-status,
.rp-layers__dp-weight {
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
}

.rp-layers__dp-def {
  margin: 0;
  padding: 0 var(--primitives-padding-3) var(--primitives-padding-3) calc(84px + var(--primitives-padding-3));
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-sm);
}

/* Switch */
.rp-layers__switch {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.rp-layers__switch input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
}

.rp-layers__switch-track {
  position: relative;
  width: 28px;
  height: 16px;
  flex: 0 0 28px;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-switch-background-unchecked);
  transition: background var(--semantic-motion-duration-fast) ease;
}

.rp-layers__switch-track::after {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-switch-toggle-default);
  transition: transform var(--semantic-motion-duration-fast) ease;
}

.rp-layers__switch input:checked + .rp-layers__switch-track {
  background: var(--component-switch-background-checked);
}

.rp-layers__switch input:checked + .rp-layers__switch-track::after {
  transform: translateX(12px);
}

.rp-layers__switch-text {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
}

.rp-layers__switch-text[data-active='true'] {
  color: var(--semantic-text-ach-color-text-default);
}

.rp-layers__icon-btn {
  display: inline-grid;
  width: var(--primitives-padding-6);
  height: var(--primitives-padding-6);
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-xs);
  background: transparent;
  cursor: pointer;
}

.rp-layers__icon-btn img {
  width: 14px;
  height: 14px;
  opacity: 0.65;
}

.rp-layers__icon-btn:hover {
  background: var(--semantic-bg-ach-color-bg-surface-active);
}

.rp-layers__cat-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-3) var(--primitives-padding-3) 0;
  border-top: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
}

.rp-layers__add-cat {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.rp-layers__add-input {
  box-sizing: border-box;
  width: 220px;
  height: var(--primitives-padding-8);
  padding: 0 var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-input-border);
  border-radius: var(--primitives-border-radius-xs);
  background: var(--component-input-background);
  color: var(--component-input-text);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
}

/* Grid footer bar */
.rp-layers__tfoot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  border-top: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
}

@media (prefers-reduced-motion: reduce) {
  .rp-layers__chevron,
  .rp-layers__layer-row,
  .rp-layers__switch-track,
  .rp-layers__switch-track::after {
    transition: none;
  }
}
</style>
