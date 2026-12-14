<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { Button } from '@/components/ui/button'
import { Pagination } from '@/components/ui/pagination'
import { useLenderRiskPulseConfig } from '@/lib/lender/risk-pulse-config'
import { getLayerVisual } from '@/lib/risk-pulse/layer-visuals'
import type { LenderRiskDatapointConfig } from '@/lib/lender/types'

const { draftProfile, markDirty } = useLenderRiskPulseConfig()

const searchQuery = ref('')
const layerFilter = ref<string>('all')
const categoryFilter = ref<string>('all')
const directionFilter = ref<string>('all')
const statusFilter = ref<'all' | 'active' | 'inactive'>('all')
const currentPage = ref(1)
const rowsPerPage = ref(15)
const expandedRowIds = ref<Record<string, boolean>>({})
const editingWeightId = ref<string | null>(null)

const layerOptions = computed(() => draftProfile.value.layers.map((l) => l.name))

const layerWeightMap = computed<Record<string, number>>(() =>
  Object.fromEntries(draftProfile.value.layers.map((layer) => [layer.name, layer.weight])),
)

const categoryWeightMap = computed<Record<string, number>>(() =>
  Object.fromEntries(
    draftProfile.value.categories.map((cat) => [`${cat.layerName}::${cat.name}`, cat.weight]),
  ),
)

const categoryOptions = computed(() => {
  const cats =
    layerFilter.value === 'all'
      ? draftProfile.value.categories
      : draftProfile.value.categories.filter((c) => c.layerName === layerFilter.value)
  return [...new Set(cats.map((c) => c.name))].sort((a, b) => a.localeCompare(b))
})

watch(layerFilter, () => {
  if (categoryFilter.value !== 'all' && !categoryOptions.value.includes(categoryFilter.value)) {
    categoryFilter.value = 'all'
  }
  currentPage.value = 1
})

watch([searchQuery, categoryFilter, directionFilter, statusFilter], () => {
  currentPage.value = 1
})

watch(
  () => draftProfile.value.id,
  () => {
    editingWeightId.value = null
  },
)

const hasActiveFilters = computed(
  () =>
    searchQuery.value.trim().length > 0 ||
    layerFilter.value !== 'all' ||
    categoryFilter.value !== 'all' ||
    directionFilter.value !== 'all' ||
    statusFilter.value !== 'all',
)

function clearFilters() {
  searchQuery.value = ''
  layerFilter.value = 'all'
  categoryFilter.value = 'all'
  directionFilter.value = 'all'
  statusFilter.value = 'all'
  currentPage.value = 1
}

function filterBy(layerName: string, categoryName?: string) {
  searchQuery.value = ''
  directionFilter.value = 'all'
  statusFilter.value = 'all'
  layerFilter.value = layerName
  categoryFilter.value = categoryName ?? 'all'
  currentPage.value = 1
}

defineExpose({
  filterBy,
})

