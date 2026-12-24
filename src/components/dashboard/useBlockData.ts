import { ref, shallowRef } from 'vue'
import { useAsyncStaleGuard } from '@/composables'

/** Load state of one dashboard block (D180): each block loads and retries on its own. */
export function useBlockData<T>(loader: () => Promise<T>) {
  const data = shallowRef<T | null>(null)
  const loading = ref(true)
  const failed = ref(false)
  const guard = useAsyncStaleGuard()

  async function load() {
    const token = guard.beginReplace()
    loading.value = true
    failed.value = false
    try {
      const result = await loader()
      if (guard.isCurrent(token)) data.value = result
    } catch {
      if (guard.isCurrent(token)) failed.value = true
    } finally {
      if (guard.isCurrent(token)) loading.value = false
    }
  }

  return { data, loading, failed, load }
}
