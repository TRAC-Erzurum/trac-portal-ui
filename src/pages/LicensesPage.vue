<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { ArrowLeft } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'

/** Entry of the file written by Vite's `build.license` */
interface Library {
  name: string
  version: string
  identifier?: string
  text?: string
}

interface Source {
  name: string
  url: string
  note?: string
}

const { t } = useI18n()
const router = useRouter()

const licenseTexts = import.meta.glob<string>('@/assets/fonts/OFL-*.txt', {
  query: '?raw',
  import: 'default',
  eager: true,
})

// "OFL-ibm-plex-sans.txt" -> "IBM Plex Sans"
const fonts = Object.entries(licenseTexts).map(([path, text]) => ({
  name: path
    .replace(/^.*OFL-|\.txt$/g, '')
    .split('-')
    .map((word) => (word === 'ibm' ? 'IBM' : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' '),
  text,
}))

const sections: { key: string; items: Source[] }[] = [
  {
    key: 'mapLayers',
    items: [
      { name: '© OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' },
      { name: '© CARTO', url: 'https://carto.com/attributions' },
      {
        name: 'Esri World Imagery',
        url: 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9',
        note: 'Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community',
      },
      { name: 'OpenTopoMap', url: 'https://opentopomap.org/about' },
    ],
  },
  {
    key: 'mapSoftware',
    items: [
      { name: 'Leaflet', url: 'https://github.com/Leaflet/Leaflet', note: 'BSD-2-Clause' },
      { name: 'Leaflet.markercluster', url: 'https://github.com/Leaflet/Leaflet.markercluster', note: 'MIT' },
      { name: 'Vue Leaflet', url: 'https://github.com/vue-leaflet/vue-leaflet', note: 'MIT' },
    ],
  },
  {
    key: 'aprs',
    items: [
      { name: 'hessu/aprs-symbols', url: 'https://github.com/hessu/aprs-symbols' },
      { name: 'aprs-deviceid', url: 'https://github.com/aprsorg/aprs-deviceid', note: 'CC BY-SA 2.0' },
    ],
  },
]

const libraries = ref<Library[]>([])
const loading = ref(true)

onMounted(async () => {
  try {
    // The file exists only in a build; the dev server answers with index.html instead.
    const response = await fetch(`${import.meta.env.BASE_URL}licenses.json`)
    if (response.ok) libraries.value = await response.json()
  } catch {
    libraries.value = []
  } finally {
    loading.value = false
  }
})

function handleBack() {
  if (window.history.state?.back) router.back()
  else router.push('/')
}
</script>

<template>
  <div class="min-h-screen bg-background p-8">
    <div class="mx-auto max-w-3xl">
      <Button variant="outline" size="sm" class="mb-6 gap-2" @click="handleBack">
        <ArrowLeft class="size-4" />
        {{ t('common.back') }}
      </Button>

      <h1 class="pt-4 text-2xl font-semibold text-foreground">{{ t('licenses.title') }}</h1>
      <p class="mt-4 leading-relaxed text-muted-foreground">{{ t('licenses.intro') }}</p>

      <template v-for="section in sections" :key="section.key">
        <Separator class="my-8" />
        <h2 class="mb-3 text-xl font-semibold text-foreground">{{ t(`licenses.${section.key}`) }}</h2>
        <ul class="space-y-2">
          <li v-for="item in section.items" :key="item.name" class="leading-relaxed">
            <a :href="item.url" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">{{ item.name }}</a>
            <span v-if="item.note" class="text-muted-foreground"> · {{ item.note }}</span>
          </li>
        </ul>
      </template>

      <Separator class="my-8" />
      <h2 class="mb-3 text-xl font-semibold text-foreground">{{ t('licenses.fonts') }}</h2>
      <p class="mb-3 text-muted-foreground">{{ t('licenses.fontsNote') }}</p>
      <details v-for="font in fonts" :key="font.name" class="py-1">
        <summary class="cursor-pointer text-foreground">{{ font.name }}</summary>
        <pre class="mt-2 text-xs whitespace-pre-wrap text-muted-foreground">{{ font.text }}</pre>
      </details>

      <Separator class="my-8" />
      <h2 class="mb-3 text-xl font-semibold text-foreground">{{ t('licenses.libraries') }}</h2>
      <div v-if="loading" role="status" class="space-y-2">
        <span class="sr-only">{{ t('common.loading') }}</span>
        <Skeleton class="h-5 w-full" />
        <Skeleton class="h-5 w-full" />
      </div>
      <p v-else-if="!libraries.length" class="text-muted-foreground">{{ t('licenses.librariesUnavailable') }}</p>
      <details v-for="library in libraries" :key="`${library.name}@${library.version}`" class="py-1">
        <summary class="cursor-pointer break-words text-foreground">
          {{ library.name }} {{ library.version }}
          <span v-if="library.identifier" class="text-muted-foreground"> · {{ library.identifier }}</span>
        </summary>
        <pre v-if="library.text" class="mt-2 text-xs whitespace-pre-wrap text-muted-foreground">{{ library.text }}</pre>
      </details>
    </div>
  </div>
</template>
