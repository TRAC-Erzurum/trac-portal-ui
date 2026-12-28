import { computed, ref, watch } from 'vue'
import { useAuthStore } from '@/stores/auth'
import { useCookieConsentStore } from '@/stores/cookieConsent'
import { MAP_BASE_LAYERS, type MapBaseLayer } from '@/lib/map-base'

const STORAGE_KEY = 'trac-map-layer'

interface StoredLayers {
  layer?: MapBaseLayer
  channels?: boolean
  aprs?: boolean
}

/** Base map and layer choice of `/map`, remembered per browser when cookies are allowed. */
export function useMapLayers() {
  const authStore = useAuthStore()
  const cookieStore = useCookieConsentStore()

  function read(): StoredLayers {
    if (!cookieStore.isAllAllowed) return {}
    try {
      return (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as StoredLayers | null) ?? {}
    } catch {
      return {}
    }
  }

  const stored = read()
  const baseLayer = ref<MapBaseLayer>(MAP_BASE_LAYERS.find((layer) => layer === stored.layer) ?? 'standard')
  const channelsOn = ref(stored.channels !== false)
  const aprsWanted = ref(stored.aprs !== false)

  /** The APRS layer is offered only to users with a verified call sign. */
  const aprsAvailable = computed(() => authStore.user?.operator?.callSignVerified === true)
  const aprsOn = computed(() => aprsAvailable.value && aprsWanted.value)

  watch([baseLayer, channelsOn, aprsWanted], ([layer, channels, aprs]) => {
    if (!cookieStore.isAllAllowed) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ layer, channels, aprs } satisfies StoredLayers))
    } catch {
      // LocalStorage access might be blocked
    }
  })

  return { baseLayer, channelsOn, aprsWanted, aprsAvailable, aprsOn }
}
