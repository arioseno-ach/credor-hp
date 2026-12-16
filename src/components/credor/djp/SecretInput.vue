<script setup lang="ts">
import { ref } from 'vue'
import { Input } from '@/components/ui/input'

defineOptions({ inheritAttrs: false })

defineProps<{ label: string }>()
const model = defineModel<string>({ required: true })
const visible = ref(false)
</script>

<template>
  <div class="secret-input">
    <Input
      autocomplete="off"
      autocapitalize="off"
      autocorrect="off"
      spellcheck="false"
      data-1p-ignore
      data-lpignore="true"
      data-bwignore="true"
      data-form-type="other"
      :name="`ach-${$attrs.id}`"
      v-bind="$attrs"
      v-model="model"
      type="text"
      :style="visible ? undefined : '-webkit-text-security: disc'"
      class="secret-input__field"
    />
    <button
      type="button"
      class="secret-input__toggle"
      :aria-label="`${visible ? 'Hide' : 'Show'} ${label}`"
      :aria-pressed="visible"
      @click="visible = !visible"
    >
      <span
        class="secret-input__icon"
        :style="{
          '--mask-icon': visible
            ? `url('/icons/common-actions/visibility-off.svg')`
            : `url('/icons/common-actions/visibility.svg')`,
        }"
        aria-hidden="true"
      ></span>
    </button>
  </div>
</template>

<style scoped>
.secret-input {
  position: relative;
}

.secret-input__field {
  padding-right: 40px;
}

.secret-input__toggle {
  position: absolute;
  top: 50%;
  right: 6px;
  display: grid;
  width: 28px;
  height: 28px;
  transform: translateY(-50%);
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-infinite);
  background: transparent;
  color: var(--semantic-icon-ach-color-icon-secondary);
  cursor: pointer;
}

.secret-input__toggle:hover {
  background: var(--semantic-bg-ach-color-bg-surface-hover);
}

.secret-input__toggle:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
}

.secret-input__icon {
  display: block;
  width: 20px;
  height: 20px;
  background: currentColor;
  mask: var(--mask-icon) center / contain no-repeat;
  -webkit-mask: var(--mask-icon) center / contain no-repeat;
}
</style>
