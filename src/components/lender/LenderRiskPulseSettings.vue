<script setup lang="ts">
import LenderRiskPulseDatapointsView from './LenderRiskPulseDatapointsView.vue'
import LenderRiskPulseLayersView from './LenderRiskPulseLayersView.vue'

const props = defineProps<{
  section: 'risk-pulse-layers' | 'risk-pulse-datapoints'
}>()
</script>

<template>
  <LenderRiskPulseLayersView v-if="props.section === 'risk-pulse-layers'" />
  <LenderRiskPulseDatapointsView v-else />
</template>
