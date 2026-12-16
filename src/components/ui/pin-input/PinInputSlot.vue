<script setup lang="ts">
import type { PinInputInputProps } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import { reactiveOmit } from '@vueuse/core'
import { PinInputInput, useForwardProps } from 'reka-ui'
import { cn } from '@/lib/utils'

const props = defineProps<PinInputInputProps & { class?: HTMLAttributes['class'] }>()

const delegatedProps = reactiveOmit(props, 'class')
const forwardedProps = useForwardProps(delegatedProps)
</script>

<template>
  <PinInputInput
    data-slot="pin-input-slot"
    v-bind="forwardedProps"
    :class="cn('ach-pin-slot', props.class)"
  />
</template>

<style scoped>
.ach-pin-slot {
  position: relative;
  display: flex;
  width: 48px;
  height: 48px;
  align-items: center;
  justify-content: center;
  border: var(--primitives-border-width-default) solid var(--component-input-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--component-input-background);
  color: var(--component-input-text);
  font-size: var(--primitives-font-sizes-md);
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  text-align: center;
  outline: none;
  transition: border-color var(--semantic-motion-duration-fast) ease;
}

.ach-pin-slot:focus {
  z-index: 10;
  border-color: var(--component-input-border-focus);
  outline: var(--primitives-border-width-2) solid var(--component-input-border-focus);
  outline-offset: -1px;
}

.ach-pin-slot[aria-invalid="true"] {
  border-color: var(--component-input-border-error);
}

.ach-pin-slot[aria-invalid="true"]:focus {
  outline-color: var(--component-input-border-error);
}
</style>
