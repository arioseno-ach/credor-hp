<script setup lang="ts">
import { ref } from 'vue'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useSnackbar } from '@/composables/useSnackbar'
import { useLenderRiskPulseConfig } from '@/lib/lender/risk-pulse-config'
import type { LenderRiskCategoryConfig, LenderRiskLayerConfig } from '@/lib/lender/types'

const snackbar = useSnackbar()
const {
  profiles,
  draftProfile,
  isDraftDirty,
  markDirty,
  selectScoringProfile,
  saveDraftScoringProfile,
  addDraftLayer,
  addDraftCategory,
  removeDraftCategory,
} = useLenderRiskPulseConfig()

const expandedLayers = ref<Record<string, boolean>>({
  portfolio: true,
  'value-chain': false,
  'trade-network': false,
  borrower: false,
  transaction: false,
})

const newCategoryNames = ref<Record<string, string>>({})

// Add layer dialog
const addLayerDialogOpen = ref(false)
const newLayerName = ref('')
const newLayerWeight = ref(0.2)

function toggleLayer(layerId: string) {
  expandedLayers.value[layerId] = !expandedLayers.value[layerId]
}

function categoriesForLayer(layerName: string): LenderRiskCategoryConfig[] {
  return draftProfile.value.categories.filter((cat) => cat.layerName === layerName)
}

function formatWeightDisplay(weight: number): string {
  if (weight === 0) return '0.00'
  return Number(weight.toFixed(6)).toString()
}

function onProfileChange(event: Event) {
  const nextId = (event.target as HTMLSelectElement).value
  const switched = selectScoringProfile(nextId)
  if (!switched) return
  snackbar.show({
    variant: 'success',
    title: 'Profile switched',
    description: `Active profile: ${switched.name}.`,
  })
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

function handleAddCategory(layerName: string) {
  const raw = newCategoryNames.value[layerName] ?? ''
  if (!raw.trim()) return
  const created = addDraftCategory(layerName, raw)
  if (!created) return
  newCategoryNames.value[layerName] = ''
}

function handleDeleteCategory(cat: LenderRiskCategoryConfig) {
  removeDraftCategory(cat.id)
}

function handleSave() {
  const saved = saveDraftScoringProfile()
  snackbar.show({
    variant: 'success',
    title: 'Saved',
    description: `Layer and category weights saved for ${saved.name}.`,
  })
}

function openAddLayerDialog() {
  newLayerName.value = ''
  newLayerWeight.value = 0.2
  addLayerDialogOpen.value = true
}

function handleCreateLayer() {
  if (!newLayerName.value.trim()) return
  const created = addDraftLayer(newLayerName.value, newLayerWeight.value)
  if (!created) return
  expandedLayers.value[created.id] = true
  addLayerDialogOpen.value = false
}
</script>

<template>
  <section class="rp-layers" aria-labelledby="rp-layers-heading">
    <div class="rp-layers__top">
      <h2 id="rp-layers-heading" class="rp-layers__title">Layer and Category</h2>
      <Button
        type="button"
        variant="default"
        color="primary"
        size="small"
        @click="openAddLayerDialog"
      >
        Add layer
      </Button>
    </div>

    <div class="rp-layers__toolbar">
      <div class="rp-layers__select-wrap">
        <select
          :value="draftProfile.id"
          aria-label="Scoring profile"
          class="rp-layers__select"
          @change="onProfileChange"
        >
          <option v-for="prof in profiles" :key="prof.id" :value="prof.id">
            {{ prof.name }}
          </option>
        </select>
        <img
          src="/icons/ui-actions/expand-more.svg"
          alt=""
          aria-hidden="true"
          class="rp-layers__select-chevron"
        />
      </div>
    </div>

    <div class="rp-layers__table" role="region" aria-label="Layer and Category">
      <div class="rp-layers__thead">
        <span class="rp-layers__col-layer">Layer</span>
        <span class="rp-layers__col-weight">Weight</span>
      </div>

      <div
        v-for="layer in draftProfile.layers"
        :key="layer.id"
        class="rp-layers__group"
      >
        <div class="rp-layers__layer-row">
          <button
            type="button"
            class="rp-layers__expand-btn"
            :aria-expanded="Boolean(expandedLayers[layer.id])"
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
              :class="{ 'rp-layers__chevron--open': expandedLayers[layer.id] }"
            />
            <span class="rp-layers__layer-name">{{ layer.name }}</span>
          </button>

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

        <div
          v-if="expandedLayers[layer.id]"
          :id="`rp-layer-panel-${layer.id}`"
          class="rp-layers__cat-panel"
        >
          <div class="rp-layers__cat-head">
            <span>Category</span>
            <span class="rp-layers__col-weight">Weight</span>
          </div>

          <div class="rp-layers__cat-list">
            <div
              v-for="cat in categoriesForLayer(layer.name)"
              :key="cat.id"
              class="rp-layers__cat-row"
            >
              <span class="rp-layers__cat-name">{{ cat.name }}</span>

              <div class="rp-layers__cat-controls">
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
                <button
                  type="button"
                  class="rp-layers__icon-btn"
                  :aria-label="`Delete ${cat.name}`"
                  @click="handleDeleteCategory(cat)"
                >
                  <img src="/icons/ui-actions/delete.svg" alt="" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div class="rp-layers__cat-footer">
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

            <Button
              type="button"
              variant="default"
              color="primary"
              size="small"
              :disabled="!isDraftDirty"
              @click="handleSave"
            >
              Save
            </Button>
          </div>
        </div>
      </div>
    </div>

    <Dialog v-model:open="addLayerDialogOpen">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add layer</DialogTitle>
          <DialogDescription>
            Add a new scoring layer to this RiskPulse profile.
          </DialogDescription>
        </DialogHeader>

        <form class="rp-layers__dialog-form" @submit.prevent="handleCreateLayer">
          <div class="rp-layers__dialog-field">
            <label for="new-layer-name" class="rp-layers__dialog-label">Layer name</label>
            <Input
              id="new-layer-name"
              v-model="newLayerName"
              placeholder="e.g. BUREAU & EXTERNAL"
              required
            />
          </div>

          <div class="rp-layers__dialog-field">
            <label for="new-layer-weight" class="rp-layers__dialog-label">Weight</label>
            <Input
              id="new-layer-weight"
              v-model.number="newLayerWeight"
              type="number"
              min="0"
              max="1"
              step="0.05"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" color="neutral" @click="addLayerDialogOpen = false">
              Cancel
            </Button>
            <Button type="submit" variant="default" color="primary" :disabled="!newLayerName.trim()">
              Add layer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </section>
</template>

<style scoped>
.rp-layers {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  min-width: 0;
  padding: var(--primitives-padding-5);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-md);
  background: var(--component-card-background);
}

