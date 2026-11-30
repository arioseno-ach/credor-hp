<script setup lang="ts">
import { computed, ref } from 'vue'

const props = withDefaults(
  defineProps<{
    id?: string
    suggestedEmail?: string
    sentEmails?: string[]
    disabled?: boolean
  }>(),
  {
    id: 'share-emails-input',
    suggestedEmail: '',
    sentEmails: () => [],
    disabled: false,
  },
)

const emails = defineModel<string[]>({ default: () => [] })
const draft = defineModel<string>('draft', { default: '' })

const error = ref('')
const inputEl = ref<HTMLInputElement | null>(null)

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim())
}

const showSuggestion = computed(() => {
  const candidate = props.suggestedEmail.trim().toLowerCase()
  if (!candidate) return false
  const inChips = emails.value.some((item) => item.toLowerCase() === candidate)
  const inSent = props.sentEmails.some((item) => item.toLowerCase() === candidate)
  return !inChips && !inSent
})

function addRawTokens(raw: string): boolean {
  const parts = raw
    .split(/[\s,;]+/)
    .map((part) => part.trim())
    .filter(Boolean)
  if (!parts.length) return true

  const invalid = parts.find((part) => !isValidEmail(part))
  if (invalid) {
    error.value = `"${invalid}" is not a valid email address.`
    return false
  }

  const next = [...emails.value]
  for (const part of parts) {
    if (!next.some((existing) => existing.toLowerCase() === part.toLowerCase())) {
      next.push(part)
    }
  }
  emails.value = next
  error.value = ''
  return true
}

function commitDraft(): boolean {
  const trimmed = draft.value.trim()
  if (!trimmed) {
    error.value = ''
    return true
  }
  const ok = addRawTokens(trimmed)
  if (ok) draft.value = ''
  return ok
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ',' || event.key === ';') {
    if (draft.value.trim()) {
      event.preventDefault()
      commitDraft()
    } else if (event.key === 'Enter') {
      // Prevent accidental parent form submission while focused inside the chip box.
      event.preventDefault()
    }
    return
  }

  if (event.key === 'Backspace' && !draft.value && emails.value.length > 0) {
    emails.value = emails.value.slice(0, -1)
    error.value = ''
  }
}

function onPaste(event: ClipboardEvent) {
  const pasted = event.clipboardData?.getData('text') ?? ''
  if (/[\s,;]/.test(pasted) || isValidEmail(pasted)) {
    event.preventDefault()
    const combined = `${draft.value} ${pasted}`.trim()
    if (addRawTokens(combined)) {
      draft.value = ''
    }
  }
}

function onBlur() {
  if (draft.value.trim() && isValidEmail(draft.value)) {
    commitDraft()
  }
}

function onInput() {
  if (error.value) error.value = ''
}

function removeAt(index: number) {
  if (props.disabled) return
  emails.value = emails.value.filter((_, idx) => idx !== index)
  inputEl.value?.focus()
}

function addSuggested() {
  if (props.disabled || !props.suggestedEmail) return
  if (addRawTokens(props.suggestedEmail)) {
    inputEl.value?.focus()
  }
}

function focusInput() {
  if (!props.disabled) inputEl.value?.focus()
}

function reset() {
  emails.value = []
  draft.value = ''
  error.value = ''
}

defineExpose({ commitDraft, focusInput, reset })
</script>

<template>
  <div class="email-field">
    <div class="email-field__head">
      <label :for="id" class="email-field__label">Send via email</label>
      <span class="email-field__optional">Optional</span>
    </div>

    <div
      class="email-box"
      :class="{ 'email-box--invalid': !!error, 'email-box--disabled': disabled }"
      @click="focusInput"
    >
      <span v-for="(item, index) in emails" :key="item" class="email-chip">
        <span class="email-chip__avatar" aria-hidden="true">{{ item[0]?.toUpperCase() }}</span>
        <span class="email-chip__text">{{ item }}</span>
        <button
          type="button"
          class="email-chip__remove"
          :disabled="disabled"
          :aria-label="`Remove ${item}`"
          @click.stop="removeAt(index)"
        >
          <span class="email-chip__remove-icon" aria-hidden="true"></span>
        </button>
      </span>

      <input
        :id="id"
        ref="inputEl"
        v-model="draft"
        type="email"
        multiple
        autocomplete="off"
        class="email-box__input"
        :placeholder="emails.length ? 'Add another email…' : 'Enter one or more emails, press Enter'"
        :disabled="disabled"
        :aria-invalid="!!error"
        :aria-describedby="error ? `${id}-error` : `${id}-hint`"
        @keydown="onKeydown"
        @paste="onPaste"
        @blur="onBlur"
        @input="onInput"
      >
    </div>

    <p v-if="error" :id="`${id}-error`" class="email-field__error" role="alert">{{ error }}</p>
    <div v-else :id="`${id}-hint`" class="email-field__meta">
      <span v-if="sentEmails.length" class="email-field__sent">
        Already sent to {{ sentEmails.join(', ') }}
      </span>
      <span v-else class="email-field__hint">
        Leave blank if you only want to copy and share the link yourself.
      </span>

      <button
        v-if="showSuggestion"
        type="button"
        class="email-field__suggest"
        :disabled="disabled"
        @click="addSuggested"
      >
        + {{ suggestedEmail }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.email-field {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.email-field__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-2);
}

