<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { verifiedCompany } from '@/components/credor/personalisation'
import type { DjpStatus } from '@/composables/useDjpConnection'

const props = defineProps<{
  djpStatus: DjpStatus
  docsComplete: boolean
  docsStarted: boolean
  stepsDone: number
  totalSteps: number
  submitting?: boolean
}>()

const emit = defineEmits<{
  openDjp: []
  openDocuments: []
  submit: []
  cancel: []
}>()

type TaskStatus = 'done' | 'syncing' | 'progress' | 'todo'

const djpTaskStatus = computed<TaskStatus>(() => {
  if (props.djpStatus === 'connected') return 'done'
  if (props.djpStatus === 'syncing') return 'syncing'
  return 'todo'
})

const docsTaskStatus = computed<TaskStatus>(() => {
  if (props.docsComplete) return 'done'
  if (props.docsStarted) return 'progress'
  return 'todo'
})

const readyCount = computed(
  () => Number(djpTaskStatus.value === 'done') + Number(docsTaskStatus.value === 'done'),
)

const STATUS_BADGE: Record<TaskStatus, { label: string; className: string }> = {
  done: { label: 'Done', className: 'task-hub__badge--done' },
  syncing: { label: 'Syncing', className: 'task-hub__badge--info' },
  progress: { label: 'In progress', className: 'task-hub__badge--neutral' },
  todo: { label: 'To do', className: 'task-hub__badge--neutral' },
}

const djpActionLabel = computed(() => {
  if (props.djpStatus === 'connected') return 'View details'
  if (props.djpStatus === 'syncing') return 'View progress'
  return 'Connect'
})

const docsActionLabel = computed(() => {
  if (props.docsComplete) return 'Review'
  if (props.docsStarted) return 'Continue'
  return 'Fill documents'
})
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <main class="min-h-0 flex-1 overflow-y-auto">
      <div class="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        <slot name="context" />

        <header class="task-hub__header">
          <h1 id="apply-step-title" tabindex="-1" class="task-hub__title">Apply for Financing</h1>
          <p class="task-hub__subtitle">
            Complete these two steps in any order. You can upload your documents first or connect DJP Online first.
          </p>
        </header>

        <div class="task-hub__tasks">
          <p class="task-hub__ready-count" aria-live="polite">{{ readyCount }} of 2 ready</p>

          <ul class="task-hub__list">
            <li class="task-hub__card">
              <div class="task-hub__card-main">
                <span
                  class="task-hub__icon"
                  :class="djpTaskStatus === 'done' ? 'task-hub__icon--done' : 'task-hub__icon--default'"
                  :style="{
                    '--mask-icon':
                      djpTaskStatus === 'done'
                        ? `url('/icons/ui-actions/check-circle.svg')`
                        : `url('/icons/custom/connectors.svg')`,
                  }"
                  aria-hidden="true"
                ></span>

                <div class="task-hub__card-body">
                  <div class="task-hub__card-top">
                    <h2 class="task-hub__card-title">Connect DJP Online</h2>
                    <span class="task-hub__badge" :class="STATUS_BADGE[djpTaskStatus].className">
                      {{ STATUS_BADGE[djpTaskStatus].label }}
                    </span>
                  </div>
                  <p class="task-hub__card-desc">
                    {{
                      djpStatus === 'connected'
                        ? `${verifiedCompany.name} · NPWP ${verifiedCompany.npwp}`
                        : 'Fills in your company NPWP details and gets you offers that fit your business.'
                    }}
                  </p>
                </div>
              </div>

              <div class="task-hub__card-actions">
                <Button type="button" variant="outline" color="neutral" size="small" @click="emit('openDjp')">
                  {{ djpActionLabel }}
                </Button>
              </div>
            </li>

            <li class="task-hub__card">
              <div class="task-hub__card-main">
                <span
                  class="task-hub__icon"
                  :class="docsTaskStatus === 'done' ? 'task-hub__icon--done' : 'task-hub__icon--default'"
                  :style="{
                    '--mask-icon':
                      docsTaskStatus === 'done'
                        ? `url('/icons/ui-actions/check-circle.svg')`
                        : `url('/icons/text-formatting/description.svg')`,
                  }"
                  aria-hidden="true"
                ></span>

                <div class="task-hub__card-body">
                  <div class="task-hub__card-top">
                    <h2 class="task-hub__card-title">Upload documents</h2>
                    <span class="task-hub__badge" :class="STATUS_BADGE[docsTaskStatus].className">
                      {{ STATUS_BADGE[docsTaskStatus].label }}
                    </span>
                  </div>
                  <p class="task-hub__card-desc">
                    Required verification documents for your financing application.
                  </p>
                  <p class="task-hub__card-meta">{{ stepsDone }} of {{ totalSteps }} steps done</p>
                </div>
              </div>

              <div class="task-hub__card-actions">
                <Button type="button" variant="outline" color="neutral" size="small" @click="emit('openDocuments')">
                  {{ docsActionLabel }}
                </Button>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </main>

    <footer class="shrink-0 border-t border-divider bg-surface">
      <div class="mx-auto flex w-full max-w-2xl items-center justify-end gap-3 px-4 py-3.5 sm:px-6">
        <Button type="button" variant="outline" color="neutral" :disabled="submitting" @click="emit('cancel')">
          Cancel
        </Button>
        <Button
          type="button"
          color="primary"
          :disabled="readyCount < 2 || submitting"
          :aria-busy="submitting"
          @click="emit('submit')"
        >
          {{ submitting ? 'Submitting…' : 'Submit documents' }}
        </Button>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.task-hub {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--primitives-padding-5);
}

