<script setup lang="ts">
import { computed } from 'vue'
import { cn } from '@/lib/utils'
import { statusConfig, type FinancingStatusKey } from './statusConfig'

const props = defineProps<{
  status: FinancingStatusKey
  label?: string
  class?: string
}>()

const config = computed(() => statusConfig[props.status])
</script>

<template>
  <span
    :class="
      cn(
        'inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap',
        config.badgeClass,
        props.class,
      )
    "
  >
    <span
      :class="cn('size-3.5 shrink-0 bg-current', config.iconClass)"
      :style="{
        mask: `url('${config.iconPath}') center / contain no-repeat`,
        WebkitMask: `url('${config.iconPath}') center / contain no-repeat`,
      }"
      aria-hidden="true"
    />
    <span>{{ label ?? config.label }}</span>
  </span>
</template>
