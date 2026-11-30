<script setup lang="ts">
export type DjpHeaderStatus = 'idle' | 'syncing' | 'connected'

withDefaults(defineProps<{ status?: DjpHeaderStatus }>(), { status: 'idle' })
</script>

<template>
  <div class="djp-link" aria-hidden="true">
    <span class="djp-link__side djp-link__side--left">
      <span class="djp-link__achilles-box">
        <img class="djp-link__achilles" src="/logo/logo-achilles-wordmark-black-24px.svg" alt="">
      </span>
      <span class="djp-link__line"></span>
    </span>

    <span class="djp-link__badge" :data-status="status">
      <span v-if="status === 'connected'" class="djp-link__icon djp-link__icon--check"></span>
      <span v-else-if="status === 'syncing'" class="djp-link__spinner"></span>
      <span v-else class="djp-link__icon djp-link__icon--connector"></span>
    </span>

    <span class="djp-link__side djp-link__side--right">
      <span class="djp-link__line"></span>
      <img class="djp-link__djp" src="/images/onboarding/logo-djp.png" alt="">
    </span>
  </div>
</template>

<style scoped>
.djp-link {
  display: flex;
  width: 100%;
  align-items: center;
}

.djp-link__side {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--primitives-padding-2);
}

.djp-link__side--left {
  justify-content: flex-end;
}

.djp-link__side--right {
  justify-content: flex-start;
}

.djp-link__achilles-box {
  display: grid;
  width: 44px;
  height: 44px;
  flex: 0 0 44px;
  place-items: center;
  border: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-default);
  border-radius: var(--primitives-border-radius-md);
  background: var(--semantic-bg-ach-color-bg-surface);
}

.djp-link__achilles {
  display: block;
  width: 38px;
}

.djp-link__djp {
  display: block;
  width: 112px;
  height: 38px;
  flex: 0 0 112px;
  object-fit: contain;
}

.djp-link__line {
  width: 32px;
  height: 1px;
  background: var(--component-divider-default);
}

.djp-link__badge {
  display: grid;
  width: 24px;
  height: 24px;
  flex: 0 0 24px;
  place-items: center;
  margin-inline: var(--primitives-padding-1);
  border-radius: var(--primitives-border-radius-infinite);
  background: var(--semantic-bg-info-ach-color-bg-info-surface);
  transition: background-color var(--semantic-motion-duration-base);
}

.djp-link__badge[data-status='connected'] {
  background: var(--semantic-bg-success-ach-color-bg-success-surface);
}

.djp-link__icon {
  display: block;
  width: 16px;
  height: 16px;
}

.djp-link__icon--connector {
  background: var(--semantic-icon-info-ach-color-icon-info);
  mask: url('/icons/custom/connectors.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/custom/connectors.svg') center / contain no-repeat;
}

.djp-link__icon--check {
  background: var(--semantic-icon-success-ach-color-icon-success);
  mask: url('/icons/ui-actions/check.svg') center / contain no-repeat;
  -webkit-mask: url('/icons/ui-actions/check.svg') center / contain no-repeat;
}

.djp-link__spinner {
  display: block;
  width: 12px;
  height: 12px;
  border: var(--primitives-border-width-2) solid var(--semantic-brand-ach-color-brand-default);
  border-top-color: transparent;
  border-radius: var(--primitives-border-radius-infinite);
  animation: djp-spin 900ms linear infinite;
}

@media (prefers-reduced-motion: reduce) {
  .djp-link__badge {
    transition: none;
  }

  .djp-link__spinner {
    animation: none;
  }
}

@keyframes djp-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
