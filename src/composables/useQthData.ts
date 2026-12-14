import { ref, computed } from 'vue'
import { api } from '@/lib/api'
import { useCookieConsentStore } from '@/stores/cookieConsent'

interface CityData {
  name: string
  districts: { name: string }[]
}

export interface CountryData {
  name: string
  iso2: string
}

const CACHE_KEY = 'qth_cities_cache'
const COUNTRIES_CACHE_KEY = 'qth_countries_cache'
const CACHE_TTL = 7 * 24 * 60 * 60 * 1000 // 7 days

interface CacheData<T> {
  data: T
  timestamp: number
}

const citiesData = ref<CityData[]>([])
const isLoading = ref(false)
const isLoaded = ref(false)
const countriesData = ref<CountryData[]>([])
let countriesRequest: Promise<void> | null = null

function loadFromCache<T>(key: string): T | null {
  const cookieStore = useCookieConsentStore()
  if (!cookieStore.isAllAllowed) return null

  try {
    const cached = localStorage.getItem(key)
    if (!cached) return null

    const parsed: CacheData<T> = JSON.parse(cached)
    if (!parsed?.data || !parsed?.timestamp) {
      localStorage.removeItem(key)
      return null
    }

    if (Date.now() - parsed.timestamp > CACHE_TTL) {
      localStorage.removeItem(key)
      return null
    }

    return parsed.data
  } catch {
    try {
      localStorage.removeItem(key)
    } catch {
      // Cache cleanup is best-effort; storage may be unavailable.
    }
    return null
  }
}

function saveToCache<T>(key: string, data: T) {
  const cookieStore = useCookieConsentStore()
  if (!cookieStore.isAllAllowed) return
  try {
    const cacheData: CacheData<T> = {
      data,
      timestamp: Date.now()
    }
    localStorage.setItem(key, JSON.stringify(cacheData))
  } catch {
    // localStorage full or disabled - ignore
  }
}

function isCountryList(data: unknown): data is CountryData[] {
  return (
    Array.isArray(data) &&
    data.length > 0 &&
    data.every((c) => typeof c?.name === 'string' && typeof c?.iso2 === 'string')
  )
}

async function fetchCountries() {
  const cached = loadFromCache<unknown>(COUNTRIES_CACHE_KEY)
  if (isCountryList(cached)) {
    countriesData.value = cached
    return
  }
  try {
    const data = await api.get<unknown>('/qth/countries')
    if (!isCountryList(data)) return
    countriesData.value = data
    saveToCache(COUNTRIES_CACHE_KEY, data)
  } catch {
    // Left empty; the next call tries again.
  }
}

export function useQthData() {
  const cities = computed(() => citiesData.value.map(c => c.name))

  const getDistricts = (cityName: string) => {
    const cityData = citiesData.value.find(c => c.name === cityName)
    return cityData?.districts.map(d => d.name) || []
  }

  const loadCities = async () => {
    if (isLoaded.value || isLoading.value) return

    const cached = loadFromCache<CityData[]>(CACHE_KEY)
    if (cached) {
      citiesData.value = cached
      isLoaded.value = true
      return
    }

    isLoading.value = true
    try {
      const data = await api.get<CityData[]>('/qth/countries/Türkiye/cities')
      citiesData.value = data
      saveToCache(CACHE_KEY, data)
      isLoaded.value = true
    } catch {
      citiesData.value = []
    } finally {
      isLoading.value = false
    }
  }

  const loadCountries = async () => {
    if (countriesData.value.length > 0) return
    countriesRequest ??= fetchCountries().finally(() => {
      countriesRequest = null
    })
    await countriesRequest
  }

  return {
    countries: countriesData,
    loadCountries,
    cities,
    citiesData,
    getDistricts,
    isLoading,
    isLoaded,
    loadCities
  }
}