.rp-layers__tabular {
  font-variant-numeric: tabular-nums;
}

.rp-layers__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
}

.rp-layers__title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-lg);
  font-weight: 700;
  line-height: var(--primitives-line-heights-lg);
}

.rp-layers__toolbar {
  display: flex;
  align-items: center;
}

.rp-layers__select-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-width: 200px;
}

.rp-layers__select {
  box-sizing: border-box;
  width: 100%;
  height: var(--primitives-padding-8);
  padding: 0 var(--primitives-padding-7) 0 var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-select-field-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--component-select-field-background);
  color: var(--component-select-field-text);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  appearance: none;
  cursor: pointer;
}

.rp-layers__select:focus-visible {
  border-color: var(--component-select-field-border-focus);
  outline: var(--primitives-border-width-2) solid var(--component-select-field-border-focus);
  outline-offset: 1px;
}

.rp-layers__select-chevron {
  position: absolute;
  right: var(--primitives-padding-2);
  width: var(--primitives-padding-4);
  height: var(--primitives-padding-4);
  pointer-events: none;
}

.rp-layers__table {
  display: flex;
  flex-direction: column;
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
  border-radius: var(--primitives-border-radius-sm);
  overflow: hidden;
}

.rp-layers__thead {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 128px;
  align-items: center;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-2) var(--primitives-padding-4);
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
  background: var(--semantic-bg-ach-color-bg-canvas);
  color: var(--component-table-header-text);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
}

.rp-layers__col-layer {
  padding-left: var(--primitives-padding-10);
}

.rp-layers__col-weight {
  text-align: left;
}

.rp-layers__group {
  border-bottom: var(--primitives-border-width-default) solid var(--component-table-cell-divider);
}

.rp-layers__group:last-child {
  border-bottom: 0;
}

.rp-layers__layer-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 128px;
  align-items: center;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-3) var(--primitives-padding-4);
  background: var(--component-card-background);
}

.rp-layers__expand-btn {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: var(--primitives-padding-2);
  padding: 0;
  border: 0;
  background: none;
  color: var(--semantic-text-ach-color-text-default);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.rp-layers__expand-btn:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 2px;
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

.rp-layers__layer-name {
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
  line-height: var(--primitives-line-heights-xs);
}

.rp-layers__weight-cell {
  display: flex;
  align-items: center;
}

.rp-layers__weight-input {
  box-sizing: border-box;
  width: 88px;
  height: var(--primitives-padding-7);
  padding: 0 var(--primitives-padding-2);
  border: var(--primitives-border-width-default) solid var(--component-input-border);
  border-radius: var(--primitives-border-radius-xs);
  background: var(--component-input-background);
  color: var(--component-input-text);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
}

.rp-layers__weight-input--cat {
  width: 96px;
}

.rp-layers__weight-input:focus-visible {
  border-color: var(--component-input-border-focus);
  outline: var(--primitives-border-width-2) solid var(--component-input-border-focus);
  outline-offset: 1px;
}

.rp-layers__cat-panel {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
  padding: var(--primitives-padding-2) var(--primitives-padding-4) var(--primitives-padding-4);
  background: var(--component-card-background);
}

.rp-layers__cat-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 128px;
  align-items: center;
  gap: var(--primitives-padding-3);
  padding-bottom: var(--primitives-padding-1);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
}

.rp-layers__cat-list {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-2);
}

.rp-layers__cat-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 128px;
  align-items: center;
  gap: var(--primitives-padding-3);
}

.rp-layers__cat-name {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-sm);
}

.rp-layers__cat-controls {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-2);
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
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.rp-layers__icon-btn:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 1px;
}

.rp-layers__cat-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
  padding-top: var(--primitives-padding-3);
}

.rp-layers__add-cat {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.rp-layers__add-input {
  box-sizing: border-box;
  width: 200px;
  height: var(--primitives-padding-8);
  padding: 0 var(--primitives-padding-3);
  border: var(--primitives-border-width-default) solid var(--component-input-border);
  border-radius: var(--primitives-border-radius-xs);
  background: var(--component-input-background);
  color: var(--component-input-text);
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
}

.rp-layers__add-input:focus-visible {
  border-color: var(--component-input-border-focus);
  outline: var(--primitives-border-width-2) solid var(--component-input-border-focus);
  outline-offset: 1px;
}

.rp-layers__dialog-form {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-4);
  margin-top: var(--primitives-padding-2);
}

.rp-layers__dialog-field {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.rp-layers__dialog-label {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 600;
}

@media (prefers-reduced-motion: reduce) {
  .rp-layers__chevron {
    transition: none;
  }
}
</style>