const filteredDatapoints = computed<LenderRiskDatapointConfig[]>(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return draftProfile.value.datapoints.filter((dp) => {
    if (layerFilter.value !== 'all' && dp.layerName !== layerFilter.value) return false
    if (categoryFilter.value !== 'all' && dp.categoryName !== categoryFilter.value) return false
    if (directionFilter.value !== 'all' && dp.direction !== directionFilter.value) return false
    if (statusFilter.value === 'active' && !dp.active) return false
    if (statusFilter.value === 'inactive' && dp.active) return false
    if (q) {
      const hay = `${dp.code} ${dp.id} ${dp.name} ${dp.categoryName} ${dp.definition}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
})

const paginatedDatapoints = computed(() => {
  const start = (currentPage.value - 1) * rowsPerPage.value
  return filteredDatapoints.value.slice(start, start + rowsPerPage.value)
})

function toggleExpand(id: string) {
  expandedRowIds.value[id] = !expandedRowIds.value[id]
  if (!expandedRowIds.value[id] && editingWeightId.value === id) {
    editingWeightId.value = null
  }
}

function toggleActiveStatus(dp: LenderRiskDatapointConfig) {
  dp.active = !dp.active
  if (dp.active && dp.weight <= 0) {
    dp.weight = 0.1
  }
  markDirty()
}

async function startWeightEdit(id: string) {
  expandedRowIds.value[id] = true
  editingWeightId.value = id
  await nextTick()
  const el = document.getElementById(`dp-weight-edit-${id}`) as HTMLInputElement | null
  el?.focus()
  el?.select()
}

function onWeightChange(dp: LenderRiskDatapointConfig, event: Event) {
  const parsed = Number((event.target as HTMLInputElement).value)
  dp.weight = Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0
  markDirty()
}

function finishWeightEdit() {
  editingWeightId.value = null
}

function formatWeight(weight: number): string {
  if (weight === 0) return '0'
  return Number(weight.toFixed(6)).toString()
}

function getLayerWeight(layerName: string): string {
  const weight = layerWeightMap.value[layerName]
  if (weight === undefined) return '-'
  return weight.toFixed(2)
}

function getCategoryWeight(layerName: string, categoryName: string): string {
  const weight = categoryWeightMap.value[`${layerName}::${categoryName}`]
  if (weight === undefined) return '-'
  if (weight === 0) return '0.00'
  return Number(weight.toFixed(6)).toString()
}

function categorySharePct(dp: LenderRiskDatapointConfig): number {
  if (!dp.active || dp.weight <= 0) return 0
  const siblings = draftProfile.value.datapoints.filter(
    (item) => item.active && item.layerName === dp.layerName && item.categoryName === dp.categoryName,
  )
  const total = siblings.reduce((sum, item) => sum + Math.max(0, item.weight), 0)
  if (total <= 0) return 0
  return Math.round((dp.weight / total) * 100)
}

function layerSharePct(dp: LenderRiskDatapointConfig): number {
  const catPct = categorySharePct(dp)
  if (catPct <= 0) return 0
  const layerCats = draftProfile.value.categories.filter((c) => c.layerName === dp.layerName)
  const catTotal = layerCats.reduce((sum, c) => sum + Math.max(0, c.weight), 0)
  const cat = layerCats.find((c) => c.name === dp.categoryName)
  if (!cat || catTotal <= 0) return 0
  const catShare = cat.weight / catTotal
  return Math.round(catPct * catShare)
}
</script>

<template>
  <section class="rp-dp" aria-labelledby="rp-dp-heading">
    <h3 id="rp-dp-heading" class="rp-dp__sr-only">Datapoints</h3>

    <div v-if="hasActiveFilters" class="rp-dp__header">
      <span class="rp-dp__filter-summary rp-dp__tabular">
        Showing {{ filteredDatapoints.length }} of {{ draftProfile.datapoints.length }} datapoints
      </span>

      <div class="rp-dp__header-actions">
        <Button
          type="button"
          variant="outline"
          color="neutral"
          size="small"
          @click="clearFilters"
        >
          Clear filters
        </Button>
      </div>
    </div>

    <!-- Filter Toolbar -->
    <div class="rp-dp__filters" role="search" aria-label="Filter datapoints">
      <div class="rp-dp__search-wrap">
        <span class="rp-dp__search-icon" aria-hidden="true"></span>
        <input
          v-model="searchQuery"
          type="search"
          placeholder="Search"
          aria-label="Search datapoints"
          class="rp-dp__search-input"
        />
      </div>

      <div class="rp-dp__select-wrap">
        <select v-model="layerFilter" aria-label="Filter by layer" class="rp-dp__select">
          <option value="all">Layer</option>
          <option v-for="layer in layerOptions" :key="layer" :value="layer">
            {{ layer }}
          </option>
        </select>
        <img src="/icons/ui-actions/expand-more.svg" alt="" aria-hidden="true" class="rp-dp__chevron-sm" />
      </div>

      <div class="rp-dp__select-wrap">
        <select v-model="categoryFilter" aria-label="Filter by category" class="rp-dp__select">
          <option value="all">Category</option>
          <option v-for="cat in categoryOptions" :key="cat" :value="cat">
            {{ cat }}
          </option>
        </select>
        <img src="/icons/ui-actions/expand-more.svg" alt="" aria-hidden="true" class="rp-dp__chevron-sm" />
      </div>

      <div class="rp-dp__select-wrap">
        <select v-model="directionFilter" aria-label="Filter by what is good" class="rp-dp__select">
          <option value="all">What is good</option>
          <option value="higher">Higher is better</option>
          <option value="lower">Lower is better</option>
          <option value="middle">Best in the middle</option>
          <option value="boolean">Yes/No</option>
          <option value="category">Depends on the value</option>
        </select>
        <img src="/icons/ui-actions/expand-more.svg" alt="" aria-hidden="true" class="rp-dp__chevron-sm" />
      </div>

      <div class="rp-dp__select-wrap rp-dp__select-wrap--status">
        <select v-model="statusFilter" aria-label="Filter by status" class="rp-dp__select">
          <option value="all">Status</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <img src="/icons/ui-actions/expand-more.svg" alt="" aria-hidden="true" class="rp-dp__chevron-sm" />
      </div>
    </div>

    <!-- Datapoints Table -->
    <div class="rp-dp__table-wrap">
      <table class="rp-dp__table">
        <thead>
          <tr>
            <th scope="col" class="rp-dp__col-exp"><span class="rp-dp__sr-only">Expand</span></th>
            <th scope="col">Layer</th>
            <th scope="col">Layer weight</th>
            <th scope="col">ID</th>
            <th scope="col">Name</th>
            <th scope="col">Category</th>
            <th scope="col">Category weight</th>
            <th scope="col">Definition</th>
            <th scope="col">What is good</th>
            <th scope="col" class="rp-dp__col-status">Status</th>
            <th scope="col" class="rp-dp__col-weight">Weight</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="paginatedDatapoints.length === 0">
            <td colspan="11" class="rp-dp__empty-cell">No datapoints match the current filters.</td>
          </tr>

          <template v-for="dp in paginatedDatapoints" :key="dp.id">
            <tr
              class="rp-dp__row"
              :data-inactive="!dp.active ? 'true' : 'false'"
              :data-expanded="expandedRowIds[dp.id] ? 'true' : 'false'"
            >
              <td class="rp-dp__col-exp">
                <button
                  type="button"
                  class="rp-dp__exp-btn"
                  :aria-expanded="Boolean(expandedRowIds[dp.id])"
                  :aria-label="`Inspect ${dp.name}`"
                  @click="toggleExpand(dp.id)"
                >
                  <img
                    src="/icons/ui-actions/chevron-right.svg"
                    alt=""
                    aria-hidden="true"
                    class="rp-dp__exp-icon"
                    :class="{ 'rp-dp__exp-icon--open': expandedRowIds[dp.id] }"
                  />
                </button>
              </td>

              <td class="rp-dp__nowrap">
                <span class="rp-dp__layer-cell">
                  <span
                    v-if="getLayerVisual(dp.layerName)"
                    class="rp-dp__layer-badge"
                    :class="`rp-dp__layer-badge--${getLayerVisual(dp.layerName)!.tone}`"
                    aria-hidden="true"
                  >
                    <span
                      class="rp-dp__layer-icon"
                      :style="{ '--rp-dp-layer-icon': `url('${getLayerVisual(dp.layerName)!.icon}')` }"
                    ></span>
                  </span>
                  <span>{{ dp.layerName }}</span>
                </span>
              </td>

              <td class="rp-dp__nowrap rp-dp__tabular rp-dp__cell-ref-weight">
                {{ getLayerWeight(dp.layerName) }}
              </td>

              <td class="rp-dp__nowrap rp-dp__tabular">{{ dp.code }}</td>

              <td class="rp-dp__cell-name">
                <button
                  type="button"
                  class="rp-dp__name-btn"
                  @click="toggleExpand(dp.id)"
                >
                  {{ dp.name }}
                </button>
              </td>

              <td class="rp-dp__cell-cat">
                <span class="rp-dp__clamp">{{ dp.categoryName }}</span>
              </td>

              <td class="rp-dp__nowrap rp-dp__tabular rp-dp__cell-ref-weight">
                {{ getCategoryWeight(dp.layerName, dp.categoryName) }}
              </td>

              <td class="rp-dp__cell-def">
                <span class="rp-dp__clamp" :title="dp.definition">{{ dp.definition }}</span>
              </td>

              <td class="rp-dp__nowrap">
                {{
                  dp.whatIsGood.startsWith('Best in the middle')
                    ? 'Best in the middle'
                    : dp.whatIsGood
                }}
              </td>

              <td class="rp-dp__nowrap rp-dp__col-status">
                <label class="rp-dp__switch">
                  <input
                    type="checkbox"
                    role="switch"
                    :checked="dp.active"
                    :aria-label="`Toggle ${dp.name} active status`"
                    @change="toggleActiveStatus(dp)"
                  />
                  <span class="rp-dp__switch-track" aria-hidden="true"></span>
                  <span class="rp-dp__switch-text" :data-active="dp.active ? 'true' : 'false'">
                    {{ dp.active ? 'Active' : 'Inactive' }}
                  </span>
                </label>
              </td>

              <td class="rp-dp__nowrap rp-dp__tabular rp-dp__col-weight">
                <div class="rp-dp__weight-row">
                  <span>{{ formatWeight(dp.weight) }}</span>
                  <button
                    type="button"
                    class="rp-dp__edit-btn"
                    :aria-label="`Edit weight for ${dp.name}`"
                    @click="startWeightEdit(dp.id)"
                  >
                    <span class="rp-dp__edit-icon" aria-hidden="true"></span>
                  </button>
                </div>
              </td>
            </tr>

            <!-- Expanded Datapoint Details -->
            <tr v-if="expandedRowIds[dp.id]" class="rp-dp__detail-row">
              <td colspan="11" class="rp-dp__detail-cell">
                <div class="rp-dp__detail-grid">
                  <div class="rp-dp__detail-col">
                    <span class="rp-dp__detail-label">ID</span>
                    <span class="rp-dp__detail-value rp-dp__tabular">{{ dp.code }}</span>
                  </div>

                  <div class="rp-dp__detail-col">
                    <span class="rp-dp__detail-label">DESCRIPTION</span>
                    <p class="rp-dp__detail-desc">{{ dp.definition }}</p>
                  </div>

                  <div class="rp-dp__detail-col">
                    <span class="rp-dp__detail-label">WHAT IS GOOD</span>
                    <span class="rp-dp__detail-value">{{ dp.whatIsGood }}</span>
                  </div>

                  <div class="rp-dp__detail-col">
                    <span class="rp-dp__detail-label">WEIGHT</span>
                    <div class="rp-dp__weight-row">
                      <template v-if="editingWeightId === dp.id">
                        <input
                          :id="`dp-weight-edit-${dp.id}`"
                          type="number"
                          min="0"
                          max="1"
                          step="0.01"
                          :value="formatWeight(dp.weight)"
                          :aria-label="`Weight for ${dp.name}`"
                          class="rp-dp__weight-input rp-dp__tabular"
                          @input="onWeightChange(dp, $event)"
                          @blur="finishWeightEdit"
                          @keydown.enter="finishWeightEdit"
                          @keydown.escape="finishWeightEdit"
                        />
                      </template>
                      <template v-else>
                        <span class="rp-dp__weight-val rp-dp__tabular">
                          {{ formatWeight(dp.weight) }}
                        </span>
                        <button
                          type="button"
                          class="rp-dp__edit-btn"
                          :aria-label="`Edit weight for ${dp.name}`"
                          @click="startWeightEdit(dp.id)"
                        >
                          <span class="rp-dp__edit-icon" aria-hidden="true"></span>
                        </button>
                      </template>
                    </div>
                    <span class="rp-dp__weight-meta rp-dp__tabular">
                      {{ categorySharePct(dp) }}% in Category {{ dp.categoryName }} (weight {{ getCategoryWeight(dp.layerName, dp.categoryName) }})
                    </span>
                    <span class="rp-dp__weight-meta rp-dp__tabular">
                      {{ layerSharePct(dp) }}% in Layer {{ dp.layerName }} (weight {{ getLayerWeight(dp.layerName) }})
                    </span>
                  </div>
                </div>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>

    <footer class="rp-dp__footer">
      <Pagination
        v-model:page="currentPage"
        :total="filteredDatapoints.length"
        :items-per-page="rowsPerPage"
        label="Datapoints pagination"
      />
      <span class="rp-dp__total rp-dp__tabular">
        Total data queried: {{ filteredDatapoints.length }}
      </span>
    </footer>
  </section>
</template>

<style scoped>
.rp-dp {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  min-width: 0;
}

.rp-dp__tabular {
  font-variant-numeric: tabular-nums;
}

.rp-dp__sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.rp-dp__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
}

.rp-dp__header-actions {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.rp-dp__filter-summary {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-sm);
}

.rp-dp__filters {
  display: grid;
  grid-template-columns: minmax(180px, 1.4fr) repeat(4, minmax(110px, 1fr));
  gap: var(--primitives-padding-2);
}

.rp-dp__search-wrap {
  position: relative;
  display: flex;
  min-width: 0;
  align-items: center;
}

.rp-dp__search-icon {
  position: absolute;
  left: var(--primitives-padding-3);
  width: 14px;
  height: 14px;
  background: var(--semantic-icon-ach-color-icon-subtle);
  mask: url('/icons/ui-actions/search.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/search.svg') center / contain no-repeat;
  pointer-events: none;
}

.rp-dp__search-input {
  box-sizing: border-box;
  width: 100%;
  height: var(--primitives-padding-8);
  padding: 0 var(--primitives-padding-3) 0 var(--primitives-padding-8);
  border: var(--primitives-border-width-default) solid var(--component-search-input-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--component-search-input-background);
  color: var(--component-search-input-text);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
}

.rp-dp__search-input:focus-visible {
  border-color: var(--component-search-input-border-focus);
  outline: var(--primitives-border-width-2) solid var(--component-search-input-border-focus);
  outline-offset: 1px;
}

.rp-dp__select-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-width: 0;
}

.rp-dp__select {
  box-sizing: border-box;
  width: 100%;
  height: var(--primitives-padding-8);
  padding: 0 var(--primitives-padding-6) 0 var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-select-field-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--component-select-field-background);
  color: var(--component-select-field-text);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
  text-overflow: ellipsis;
  appearance: none;
  cursor: pointer;
}

.rp-dp__select:focus-visible {
  border-color: var(--component-select-field-border-focus);
  outline: var(--primitives-border-width-2) solid var(--component-select-field-border-focus);
  outline-offset: 1px;
}

.rp-dp__chevron-sm {
  position: absolute;
  right: var(--primitives-padding-2);
  width: var(--primitives-padding-4);
  height: var(--primitives-padding-4);
  pointer-events: none;
}

.rp-dp__table-wrap {
  overflow-x: auto;
  min-width: 0;
}

.rp-dp__table {
  width: 100%;
  min-width: 1040px;
  border-collapse: separate;
  border-spacing: 0;
  color: var(--component-table-row-text);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.rp-dp__table thead th {
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
  background: var(--component-card-background);
  color: var(--component-table-header-text);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
}

.rp-dp__table tbody td {
  padding: var(--primitives-padding-2) var(--primitives-padding-3);
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
  background: var(--component-card-background);
  vertical-align: middle;
}

.rp-dp__empty-cell {
  padding: var(--primitives-padding-6);
  color: var(--semantic-text-ach-color-text-secondary);
  text-align: center;
}

.rp-dp__col-exp {
  box-sizing: border-box;
  position: sticky;
  left: 0;
  z-index: 2;
  width: 36px;
  min-width: 36px;
  padding-right: 0;
}

.rp-dp__col-status {
  box-sizing: border-box;
  position: sticky;
  right: 96px;
  z-index: 2;
  width: 118px;
  min-width: 118px;
  border-left: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
}

.rp-dp__col-weight {
  box-sizing: border-box;
  position: sticky;
  right: 0;
  z-index: 2;
  width: 96px;
  min-width: 96px;
}

.rp-dp__table thead th.rp-dp__col-exp,
.rp-dp__table thead th.rp-dp__col-status,
.rp-dp__table thead th.rp-dp__col-weight {
  z-index: 3;
}

.rp-dp__row[data-inactive='true'] {
  color: var(--semantic-text-ach-color-text-secondary);
}

.rp-dp__row[data-expanded='true'] td {
  border-bottom-color: var(--component-table-cell-divider);
}

.rp-dp__exp-btn {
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

.rp-dp__exp-btn:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.rp-dp__exp-btn:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 1px;
}

.rp-dp__exp-icon {
  width: 14px;
  height: 14px;
  transition: transform var(--semantic-motion-duration-fast) ease;
}

.rp-dp__exp-icon--open {
  transform: rotate(90deg);
}

.rp-dp__nowrap {
  white-space: nowrap;
}

.rp-dp__layer-cell {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.rp-dp__layer-badge {
  display: inline-grid;
  width: var(--primitives-padding-5);
  height: var(--primitives-padding-5);
  flex: 0 0 var(--primitives-padding-5);
  place-items: center;
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
  border-radius: var(--primitives-border-radius-xs);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--semantic-text-ach-color-text-default);
}

.rp-dp__layer-icon {
  display: block;
  width: 12px;
  height: 12px;
  background: currentColor;
  mask: var(--rp-dp-layer-icon) center / contain no-repeat;
  -webkit-mask: var(--rp-dp-layer-icon) center / contain no-repeat;
}

.rp-dp__cell-ref-weight {
  color: var(--semantic-text-ach-color-text-secondary);
}

.rp-dp__cell-name {
  min-width: 160px;
  max-width: 210px;
}

.rp-dp__name-btn {
  padding: 0;
  border: 0;
  background: none;
  color: var(--semantic-text-ach-color-text-default);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  text-align: left;
  cursor: pointer;
}

.rp-dp__name-btn:hover {
  color: var(--semantic-text-ach-color-text-link);
}

.rp-dp__name-btn:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 2px;
  border-radius: var(--primitives-border-radius-xs);
}

.rp-dp__cell-cat {
  min-width: 150px;
  max-width: 190px;
}

.rp-dp__cell-def {
  min-width: 180px;
  max-width: 240px;
}

.rp-dp__clamp {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rp-dp__switch {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  cursor: pointer;
}

.rp-dp__switch input {
  position: absolute;
  opacity: 0;
}

.rp-dp__switch-track {
  position: relative;
  width: 32px;
  height: 18px;
  flex: 0 0 32px;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-border-ach-color-border-strong);
  transition: background var(--semantic-motion-duration-fast);
}

.rp-dp__switch-track::after {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 14px;
  height: 14px;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--component-card-background);
  content: '';
  transition: transform var(--semantic-motion-duration-fast);
}

.rp-dp__switch input:checked + .rp-dp__switch-track {
  background: var(--semantic-bg-ach-color-bg-inverse);
}

.rp-dp__switch input:checked + .rp-dp__switch-track::after {
  transform: translateX(14px);
}

.rp-dp__switch input:focus-visible + .rp-dp__switch-track {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: var(--primitives-border-width-2);
}

.rp-dp__switch-text {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
}

.rp-dp__switch-text[data-active='true'] {
  color: var(--semantic-text-ach-color-text-default);
}

.rp-dp__detail-row td.rp-dp__detail-cell {
  padding: var(--primitives-padding-4) var(--primitives-padding-3) var(--primitives-padding-4) var(--primitives-padding-8);
  background: var(--semantic-bg-ach-color-bg-canvas);
}

.rp-dp__detail-grid {
  display: grid;
  grid-template-columns: minmax(72px, 0.5fr) minmax(240px, 3fr) minmax(130px, 1fr) minmax(180px, 1.4fr);
  gap: var(--primitives-padding-5);
  align-items: start;
}

.rp-dp__detail-col {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
  min-width: 0;
}

.rp-dp__detail-label {
  color: var(--semantic-text-ach-color-text-subtle);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
  letter-spacing: 0.04em;
  line-height: var(--primitives-line-heights-2xs);
  text-transform: uppercase;
}

.rp-dp__detail-value {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-xs);
}

.rp-dp__detail-desc {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-sm);
}

.rp-dp__weight-row {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-1);
}

.rp-dp__weight-val {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-xs);
}

.rp-dp__edit-btn {
  display: inline-grid;
  width: var(--primitives-padding-5);
  height: var(--primitives-padding-5);
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-xs);
  background: transparent;
  color: var(--semantic-icon-ach-color-icon-subtle);
  cursor: pointer;
}

.rp-dp__edit-btn:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
  color: var(--semantic-icon-ach-color-icon-default);
}

.rp-dp__edit-btn:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 1px;
}

.rp-dp__edit-icon {
  display: block;
  width: 14px;
  height: 14px;
  background: currentcolor;
  mask: url('/icons/photo-image/edit.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/photo-image/edit.svg') center / contain no-repeat;
}

.rp-dp__weight-input {
  box-sizing: border-box;
  width: 80px;
  height: var(--primitives-padding-6);
  padding: 0 var(--primitives-padding-2);
  border: var(--primitives-border-width-default) solid var(--component-input-border-focus);
  border-radius: var(--primitives-border-radius-xs);
  background: var(--component-input-background);
  color: var(--component-input-text);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
}

.rp-dp__weight-input:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--component-input-border-focus);
  outline-offset: 1px;
}

.rp-dp__weight-meta {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.rp-dp__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-3) 0 0;
}

.rp-dp__total {
  margin-left: auto;
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
}

@media (max-width: 1100px) {
  .rp-dp__filters {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .rp-dp__filters {
    grid-template-columns: 1fr;
  }

  .rp-dp__detail-grid {
    grid-template-columns: 1fr;
    gap: var(--primitives-padding-3);
  }
}

@media (prefers-reduced-motion: reduce) {
  .rp-dp__exp-icon,
  .rp-dp__switch-track,
  .rp-dp__switch-track::after {
    transition: none;
  }
}
</style>
