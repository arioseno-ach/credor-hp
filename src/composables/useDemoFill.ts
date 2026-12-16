import { onBeforeUnmount, onMounted } from 'vue'

type FillHandler = () => void

const handlers = new Set<FillHandler>()

export function useDemoFill(handler: FillHandler) {
  onMounted(() => handlers.add(handler))
  onBeforeUnmount(() => handlers.delete(handler))
}

export function triggerDemoFill() {
  handlers.forEach((handler) => handler())
}