.email-field__label {
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  line-height: var(--primitives-line-heights-sm);
}

.email-field__optional {
  color: var(--semantic-text-ach-color-text-subtle);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.email-box {
  display: flex;
  min-height: 42px;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--primitives-padding-1);
  padding: var(--primitives-padding-1) var(--primitives-padding-2);
  border: var(--primitives-border-width-default) solid var(--component-input-border);
  border-radius: var(--primitives-border-radius-sm);
  background: var(--component-input-background);
  cursor: text;
  transition: border-color var(--semantic-motion-duration-fast);
}

.email-box:focus-within {
  border-color: var(--component-input-border-focus);
  outline: var(--primitives-border-width-2) solid var(--component-input-border-focus);
  outline-offset: var(--primitives-border-width-2);
}

.email-box--invalid,
.email-box--invalid:focus-within {
  border-color: var(--component-input-border-error);
  outline-color: var(--component-input-border-error);
}

.email-box--disabled {
  background: var(--component-input-field-background-disabled);
  cursor: not-allowed;
}

.email-chip {
  display: inline-flex;
  max-width: 100%;
  align-items: center;
  gap: var(--primitives-padding-1);
  padding: 2px var(--primitives-padding-1) 2px 3px;
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-default);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.email-chip__avatar {
  display: grid;
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  place-items: center;
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-info-ach-color-bg-info-surface);
  color: var(--semantic-text-info-ach-color-text-info);
  font-size: var(--primitives-font-sizes-2xs);
  font-weight: 600;
}

.email-chip__text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.email-chip__remove {
  display: grid;
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: var(--primitives-border-radius-infinite);
  background: none;
  color: var(--semantic-text-ach-color-text-secondary);
  cursor: pointer;
}

.email-chip__remove:hover:not(:disabled) {
  background: var(--semantic-bg-ach-color-bg-surface-active);
  color: var(--semantic-text-ach-color-text-default);
}

.email-chip__remove:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--component-input-border-focus);
}

.email-chip__remove-icon {
  width: 12px;
  height: 12px;
  background: currentcolor;
  mask: url('/icons/ui-actions/close.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/close.svg') center / contain no-repeat;
}

.email-box__input {
  min-width: 180px;
  height: 28px;
  flex: 1;
  padding: 0 var(--primitives-padding-1);
  border: 0;
  background: transparent;
  color: var(--component-input-text);
  font: inherit;
  font-size: var(--primitives-font-sizes-sm);
  outline: none;
}

.email-box__input::placeholder {
  color: var(--component-input-placeholder);
}

.email-field__error {
  margin: 0;
  color: var(--semantic-text-error-ach-color-text-error);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.email-field__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-1) var(--primitives-padding-2);
}

.email-field__hint,
.email-field__sent {
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  line-height: var(--primitives-line-heights-xs);
}

.email-field__suggest {
  padding: 1px var(--primitives-padding-2);
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-default);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-ach-color-bg-surface);
  color: var(--semantic-text-ach-color-text-link);
  cursor: pointer;
  font: inherit;
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-xs);
}

.email-field__suggest:hover:not(:disabled) {
  background: var(--semantic-bg-ach-color-bg-surface-secondary);
}

.email-field__suggest:focus-visible {
  outline: var(--primitives-border-width-2) solid var(--semantic-text-ach-color-text-link);
  outline-offset: var(--primitives-border-width-2);
}
</style>
