<script setup lang="ts">
import { computed } from 'vue'

/**
 * A score the partner has not shared: the shape of a score and its band, blurred in neutral grey.
 * It reads as "there is a score you cannot see yet" without hinting at any band colour.
 */
const props = withDefaults(defineProps<{ seed?: string; size?: 'md' | 'lg'; label?: string }>(), {
  seed: '',
  size: 'md',
  label: 'Score hidden until they share it',
})

const number = computed(() => {
  const hash = [...props.seed].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7)
  return (1.6 + (hash % 30) / 10).toFixed(1)
})
</script>

<template>
  <span class="blur-score" :data-size="size">
    <span class="blur-score__shape" aria-hidden="true">
      <span class="blur-score__chip">
        <span class="blur-score__dot"></span>Band
      </span>
      <span class="blur-score__number">{{ number }}</span>
    </span>
    <span class="sr-only">{{ label }}</span>
  </span>
</template>

<style scoped>
.blur-score {
  display: inline-flex;
  align-items: center;
}

.blur-score__shape {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-2);
  color: var(--semantic-text-ach-color-text-secondary);
  filter: blur(4px);
  opacity: 0.85;
  user-select: none;
}

.blur-score__number {
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-md);
  font-weight: 700;
  line-height: var(--primitives-line-heights-md);
}

.blur-score[data-size='lg'] .blur-score__number {
  font-size: var(--primitives-font-sizes-2xl);
  line-height: var(--primitives-line-heights-2xl);
}

.blur-score__chip {
  display: inline-flex;
  align-items: center;
  gap: var(--primitives-padding-1);
  padding: 2px var(--primitives-padding-2);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--semantic-bg-ach-color-bg-surface-active);
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-3xs);
}

.blur-score__dot {
  width: var(--primitives-padding-2);
  height: var(--primitives-padding-2);
  flex: 0 0 var(--primitives-padding-2);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-icon-ach-color-icon-subtle);
}
</style>
