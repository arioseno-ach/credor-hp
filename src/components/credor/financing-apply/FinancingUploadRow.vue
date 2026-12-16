<script setup lang="ts">
import { Button } from '@/components/ui/button'
import type { DocumentItem } from '@/components/credor/financing-submit/requirements'

defineProps<{
  item: DocumentItem
  ready: boolean
  uploading: boolean
  replacing: boolean
  busy: boolean
  fileName: string
}>()

const emit = defineEmits<{
  upload: []
  replace: []
  view: []
}>()
</script>

<template>
  <li class="upload-row">
    <div class="upload-row__info">
      <p class="upload-row__label">
        <span>{{ item.label }}</span>
        <span class="upload-row__tag" :class="{ 'upload-row__tag--required': !item.optional }">
          {{ item.optional ? 'Optional' : 'Required' }}
        </span>
      </p>

      <div v-if="uploading || replacing" class="upload-row__progress-wrap">
        <p class="upload-row__progress-text upload-row__tabular">
          {{ replacing ? 'Replacing' : 'Uploading' }} {{ fileName }}…
        </p>
        <div class="upload-row__progress-track" aria-hidden="true">
          <div class="upload-row__progress-fill"></div>
        </div>
      </div>

      <button
        v-else-if="ready"
        type="button"
        class="upload-row__file-link"
        :aria-label="`View ${fileName}`"
        @click="emit('view')"
      >
        <span
          class="upload-row__mask-icon upload-row__check-icon"
          style="--mask-icon: url('/icons/ui-actions/check-circle.svg')"
          aria-hidden="true"
        ></span>
        <span class="upload-row__file-name">{{ fileName }}</span>
      </button>

      <p v-else class="upload-row__empty">
        Not attached. PDF, JPG or PNG, max 2 MB
      </p>
    </div>

    <div class="upload-row__actions">
      <template v-if="ready && !uploading && !replacing">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          :aria-label="`View ${item.label}`"
          @click="emit('view')"
        >
          <img class="upload-row__action-icon" src="/icons/common-actions/visibility.svg" alt="" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          :disabled="busy"
          :aria-label="`Replace ${item.label}`"
          @click="emit('replace')"
        >
          <img class="upload-row__action-icon" src="/icons/photo-image/edit.svg" alt="" aria-hidden="true" />
        </Button>
      </template>

      <Button
        v-else-if="!uploading && !replacing"
        type="button"
        variant="outline"
        color="neutral"
        size="small"
        class="apply__upload"
        :disabled="busy"
        :aria-label="`Upload ${item.label}`"
        @click="emit('upload')"
      >
        Upload
      </Button>
    </div>
  </li>
</template>

<style scoped>
.upload-row {
  display: flex;
  align-items: center;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-3) 0;
}

.upload-row__info {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.upload-row__label {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 var(--primitives-padding-2);
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 500;
  line-height: var(--primitives-line-heights-sm);
}

.upload-row__tag {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 400;
  line-height: var(--primitives-line-heights-xs);
}

.upload-row__tag--required {
  color: var(--semantic-text-ach-color-text-secondary);
}

.upload-row__progress-wrap {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.upload-row__progress-text {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.upload-row__progress-track {
  height: 4px;
  overflow: hidden;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.upload-row__progress-fill {
  width: 68%;
  height: 100%;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-brand-ach-color-brand-default);
  animation: upload-row-indeterminate 1s ease-in-out infinite;
}

.upload-row__file-link {
  display: inline-flex;
  align-self: flex-start;
  align-items: center;
  gap: var(--primitives-padding-1);
  max-width: 100%;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-xs);
  background: transparent;
  color: var(--semantic-text-success-ach-color-text-success);
  cursor: pointer;
  font-family: inherit;
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
  text-align: left;
}

.upload-row__file-link:hover {
  text-decoration: underline;
}

.upload-row__file-link:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  outline-offset: 2px;
}

.upload-row__mask-icon {
  display: block;
  flex-shrink: 0;
  background: currentColor;
  mask: var(--mask-icon) center / contain no-repeat;
  -webkit-mask: var(--mask-icon) center / contain no-repeat;
}

.upload-row__check-icon {
  width: 14px;
  height: 14px;
}

.upload-row__file-name {
  min-width: 0;
  word-break: break-all;
}

.upload-row__empty {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.upload-row__actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: var(--primitives-padding-1);
}

.upload-row__action-icon {
  width: 18px;
  height: 18px;
}

.upload-row__tabular {
  font-variant-numeric: tabular-nums;
}

@keyframes upload-row-indeterminate {
  0% {
    transform: translateX(-40%);
  }
  50% {
    transform: translateX(40%);
  }
  100% {
    transform: translateX(-40%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .upload-row__progress-fill {
    animation: none;
  }
}
</style>