.task-hub__header {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.task-hub__eyebrow {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-xs);
}

.task-hub__title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-family: var(--primitives-font-families-display), sans-serif;
  font-size: var(--primitives-font-sizes-2xl);
  font-weight: 700;
  line-height: var(--primitives-line-heights-2xl);
}

.task-hub__subtitle {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.task-hub__tasks {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
}

.task-hub__ready-count {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-sm);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: var(--primitives-line-heights-sm);
}

.task-hub__list {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.task-hub__card {
  display: flex;
  flex-direction: column;
  gap: var(--primitives-padding-3);
  padding: var(--primitives-padding-4);
  border: var(--primitives-border-width-default) solid var(--component-card-border);
  border-radius: var(--primitives-border-radius-lg);
  background: var(--component-card-background);
}

.task-hub__card-main {
  display: flex;
  align-items: flex-start;
  gap: var(--primitives-padding-3);
}

.task-hub__icon {
  display: block;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  margin-top: 2px;
  background: currentColor;
  mask: var(--mask-icon) center / contain no-repeat;
  -webkit-mask: var(--mask-icon) center / contain no-repeat;
}

.task-hub__icon--default {
  color: var(--semantic-icon-ach-color-icon-secondary);
}

.task-hub__icon--done {
  color: var(--semantic-icon-success-ach-color-icon-success);
}

.task-hub__card-body {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: var(--primitives-padding-1);
}

.task-hub__card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--primitives-padding-3);
}

.task-hub__card-title {
  margin: 0;
  color: var(--semantic-text-ach-color-text-default);
  font-size: var(--primitives-font-sizes-md);
  font-weight: 600;
  line-height: var(--primitives-line-heights-md);
}

.task-hub__badge {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  padding: 2px var(--primitives-padding-2);
  border-radius: var(--primitives-border-radius-sm);
  font-size: var(--primitives-font-sizes-xs);
  font-weight: 500;
  line-height: var(--primitives-line-heights-xs);
}

.task-hub__badge--done {
  background: var(--component-badge-success-background);
  color: var(--component-badge-success-text);
}

.task-hub__badge--info {
  background: var(--component-badge-info-background);
  color: var(--component-badge-info-text);
}

.task-hub__badge--neutral {
  background: var(--component-badge-neutral-background);
  color: var(--component-badge-neutral-text);
}

.task-hub__card-desc {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-sm);
  line-height: var(--primitives-line-heights-sm);
}

.task-hub__card-meta {
  margin: 0;
  color: var(--semantic-text-ach-color-text-secondary);
  font-size: var(--primitives-font-sizes-xs);
  font-variant-numeric: tabular-nums;
  line-height: var(--primitives-line-heights-xs);
}

.task-hub__card-actions {
  display: flex;
  justify-content: flex-end;
  padding-left: calc(20px + var(--primitives-padding-3));
}

.task-hub__footer {
  position: sticky;
  bottom: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--primitives-padding-3);
  margin-top: auto;
  margin-inline: calc(50% - 50vw);
  padding: var(--primitives-padding-4) max(var(--primitives-padding-6), calc(50vw - 50%))
    var(--primitives-padding-5);
  border-top: var(--primitives-border-width-default) solid var(--semantic-border-ach-color-border-subtle);
  background: var(--semantic-bg-ach-color-bg-surface);
}
</style>
