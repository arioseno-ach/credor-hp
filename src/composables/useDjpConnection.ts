import { computed, effectScope, ref, watch } from 'vue'
import { usePrototypeState } from '@/lib/prototype/usePrototypeState'

export type DjpStatus = 'idle' | 'syncing' | 'connected'
export type DjpContext = 'financing' | 'risk-pulse'

export const DJP_SYNC_STEPS = [
  'Signing in to DJP Online',
  'Reading company profile & NPWP',
  'Syncing tax filings & e-Faktur',
  'Finalizing connection',
] as const

const STEP_MS = 900

const scope = effectScope(true)

const shared = scope.run(() => {
  const { state, setStage, setRiskPulse } = usePrototypeState()

  const status = ref<DjpStatus>(state.stage === 'default' ? 'idle' : 'connected')
  const doneCount = ref(0)
  const connectedAt = ref<Date | null>(state.stage === 'default' ? null : new Date())
  const manualKey = ref(false)
  const drawerOpen = ref(false)
  const drawerContext = ref<DjpContext>('risk-pulse')
  let onConnectedCallback: (() => void) | null = null
  let timer: ReturnType<typeof setInterval> | undefined

  const secondsLeft = computed(() => Math.max(0, DJP_SYNC_STEPS.length - doneCount.value))

  function stop() {
    if (timer !== undefined) {
      window.clearInterval(timer)
      timer = undefined
    }
  }

  function markConnected(isManual = false) {
    stop()
    manualKey.value = isManual
    connectedAt.value = new Date()
    status.value = 'connected'
    if (state.stage === 'default') {
      setStage('personalising')
    }
    setRiskPulse('ready')
    const cb = onConnectedCallback
    onConnectedCallback = null
    cb?.()
  }

  function start() {
    stop()
    doneCount.value = 0
    manualKey.value = false
    status.value = 'syncing'
    timer = window.setInterval(() => {
      doneCount.value += 1
      if (doneCount.value >= DJP_SYNC_STEPS.length) {
        markConnected(false)
      }
    }, STEP_MS)
  }

  function completeManual() {
    markConnected(true)
  }

  function cancel() {
    stop()
    doneCount.value = 0
    connectedAt.value = null
    manualKey.value = false
    status.value = 'idle'
  }

  function openDrawer(context: DjpContext = 'risk-pulse', onConnected?: () => void) {
    drawerContext.value = context
    onConnectedCallback = onConnected ?? null
    drawerOpen.value = true
  }

  function closeDrawer() {
    drawerOpen.value = false
    onConnectedCallback = null
  }

  watch(
    () => state.stage,
    (stage) => {
      if (stage === 'default' && status.value === 'connected') {
        cancel()
      } else if (stage !== 'default' && status.value === 'idle') {
        connectedAt.value = connectedAt.value ?? new Date()
        status.value = 'connected'
      }
    },
  )

  return {
    status,
    doneCount,
    secondsLeft,
    connectedAt,
    manualKey,
    drawerOpen,
    drawerContext,
    start,
    completeManual,
    cancel,
    openDrawer,
    closeDrawer,
  }
})!

export function useDjpConnection() {
  return shared
}
