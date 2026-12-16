<script setup lang="ts">
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'

export interface DocStepSummary {
  id: string
  label: string
  readyCount: number
  total: number
  complete: boolean
}

defineProps<{
  steps: DocStepSummary[]
  activeStepId: string
}>()

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ select: [stepId: string] }>()

function pick(stepId: string) {
  emit('select', stepId)
  open.value = false
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      :show-close="false"
      class="gap-0 overflow-hidden p-0"
      style="--ach-dialog-width: min(100% - 2rem, 27.5rem); --ach-dialog-max-width: 27.5rem"
    >
      <div class="doc-group-dialog">
        <div class="doc-group-dialog__header">
          <div class="doc-group-dialog__heading">
            <DialogTitle class="doc-group-dialog__title">Document steps</DialogTitle>
            <DialogDescription class="doc-group-dialog__desc">
              Go to any step. You can complete them in any order.
            </DialogDescription>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Close" @click="open = false">
            <img class="doc-group-dialog__close-icon" src="/icons/ui-actions/close.svg" alt="" aria-hidden="true" />
          </Button>
        </div>

        <ul class="doc-group-dialog__list">
          <li v-for="entry in steps" :key="entry.id">
            <button
              type="button"
              class="doc-group-dialog__item"
              :aria-current="entry.id === activeStepId ? 'step' : undefined"
              @click="pick(entry.id)"
            >
              <span
                v-if="entry.complete"
                class="doc-group-dialog__icon doc-group-dialog__icon--done"
                style="--mask-icon: url('/icons/ui-actions/check-circle.svg')"
                aria-hidden="true"
              ></span>
              <span v-else class="doc-group-dialog__circle" aria-hidden="true"></span>

              <span class="doc-group-dialog__name">{{ entry.label }}</span>
              <span v-if="entry.total > 0" class="doc-group-dialog__count">{{ entry.readyCount }}/{{ entry.total }}</span>
              <span v-else class="doc-group-dialog__count">{{ entry.complete ? 'Done' : 'Required' }}</span>
            </button>
          </li>
        </ul>
      </div>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.doc-group-dialog {
  padding: var(--primitives-padding-5);
  font-family: var(--primitives-font-families-body), sans-serif;
}

.doc-group-dialog__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--primitives-padding-4);
}

.doc-group-dialog__heading {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.doc-group-dialog__title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-xl);
  font-weight: 700;
  line-height: var(--primitives-line-heights-xl);
}

.doc-group-dialog__desc {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.doc-group-dialog__close-icon {
  width: 18px;
  height: 18px;
}

.doc-group-dialog__list {
  display: flex;
  flex-direction: column;
  margin: var(--primitives-padding-3) calc(-1 * var(--primitives-padding-2)) 0;
  padding: 0;
  list-style: none;
}

.doc-group-dialog__item {
  display: flex;
  width: 100%;
  align-items: center;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-3) var(--primitives-padding-2);
  border: 0;
  border-radius: var(--primitives-border-radius-md);
  background: transparent;
  color: var(--semantic-text-ach-color-text-default);
  cursor: pointer;
  font-family: inherit;
  text-align: left;
}

.doc-group-dialog__item:hover,
.doc-group-dialog__item[aria-current="step"] {
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.doc-group-dialog__item:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: -2px;
}

.doc-group-dialog__icon {
  display: block;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  background: currentColor;
  mask: var(--mask-icon) center / contain no-repeat;
  -webkit-mask: var(--mask-icon) center / contain no-repeat;
}

.doc-group-dialog__icon--done {
  color: var(--semantic-icon-success-ach-color-icon-success);
}

.doc-group-dialog__circle {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  border: 2px dashed var(--semantic-border-ach-color-border-strong);
  border-radius: var(--primitives-border-radius-infinite);
}

.doc-group-dialog__name {
  min-width: 0;
  flex: 1;
  font-size: var(--primitives-font-sizes-md);
  font-weight: 500;
  line-height: var(--primitives-line-heights-md);
}

.doc-group-dialog__count {
  flex-shrink: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-variant-numeric: tabular-nums;
  line-height: var(--primitives-line-heights-xs);
}
</style>
