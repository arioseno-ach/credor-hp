<script setup lang="ts">
import { ref, watch } from 'vue'
import { Checkbox } from '@/components/ui/checkbox'

const model = defineModel<boolean>({ default: false })

// Credor & Achilles guardrail: consent checkboxes are never pre-checked by default.
const agreedTerms = ref(false)
const agreedController = ref(false)
const agreedContact = ref(false)

watch([agreedTerms, agreedController, agreedContact], ([a, b, c]) => {
  model.value = a && b && c
})

watch(model, (value) => {
  if (!value && agreedTerms.value && agreedController.value && agreedContact.value) {
    agreedTerms.value = false
    agreedController.value = false
    agreedContact.value = false
  }
})

function reset() {
  agreedTerms.value = false
  agreedController.value = false
  agreedContact.value = false
  model.value = false
}

defineExpose({ reset })
</script>

<template>
  <div class="req-terms" role="group" aria-label="Terms and data processing consent">
    <Checkbox v-model="agreedTerms" class="req-terms__item">
      I agree with the
      <a href="#terms" class="req-terms__link" @click.stop.prevent>Terms &amp; Conditions</a>
      and
      <a href="#privacy" class="req-terms__link" @click.stop.prevent>Privacy Policy</a>
    </Checkbox>

    <Checkbox v-model="agreedController" class="req-terms__item">
      I confirm that I am authorized to share third-party personal data and that valid consent has been obtained or
      will be collected via the Consent Collection Service. I remain the Data Controller and fully responsible under
      applicable data protection laws (including applicable data privacy law).
    </Checkbox>

    <Checkbox v-model="agreedContact" class="req-terms__item">
      I authorize Achilles to contact my customers, end users, or counterparties directly, including via email or other
      personal communication channels, solely for the purpose of collecting and recording data processing consent on my
      behalf, in accordance with applicable data protection laws.
    </Checkbox>
  </div>
</template>

<style scoped>
.req-terms {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  padding-top: var(--primitives-padding-3);
  border-top: var(--primitives-border-width-default) solid var(--component-card-border);
}

.req-terms__item:deep(.ach-checkbox__label) {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.req-terms__link {
  border-radius: var(--primitives-border-radius-xs);
  color: var(--semantic-text-ach-color-text-link);
  font-weight: 600;
  text-decoration: none;
}

.req-terms__link:hover {
  text-decoration: underline;
}

.req-terms__link:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: var(--primitives-border-width-2);
}
</style>
