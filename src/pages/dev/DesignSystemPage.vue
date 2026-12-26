<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { toast } from 'vue-sonner'
import { Clock, Download, EyeOff, Maximize2, Package, Pencil, Plus, Radio, Save, Search, Trash2, X } from 'lucide-vue-next'
import ThemeToggle from '@/components/layout/ThemeToggle.vue'
import { useThemeStore } from '@/stores/theme'
import {
  ActionMenu,
  AlertBanner,
  AutocompleteCombobox,
  ConfirmDialog,
  DetailSheet,
  EmptyState,
  ListCountLine,
  ListGroupHeader,
  ListRow,
  ListRowSkeleton,
  RowLinkButton,
  ListToolbar,
  StatusDot,
  FormField,
  FormSheet,
  FullScreenLayer,
  LowSheet,
  IconButton,
  ImageViewer,
  LoadMoreButton,
  MobileFab,
  PageTabs,
  SearchInput,
  SectionHeader,
  ApproveRejectActions,
  StatusBadge,
} from '@/components/shared'
import ParticipationCalendar from '@/components/shared/ParticipationCalendar.vue'
import ProgressBar from '@/components/shared/ProgressBar.vue'
import SegmentedControl from '@/components/shared/SegmentedControl.vue'
import { Button, type ButtonVariants } from '@/components/ui/button'
import { SheetFooter } from '@/components/ui/sheet'
import StatCard from '@/components/dashboard/StatCard.vue'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { DateTimePicker } from '@/components/ui/date-time-picker'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { UserAvatar } from '@/components/ui/user-avatar'
import { useConfirm, useTokenColor, type PageTab } from '@/composables'
import type { ColorToken } from '@/lib/css-color'
import type { ListFilter } from '@/lib/filters'
import {
  CONTEST_PERIOD_STATUS_TONE,
  FEEDBACK_GITHUB_STATUS_TONE,
  LOGBOOK_ENTRY_STATUS_TONE,
  MEMBERSHIP_STATUS_TONE,
  NET_SCHEDULER_STATUS_TONE,
  NET_STATUS_TONE,
  OBSERVATION_CONFIDENCE_TONE,
  OBSERVATION_SEVERITY_TONE,
  OBSERVATION_STATUS_TONE,
  PUBLICATION_STATUS_TONE,
  ROLE_TONE,
} from '@/lib/status-tones'
import { TONES, TONE_DOT_CLASS, TONE_TEXT_CLASS } from '@/lib/tone'

/**
 * Development-only catalog of tokens and shared components (route `/design-system`).
 * Not part of the production bundle, so its sample text is hardcoded in Turkish.
 */
const themeStore = useThemeStore()
const confirm = useConfirm()
const tokenColor = useTokenColor()

const TOKENS: ColorToken[] = [
  'background', 'foreground', 'card', 'popover', 'primary', 'primary-foreground', 'secondary',
  'muted', 'muted-foreground', 'accent', 'border', 'input', 'ring',
  'destructive', 'destructive-strong', 'success', 'success-strong', 'warning', 'warning-strong',
  'info', 'info-strong', 'severity-high', 'severity-high-strong',
  'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5',
  'destructive-solid', 'destructive-foreground',
  'key-edge', 'outline-edge', 'outline-shadow', 'secondary-edge', 'destructive-edge',
]
const swatches = computed(() => TOKENS.map((name) => ({ name, value: tokenColor(name) })))

const FONT_ROLES = [
  { name: 'font-sans', family: 'IBM Plex Sans', usage: 'gövde, girdi, tablo, rozet', class: 'font-sans' },
  { name: 'font-heading', family: 'Barlow Semi Condensed', usage: 'başlık, buton, sekme, çip', class: 'font-heading font-semibold' },
  { name: 'font-mono', family: 'IBM Plex Mono', usage: 'çağrı işareti, frekans, sayaç', class: 'font-mono font-medium' },
]

const SHADOWS = [
  { name: 'shadow-card', class: 'border bg-card shadow-card' },
  { name: 'shadow-key', class: 'border border-key-edge bg-primary text-primary-foreground shadow-key' },
  { name: 'shadow-key-outline', class: 'border border-outline-edge bg-card shadow-key-outline' },
  {
    name: 'shadow-key-destructive',
    class: 'border border-destructive-edge bg-destructive-solid text-destructive-foreground shadow-key-destructive',
  },
]

const ICON_SIZES = [
  ['size-3.5', 'yoğun kart, rozet'],
  ['size-4', 'standart'],
  ['size-5', 'vurgulu başlık'],
  ['size-6', 'MobileFab'],
  ['size-8', 'kart içi yer tutucu'],
  ['size-12', 'sayfa düzeyi durum'],
] as const

const TYPE_SCALE = [
  ['text-3xs', '10px, yoğun kart etiketleri'],
  ['text-2xs', '11px, ikincil kart bilgisi'],
  ['text-xs', '12px, alan etiketi ve rozet'],
  ['text-sm', '14px, gövde ve bölüm başlığı'],
  ['text-base', '16px, form girdisi'],
  ['text-lg font-semibold', '18px, diyalog başlığı'],
  ['text-2xl font-bold', '24px, sayfa başlığı'],
] as const

const STATUS_MAPPINGS = [
  { name: 'CONTEST_PERIOD_STATUS_TONE', map: CONTEST_PERIOD_STATUS_TONE },
  { name: 'LOGBOOK_ENTRY_STATUS_TONE', map: LOGBOOK_ENTRY_STATUS_TONE },
  { name: 'PUBLICATION_STATUS_TONE', map: PUBLICATION_STATUS_TONE },
  { name: 'OBSERVATION_SEVERITY_TONE', map: OBSERVATION_SEVERITY_TONE },
  { name: 'OBSERVATION_CONFIDENCE_TONE', map: OBSERVATION_CONFIDENCE_TONE },
  { name: 'OBSERVATION_STATUS_TONE', map: OBSERVATION_STATUS_TONE },
  { name: 'NET_STATUS_TONE', map: NET_STATUS_TONE },
  { name: 'NET_SCHEDULER_STATUS_TONE', map: NET_SCHEDULER_STATUS_TONE },
  { name: 'MEMBERSHIP_STATUS_TONE', map: MEMBERSHIP_STATUS_TONE },
  { name: 'FEEDBACK_GITHUB_STATUS_TONE', map: FEEDBACK_GITHUB_STATUS_TONE },
  { name: 'ROLE_TONE', map: ROLE_TONE },
]

type ButtonVariant = NonNullable<ButtonVariants['variant']>

// Static copies of the `:active` and `:focus-visible` looks, so both states can be seen side by side.
const PRESSED_CLASS = 'translate-y-0.5 shadow-none'
const FOCUS_CLASS = 'outline-2 outline-offset-2 outline-ring'
const BUTTON_STATES = [
  { label: 'normal', class: '', disabled: false },
  { label: 'basılı', class: PRESSED_CLASS, disabled: false },
  { label: 'odak', class: FOCUS_CLASS, disabled: false },
  { label: 'devre dışı', class: '', disabled: true },
]
// `ghost` and `link` are flat: pressing does not move them.
const FLAT_VARIANTS: string[] = ['ghost', 'link', 'floating', 'overlay']
const stateClass = (variant: string, stateClasses: string) =>
  stateClasses === PRESSED_CLASS && FLAT_VARIANTS.includes(variant) ? '' : stateClasses

const TEXT_BUTTON_VARIANTS: ButtonVariant[] = [
  'default', 'outline', 'destructive', 'destructive-solid', 'link',
]
const ICON_BUTTON_VARIANTS = ['ghost', 'outline', 'floating', 'overlay'] as const

const cardOptions = ['Seçenek A', 'Seçenek B', 'Seçenek C'] as const
const selectedCard = ref<string>('Seçenek A')

const text = ref('')
const textarea = ref('')
const select = ref('')
const checked = ref(true)
const password = ref('')
const date = ref('')
const city = ref('')
const segment = ref('a')
const geoView = ref('ulke')
const countTab = ref('cevrimler')
const sectionTab = ref('genel')
const overflowTabs: PageTab[] = [
  { value: 'genel', label: 'Genel' },
  { value: 'plan', label: 'Plan', count: 3, countTone: 'warning' },
  { value: 'sertifika', label: 'Sertifikalar', count: 7 },
  { value: 'uyeler', label: 'Üyeler', count: 24 },
  { value: 'envanter', label: 'Envanter' },
]
const showErrors = ref(true)
const error = computed(() => (showErrors.value ? 'Bu alan zorunludur' : undefined))

const isButtonBusy = ref(false)
function busyButton() {
  isButtonBusy.value = true
  window.setTimeout(() => (isButtonBusy.value = false), 1500)
}

const isLoadingMore = ref(false)
function loadMore() {
  isLoadingMore.value = true
  window.setTimeout(() => (isLoadingMore.value = false), 1200)
}

type SheetSize = 'sm' | 'md' | 'lg'
const SHEET_SIZES: SheetSize[] = ['sm', 'md', 'lg']
const sheetSize = ref<SheetSize>('md')
const sheetOpen = ref(false)
const sheetDestructive = ref(false)
const customFooterOpen = ref(false)
const layerOpen = ref(false)
const lowSheetOpen = ref(false)
const lowSheetPanel = ref(false)
const lowSheetChoice = ref('a')

function openLowSheet(desktopPanel: boolean) {
  lowSheetPanel.value = desktopPanel
  lowSheetOpen.value = true
}

async function closeLayer() {
  if (await confirm({ title: 'Katman kapatılsın mı?', confirmLabel: 'Kapat' })) layerOpen.value = false
}
const sheetHeaderActions = ref(false)
const isSubmitting = ref(false)
function openSheet(size: SheetSize, destructive = false, headerActions = false) {
  sheetSize.value = size
  sheetDestructive.value = destructive
  sheetHeaderActions.value = headerActions
  sheetOpen.value = true
}
const SHEET_HEADER_ACTIONS = [
  { key: 'duplicate', label: 'Kopyala', onSelect: () => toast('Kopyalandı') },
  { key: 'archive', label: 'Arşivle', disabledReason: 'Açık kayıtları olduğu için arşivlenemez.', onSelect: () => {} },
  { key: 'delete', label: 'Sil', icon: Trash2, destructive: true, onSelect: () => ask(true) },
]

const detailSize = ref<SheetSize>('md')
const detailSide = ref<'right' | 'bottom'>('right')
const detailOpen = ref(false)
const detailHeaderActions = ref(false)
function openDetail(size: SheetSize, side: 'right' | 'bottom' = 'right', headerActions = false) {
  detailSize.value = size
  detailSide.value = side
  detailHeaderActions.value = headerActions
  detailOpen.value = true
}
function submitSheet() {
  isSubmitting.value = true
  window.setTimeout(() => {
    isSubmitting.value = false
    sheetOpen.value = false
    toast.success('Kaydedildi')
  }, 1200)
}

const dialogOpen = ref(false)
const isDeleting = ref(false)
const confirmText = ref('')
function openDialog() {
  confirmText.value = ''
  dialogOpen.value = true
}
function deleteItem() {
  isDeleting.value = true
  window.setTimeout(() => {
    isDeleting.value = false
    dialogOpen.value = false
  }, 1200)
}

const confirmResult = ref('-')

// Inline SVG samples so the ImageViewer demo needs no network.
const sampleImage = (label: string, from: string, to: string, width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><text x="50%" y="50%" fill="#fff" font-family="sans-serif" font-size="${Math.round(height / 8)}" text-anchor="middle" dominant-baseline="middle">${label}</text></svg>`,
  )}`
const viewerImages = [
  { src: sampleImage('1 · yatay', '#0f766e', '#1e3a8a', 1200, 800), alt: 'Örnek görsel 1, yatay' },
  { src: sampleImage('2 · dikey', '#9a3412', '#831843', 600, 900), alt: 'Örnek görsel 2, dikey' },
  { src: sampleImage('3 · kare', '#4d7c0f', '#155e75', 800, 800), alt: 'Örnek görsel 3, kare' },
]
const viewerIndex = ref<number | null>(null)
const singleViewerOpen = ref(false)
async function ask(destructive: boolean) {
  const ok = await confirm(
    destructive
      ? { title: 'Kaydı sil', description: 'Bu işlem geri alınamaz.', confirmLabel: 'Sil', destructive: true }
      : { description: 'Kaydedilmemiş değişiklikler var. Sayfadan ayrılmak istiyor musunuz?', confirmLabel: 'Ayrıl' },
  )
  confirmResult.value = String(ok)
}
async function askTwice() {
  const first = confirm({ description: 'Birinci soru', confirmLabel: 'Devam et' })
  await new Promise((resolve) => window.setTimeout(resolve, 600))
  const second = confirm({ description: 'İkinci soru, birincinin yerini aldı', confirmLabel: 'Devam et' })
  confirmResult.value = `birinci: ${await first}, ikinci: ${await second}`
}

const listQuery = reactive<Record<string, string>>({ search: '', status: '', band: '', from: '', to: '', sort: 'newest' })

function setListQuery(values: Record<string, string>) {
  Object.assign(listQuery, values)
}

const listFilters = computed<ListFilter[]>(() => [
  {
    key: 'status',
    label: 'Durum',
    value: listQuery.status!,
    options: [
      { value: '', label: 'Tümü' },
      { value: 'UNCONFIRMED', label: 'Onay bekliyor', count: 2 },
      { value: 'CONFIRMED', label: 'Onaylı', count: 40 },
      { value: 'NET', label: 'Çevrim', count: 0 },
    ],
  },
  {
    key: 'band',
    label: 'Bant',
    value: listQuery.band!,
    collapses: true,
    options: [
      { value: '', label: 'Tümü' },
      ...['160m', '80m', '40m', '30m', '20m', '17m', '15m', '10m', '2m', '70cm'].map((value, i) => ({ value, label: value, count: i })),
    ],
  },
  { key: 'date', label: 'Tarih', type: 'date-range', from: listQuery.from!, to: listQuery.to! },
])

const SORT_OPTIONS = [
  { value: 'newest', label: 'En yeni' },
  { value: 'oldest', label: 'En eski' },
]

const DEMO_FIELDS = [
  { label: 'Bant', value: '2m' },
  { label: 'Mod', value: 'FM' },
  { label: 'RST', value: '59 / 59', priority: 2 as const },
  { label: 'Frekans', value: '145.500', priority: 3 as const },
]

const demoMenu = [
  { key: 'edit', label: 'Düzenle', onSelect: () => openSheet('md') },
  { key: 'delete', label: 'Sil', destructive: true, onSelect: () => openSheet('sm') },
]

const DEMO_WIDTHS = [
  { label: 'tam genişlik', class: 'w-full' },
  { label: '640px (öncelik 2 ve 3 gizli)', class: 'max-w-160' },
  { label: '390px (yığılmış)', class: 'max-w-97.5' },
]
</script>

<template>
  <main class="mx-auto max-w-6xl px-4 py-8 pb-32">
    <div class="flex items-start justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold lg:text-3xl">Tasarım sistemi</h1>
        <p class="text-sm text-muted-foreground">
          Yalnızca geliştirme ortamında görünür. Kurallar: docs/conventions/design-system.md
        </p>
      </div>
      <ThemeToggle />
    </div>

    <Separator class="my-8" />

    <section>
      <SectionHeader as="h2" title="Renk tokenları" />
      <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <li v-for="swatch in swatches" :key="swatch.name" class="rounded-lg border p-2">
          <div class="h-10 rounded-md border" :style="{ backgroundColor: `var(--${swatch.name})` }" />
          <p class="mt-2 text-xs font-medium">{{ swatch.name }}</p>
          <p class="text-2xs text-muted-foreground">{{ swatch.value }}</p>
        </li>
      </ul>
      <div class="mt-4 flex flex-wrap gap-x-6 gap-y-2">
        <span
          v-for="tone in TONES"
          :key="tone"
          class="inline-flex items-center gap-2 text-sm"
          :class="TONE_TEXT_CLASS[tone]"
        >
          <span class="size-2.5 rounded-full" :class="TONE_DOT_CLASS[tone]" aria-hidden="true" />
          {{ tone }}
        </span>
      </div>
    </section>

    <Separator class="my-8" />

    <section class="space-y-3">
      <SectionHeader as="h2" title="Yazı tipleri" />
      <Card v-for="role in FONT_ROLES" :key="role.name" compact>
        <p class="text-xs text-muted-foreground">{{ role.name }} · {{ role.family }} · {{ role.usage }}</p>
        <p class="mt-1 text-lg" :class="role.class">Çevrim · İstasyon · ğüşıöç</p>
        <p class="text-sm" :class="role.class">TA9ABC 145.600 MHz</p>
      </Card>
    </section>

    <Separator class="my-8" />

    <section>
      <SectionHeader as="h2" title="Gölgeler" />
      <ul class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <li v-for="shadow in SHADOWS" :key="shadow.name" class="rounded-md p-4 text-xs" :class="shadow.class">
          {{ shadow.name }}
        </li>
      </ul>
    </section>

    <Separator class="my-8" />

    <section>
      <SectionHeader as="h2" title="Yazı ölçeği" />
      <div class="space-y-2">
        <p v-for="[name, usage] in TYPE_SCALE" :key="name" :class="name">
          {{ name }} · {{ usage }}
        </p>
      </div>
    </section>

    <Separator class="my-8" />

    <section class="space-y-4">
      <SectionHeader as="h2" title="Button" />
      <p class="text-sm text-muted-foreground">
        Bir görünümde tek bir default buton. ghost yalnızca ikon butonlarında, metinsiz.
      </p>
      <div v-for="variant in TEXT_BUTTON_VARIANTS" :key="variant" class="flex flex-wrap items-center gap-4">
        <span class="w-32 text-xs text-muted-foreground">{{ variant }}</span>
        <Button
          v-for="state in BUTTON_STATES"
          :key="state.label"
          :variant="variant"
          :class="stateClass(variant ?? '', state.class)"
          :disabled="state.disabled"
        >
          {{ state.label }}
        </Button>
      </div>
      <div
        v-for="variant in ICON_BUTTON_VARIANTS"
        :key="variant"
        class="flex flex-wrap items-center gap-4 rounded-lg"
        :class="variant === 'overlay' && 'bg-black/80 py-2 text-white'"
      >
        <span class="w-32 text-xs" :class="variant !== 'overlay' && 'text-muted-foreground'">{{ variant }}</span>
        <IconButton
          v-for="state in BUTTON_STATES"
          :key="state.label"
          :label="`${variant} ${state.label}`"
          :variant="variant"
          :class="stateClass(variant ?? '', state.class)"
          :disabled="state.disabled"
        >
          <Pencil />
        </IconButton>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm"><Save />sm</Button>
        <Button variant="outline"><Save />default</Button>
        <Button variant="outline" size="lg"><Save />lg</Button>
        <IconButton label="icon-xs" size="icon-xs"><X /></IconButton>
        <IconButton label="icon-sm"><Plus /></IconButton>
        <IconButton label="icon" size="icon"><Plus /></IconButton>
        <IconButton label="icon-lg" size="icon-lg"><Plus /></IconButton>
        <IconButton label="Sil" variant="destructive"><Trash2 /></IconButton>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <Button variant="default" :loading="isButtonBusy" @click="busyButton">Kaydet</Button>
        <Button variant="outline" :loading="isButtonBusy" @click="busyButton"><Download />Dışa aktar</Button>
        <Button variant="destructive-solid" :loading="isButtonBusy" @click="busyButton">Sil</Button>
        <span class="text-xs text-muted-foreground">loading</span>
      </div>
    </section>

    <Separator class="my-8" />

    <section class="space-y-3">
      <SectionHeader as="h2" title="ApproveRejectActions" />
      <SheetFooter><ApproveRejectActions @approve="toast.success('Onaylandı')" @reject="toast.success('Reddedildi')" /></SheetFooter>
      <SheetFooter><ApproveRejectActions approve-disabled /></SheetFooter>
      <SheetFooter><ApproveRejectActions processing="approve" /></SheetFooter>
      <SheetFooter><ApproveRejectActions processing="reject" /></SheetFooter>
    </section>

    <section>
      <SectionHeader as="h2" title="Girdi bileşenleri">
        <template #actions>
          <Button variant="outline" size="sm" @click="showErrors = !showErrors">
            {{ showErrors ? 'Hataları gizle' : 'Hataları göster' }}
          </Button>
        </template>
      </SectionHeader>
      <div class="grid gap-8 md:grid-cols-2">
        <div class="space-y-4">
          <p class="text-xs text-muted-foreground">Yalın</p>
          <Input v-model="text" placeholder="Input" aria-label="Input" />
          <Input model-value="Devre dışı" disabled aria-label="Devre dışı" />
          <Select v-model="select">
            <SelectTrigger class="w-full" aria-label="Select"><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="a">Birinci</SelectItem>
              <SelectItem value="b">İkinci</SelectItem>
            </SelectContent>
          </Select>
          <Textarea v-model="textarea" placeholder="Textarea" aria-label="Textarea" />
          <FormField id="ds-check" v-slot="{ field }" inline label="Checkbox">
            <Checkbox v-bind="field" v-model="checked" />
          </FormField>
          <SearchInput v-model="text" placeholder="SearchInput" />
        </div>
        <div class="space-y-4">
          <p class="text-xs text-muted-foreground">FormField ile</p>
          <FormField v-slot="{ field }" label="Ad" required hint="Kayıtta görünen ad" :error="error">
            <Input v-bind="field" v-model="text" />
          </FormField>
          <FormField v-slot="{ field }" label="Tür" :error="error">
            <Select v-model="select">
              <SelectTrigger v-bind="field" class="w-full"><SelectValue placeholder="Seçin" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="a">Birinci</SelectItem>
                <SelectItem value="b">İkinci</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
          <FormField v-slot="{ field }" label="Açıklama" hint="En fazla 500 karakter" :error="error">
            <Textarea v-bind="field" v-model="textarea" />
          </FormField>
          <FormField v-slot="{ id, invalid }" label="Tarih" :error="error">
            <DateTimePicker :id="id" v-model="date" :invalid="invalid" />
          </FormField>
          <FormField v-slot="{ field }" label="İl" :error="error">
            <AutocompleteCombobox v-bind="field" v-model="city" :options="['Ankara', 'Erzurum', 'İzmir']" />
          </FormField>
          <FormField v-slot="{ field }" label="Parola" :error="error">
            <PasswordInput v-bind="field" v-model="password" />
          </FormField>
          <FormField v-slot="{ labelId }" group label="Seçenek (group)" hint="Tek girdisi olmayan alanlar">
            <SegmentedControl
              v-model="segment"
              :aria-labelledby="labelId"
              :options="[{ value: 'a', label: 'Birinci' }, { value: 'b', label: 'İkinci' }]"
            />
          </FormField>
        </div>
      </div>
    </section>

    <Separator class="my-8" />

    <section class="space-y-4">
      <SectionHeader as="h2" title="StatusBadge" />
      <div class="flex flex-wrap items-center gap-2">
        <StatusBadge v-for="tone in TONES" :key="tone" :tone="tone">{{ tone }}</StatusBadge>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <StatusBadge v-for="tone in TONES" :key="tone" :tone="tone" size="sm">{{ tone }} sm</StatusBadge>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <StatusBadge v-for="tone in TONES" :key="tone" :tone="tone" dot>{{ tone }}</StatusBadge>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <StatusBadge tone="info"><template #icon><Radio /></template>ikonlu</StatusBadge>
        <StatusBadge tone="warning" size="sm"><template #icon><Clock /></template>ikonlu sm</StatusBadge>
        <StatusBadge tone="primary" as="a" href="#">bağlantı</StatusBadge>
      </div>
      <dl class="space-y-2">
        <div v-for="mapping in STATUS_MAPPINGS" :key="mapping.name" class="flex flex-wrap items-center gap-2">
          <dt class="text-xs text-muted-foreground">{{ mapping.name }}</dt>
          <dd v-for="(tone, status) in mapping.map" :key="status">
            <StatusBadge :tone="tone">{{ status }}</StatusBadge>
          </dd>
        </div>
      </dl>
    </section>

    <Separator class="my-8" />

    <section class="space-y-3">
      <SectionHeader as="h2" title="AlertBanner" />
      <AlertBanner
        v-for="tone in TONES"
        :key="tone"
        role="note"
        :tone="tone"
        :title="tone"
        message="Bilgilendirme metni burada yer alır."
      />
      <AlertBanner role="note" tone="warning" title="Eylemli" message="Operatör profili eksik.">
        <template #action><Button variant="outline" size="sm">Tamamla</Button></template>
      </AlertBanner>
      <AlertBanner role="note" tone="warning" size="sm" message="Küçük boy, form içinde." />
      <AlertBanner role="note" tone="neutral" size="sm" :icon="null">İkonsuz, <strong>zengin</strong> içerik.</AlertBanner>
    </section>

    <Separator class="my-8" />

    <section class="space-y-4">
      <SectionHeader as="h2" title="ProgressBar ve ParticipationCalendar" />
      <ProgressBar :value="4" :max="10" label="4 / 10" />
      <ProgressBar :value="42" :max="60" label="42 / 60" />
      <ParticipationCalendar
        from="2026-01-01"
        to="2026-12-31"
        selectable
        :days="[
          { date: '2026-03-02', attended: true, nets: [{ id: '1', name: 'Haftalık çevrim', attended: true }] },
          { date: '2026-03-09', attended: false, nets: [{ id: '2', name: 'Haftalık çevrim', attended: false }] },
        ]"
      />
    </section>

    <Separator class="my-8" />

    <section>
      <SectionHeader as="h2" title="EmptyState" />
      <div class="grid gap-3 md:grid-cols-3">
        <EmptyState class="rounded-lg border" message="Yalnızca mesaj" />
        <EmptyState class="rounded-lg border" :icon="Package" compact message="compact" />
        <EmptyState
          class="rounded-lg border border-dashed"
          :icon="Search"
          title="Sonuç bulunamadı"
          message="Aramayı değiştirin."
        >
          <template #action><Button variant="outline" size="sm">Aramayı temizle</Button></template>
        </EmptyState>
      </div>
    </section>

    <Separator class="my-8" />

    <section class="space-y-4">
      <SectionHeader as="h2" title="Card" />
      <p class="text-sm text-muted-foreground">
        Tekrarlanan liste öğeleri için tek kutu. Sayfa bölümlerini sarmak için kullanılmaz.
      </p>
      <div class="grid gap-3 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Varsayılan</CardTitle>
            <StatusBadge tone="success" size="sm">Aktif</StatusBadge>
          </CardHeader>
          <CardDescription>p-4, gap-3; hover yok.</CardDescription>
          <CardFooter class="border-t pt-2">
            <Button variant="outline" size="sm">Düzenle</Button>
          </CardFooter>
        </Card>
        <Card compact>
          <CardHeader>
            <CardTitle>compact</CardTitle>
          </CardHeader>
          <CardDescription>Yoğun listeler: p-3, gap-2.</CardDescription>
        </Card>
        <Card as="RouterLink" to="/design-system" interactive>
          <CardTitle>interactive</CardTitle>
          <CardContent>
            <CardDescription>Kartın tamamı bağlantı (RouterLink) ya da buton.</CardDescription>
          </CardContent>
        </Card>
      </div>
      <div class="grid gap-3 md:grid-cols-3">
        <Card
          v-for="option in cardOptions"
          :key="option"
          as="button"
          compact
          interactive
          :selected="selectedCard === option"
          :aria-pressed="selectedCard === option"
          @click="selectedCard = option"
        >
          <CardTitle>{{ option }}</CardTitle>
          <CardDescription>{{ selectedCard === option ? 'selected' : 'Seçmek için tıklayın' }}</CardDescription>
        </Card>
      </div>
    </section>

    <Separator class="my-8" />

    <section>
      <SectionHeader as="h2" title="ConfirmDialog ve useConfirm" />
      <div class="flex flex-wrap items-center gap-2">
        <Button variant="outline" @click="ask(false)">confirm('...')</Button>
        <Button variant="outline" @click="ask(true)">confirm({ destructive })</Button>
        <Button variant="outline" @click="askTwice">Yerini alan istek</Button>
        <Button variant="outline" @click="openDialog">ConfirmDialog + loading + confirmDisabled</Button>
        <span class="text-sm text-muted-foreground" data-testid="confirm-result">Sonuç: {{ confirmResult }}</span>
      </div>
      <ConfirmDialog
        v-model:open="dialogOpen"
        title="Ekipmanı sil"
        description="Ekipman ve fotoğrafları silinecek."
        confirm-label="Sil"
        destructive
        :loading="isDeleting"
        :confirm-disabled="confirmText.trim() !== 'IC-9700'"
        @confirm="deleteItem"
      >
        <FormField v-slot="{ field }" label="Onaylamak için IC-9700 yazın">
          <Input v-bind="field" v-model="confirmText" autocomplete="off" />
        </FormField>
      </ConfirmDialog>
    </section>

    <Separator class="my-8" />

    <section>
      <SectionHeader as="h2" title="ImageViewer" />
      <p class="mb-2 text-xs text-muted-foreground">
        Küçük görsele tıklayın. Oklar, klavye okları ve kaydırma ile gezinilir; Escape kapatır.
      </p>
      <div class="flex flex-wrap items-center gap-2">
        <button
          v-for="(image, index) in viewerImages"
          :key="image.src"
          type="button"
          class="size-20 cursor-zoom-in overflow-hidden rounded-md border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          :aria-label="image.alt"
          @click="viewerIndex = index"
        >
          <img :src="image.src" alt="" class="size-full object-cover" />
        </button>
        <Button variant="outline" @click="singleViewerOpen = true">Tek görsel + araç çubuğu</Button>
      </div>
      <ImageViewer
        :open="viewerIndex !== null"
        :images="viewerImages"
        :index="viewerIndex ?? 0"
        @update:open="(value) => !value && (viewerIndex = null)"
      />
      <ImageViewer
        v-model:open="singleViewerOpen"
        :images="[viewerImages[0]]"
        title="Sertifika"
        description="Erzurum şubesi · 23 Aralık 2026"
      >
        <template #actions>
          <IconButton label="İndir" size="icon" variant="overlay" @click="toast.success('İndirildi')">
            <Download class="size-5" />
          </IconButton>
        </template>
      </ImageViewer>
    </section>

    <Separator class="my-8" />

    <section>
      <SectionHeader as="h2" title="FormSheet" />
      <div class="flex flex-wrap items-center gap-2">
        <Button v-for="size in SHEET_SIZES" :key="size" variant="outline" @click="openSheet(size)">
          {{ size }}
        </Button>
        <Button variant="outline" @click="openSheet('sm', true)">destructive</Button>
        <Button variant="outline" @click="customFooterOpen = true">footer slotu</Button>
        <Button variant="outline" @click="openSheet('md', false, true)">header-actions</Button>
      </div>
      <FormSheet
        v-model:open="sheetOpen"
        title="Kayıt düzenle"
        description="Gövde kayar, alt bilgi sabit kalır."
        :size="sheetSize"
        :destructive="sheetDestructive"
        :submit-label="sheetDestructive ? 'Reddet' : undefined"
        :submitting="isSubmitting"
        @submit="submitSheet"
      >
        <template v-if="sheetHeaderActions" #header-actions>
          <ActionMenu :actions="SHEET_HEADER_ACTIONS" :visible="0" />
        </template>
        <FormField v-for="n in 12" :key="n" v-slot="{ field }" :label="`Alan ${n}`">
          <Input v-bind="field" />
        </FormField>
        <Button type="button" variant="outline" @click="ask(true)">Sheet üstünde onay</Button>
        <Button type="button" variant="outline" @click="viewerIndex = 0">Sheet üstünde görsel</Button>
        <Button type="button" variant="outline" @click="layerOpen = true">Sheet üstünde tam ekran katman</Button>
      </FormSheet>
      <FormSheet v-model:open="customFooterOpen" title="Özel alt bilgi">
        <p class="text-sm">Açıklamasız sheet.</p>
        <template #footer="{ cancel }">
          <Button type="button" variant="outline" @click="cancel">Kapat</Button>
        </template>
      </FormSheet>
    </section>

    <Separator class="my-8" />

    <section>
      <SectionHeader as="h2" title="FullScreenLayer ve LowSheet" />
      <div class="flex flex-wrap items-center gap-2">
        <Button variant="outline" @click="layerOpen = true">Tam ekran katman</Button>
        <Button variant="outline" @click="openLowSheet(false)">Alçak sheet</Button>
        <Button variant="outline" @click="openLowSheet(true)">desktopPanel</Button>
      </div>
      <FullScreenLayer :open="layerOpen" label="Örnek katman" @close-request="closeLayer">
        <div class="flex flex-1 flex-col items-center justify-center gap-3 p-4">
          <p class="text-sm text-muted-foreground">Escape kapatma ister; dışarı tıklamak bir şey yapmaz.</p>
          <Button variant="outline" @click="openLowSheet(false)">Alçak sheet</Button>
          <Button variant="outline" @click="closeLayer">Kapat</Button>
        </div>
      </FullScreenLayer>
      <LowSheet
        v-model:open="lowSheetOpen"
        title="Stil"
        description="İçeriği kadar yükselir."
        :desktop-panel="lowSheetPanel"
      >
        <Select v-model="lowSheetChoice">
          <SelectTrigger aria-label="Örnek seçim"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="a">Birinci</SelectItem>
            <SelectItem value="b">İkinci</SelectItem>
          </SelectContent>
        </Select>
        <template #footer>
          <Button variant="outline" @click="ask(true)">Onay sor</Button>
          <Button @click="lowSheetOpen = false">Kaydet</Button>
        </template>
      </LowSheet>
    </section>

    <Separator class="my-8" />

    <section>
      <SectionHeader as="h2" title="DetailSheet" />
      <div class="flex flex-wrap items-center gap-2">
        <Button v-for="size in SHEET_SIZES" :key="size" variant="outline" @click="openDetail(size)">
          {{ size }}
        </Button>
        <Button variant="outline" @click="openDetail('md', 'bottom')">bottom</Button>
        <Button variant="outline" @click="openDetail('md', 'right', true)">header-actions</Button>
      </div>
      <DetailSheet
        v-model:open="detailOpen"
        title="Kayıt ayrıntısı"
        description="Başlık, gövde ve alt bilgi aynı sol kenarı paylaşır."
        :size="detailSize"
        :side="detailSide"
      >
        <template v-if="detailHeaderActions" #header-actions>
          <ActionMenu :actions="SHEET_HEADER_ACTIONS" :visible="0" />
        </template>
        <p v-for="n in 12" :key="n" class="text-sm">
          Satır {{ n }}: ayrıntılar, yardım içeriği, listeler ve birden fazla bağımsız eylem bu sheet'te durur.
        </p>
        <template #footer="{ close }">
          <Button type="button" variant="outline" @click="close">Kapat</Button>
        </template>
      </DetailSheet>
    </section>

    <Separator class="my-8" />

    <section class="space-y-4">
      <SectionHeader as="h2" title="Liste: ListToolbar, ListCountLine, ListRow" />

      <p class="text-xs text-muted-foreground">
        Tam genişlik: lg altında filtreler alt Sheet'te; lg ve üzerinde 720px altındaki çubukta "collapses" filtreleri Sheet'e geçer.
      </p>
      <div v-for="box in ['max-w-none', 'max-w-150']" :key="box" :class="box">
        <ListToolbar
          v-model:search="listQuery.search"
          search-placeholder="Çağrı işareti ara..."
          :filters="listFilters"
          :total="48"
          entity="kayıt"
          @change="setListQuery"
        />
        <ListCountLine
          :shown="6"
          :total="48"
          entity="kayıt"
          :shortcut="{ key: 'status', value: 'UNCONFIRMED', current: listQuery.status, count: 2, label: '2 onay bekliyor', tone: 'warning' }"
          :sort="listQuery.sort"
          :sort-options="SORT_OPTIONS"
          @change="setListQuery"
        />
      </div>

      <div v-for="box in DEMO_WIDTHS" :key="box.label" :class="box.class">
        <p class="mb-1 text-xs text-muted-foreground">ListRow · {{ box.label }}</p>
        <ListRow
          title="TA9ABC"
          title-secondary="Mehmet Yılmaz"
          subtitle="23.12.2026 20:00 · Pazartesi çevrimi"
          :fields="DEMO_FIELDS"
          :status="[{ label: 'Onay bekliyor', tone: 'warning' }]"
          :menu="demoMenu"
          clickable
          @select="openSheet('md')"
        />
        <ListRow title="TA9XYZ" subtitle="22.12.2026 21:15" :fields="DEMO_FIELDS" :status="[]" :menu="demoMenu" clickable @select="openSheet('md')" />
        <ListRow
          title="Bina hasarı"
          subtitle="Yakutiye · 14:20 · TA9ABC"
          description="Giriş katındaki kolonlarda çatlak var, bina boşaltıldı; çevrede elektrik kesintisi sürüyor."
          :fields="[{ label: 'Güncelleme', value: '—' }, { label: 'Oy', value: '3 / 0' }]"
          :media="{ src: viewerImages[0]!.src, alt: 'Gözlem fotoğrafı', count: 2 }"
          clickable
          @select="openSheet('md')"
        />
        <ListRow
          title="Pazartesi çevrimi"
          subtitle="23.12.2026 · Erzurum"
          :fields="[{ label: 'Yer', value: 'Yakutiye', priority: 2 }]"
          :media="{ src: viewerImages[0]!.src, alt: 'Sertifika', side: 'left' }"
          clickable
          @select="openSheet('md')"
        >
          <template #actions>
            <IconButton variant="outline" label="Tam ekran önizle" size="icon-sm"><Maximize2 /></IconButton>
            <IconButton variant="outline" label="İndir" size="icon-sm"><Download /></IconButton>
          </template>
        </ListRow>
      </div>

      <div>
        <p class="text-xs text-muted-foreground">Gruplu</p>
        <ListGroupHeader label="Telsiz" :count="4" />
        <ListRow title="Yaesu FT-60" subtitle="Telsiz › El" :fields="[{ label: 'Adet', value: 2, numeric: true }]">
          <template #title-suffix><EyeOff class="size-4 shrink-0 text-muted-foreground" aria-label="Gizli" /></template>
          <template #actions><RowLinkButton to="/design-system" label="Detay" /></template>
        </ListRow>
      </div>

      <div>
        <p class="text-xs text-muted-foreground">ListRowSkeleton</p>
        <ListRowSkeleton :count="2" />
      </div>

      <div class="flex flex-wrap gap-4">
        <StatusDot v-for="tone in TONES" :key="tone" :tone="tone">{{ tone }}</StatusDot>
      </div>
    </section>

    <Separator class="my-8" />

    <section>
      <SectionHeader title="SectionHeader, ikon ve eylem" :icon="Package">
        <template #actions>
          <Button variant="outline" size="sm">Tümünü gör</Button>
        </template>
      </SectionHeader>
      <SectionHeader size="sm" title="SectionHeader size=&quot;sm&quot;, kart içi alt başlık" :icon="Package" />
      <SectionHeader as="h2" title="LoadMoreButton" />
      <LoadMoreButton :loading="isLoadingMore" @load-more="loadMore" />
      <p class="mt-4 text-sm text-muted-foreground lg:hidden">
        MobileFab, AppLayout içinde alt kapsülün yanındaki dock yuvasına taşınır. Bu sayfada AppLayout olmadığı için aşağıdaki yerel dock'ta görünür.
      </p>
      <p class="mt-4 hidden text-sm text-muted-foreground lg:block">MobileFab yalnızca lg altında görünür.</p>
      <div id="mobile-dock" class="group/dock mt-4 flex justify-center lg:hidden" />
      <MobileFab label="Yeni kayıt" @click="openSheet('md')" />
    </section>

    <Separator class="my-8" />

    <section class="space-y-6">
      <SectionHeader as="h2" title="Tabs ve SegmentedControl" />
      <div class="space-y-2">
        <p class="text-xs text-muted-foreground">Sayı tonları: pasif nötr, seçili etkin, uyarı (countTone="warning")</p>
        <Tabs v-model="countTab">
          <TabsList>
            <TabsTrigger value="cevrimler" :count="12">Çevrimler</TabsTrigger>
            <TabsTrigger value="plan" :count="3" count-tone="warning">Plan</TabsTrigger>
            <TabsTrigger value="uyeler" :count="24">Üyeler</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div class="space-y-2">
        <p class="text-xs text-muted-foreground">Dar alan (max-w-80): sığmayan sekmeler "Daha fazla" menüsüne geçer; seçili sekme çubukta kalır</p>
        <div class="max-w-80">
          <PageTabs :tabs="overflowTabs" default-value="plan">
            <template #genel>
              <p class="text-sm text-muted-foreground">Genel içerik</p>
            </template>
            <template #plan>
              <p class="text-sm text-muted-foreground">Plan içeriği</p>
            </template>
            <template #sertifika>
              <p class="text-sm text-muted-foreground">Sertifika içeriği</p>
            </template>
            <template #uyeler>
              <p class="text-sm text-muted-foreground">Üye içeriği</p>
            </template>
            <template #envanter>
              <p class="text-sm text-muted-foreground">Envanter içeriği</p>
            </template>
          </PageTabs>
        </div>
      </div>
      <div class="grid gap-8 md:grid-cols-2">
        <div class="space-y-2">
          <p class="text-xs text-muted-foreground">Bir panelin görünümü: SegmentedControl</p>
          <Card>
            <CardContent class="space-y-4">
              <SegmentedControl
                v-model="geoView"
                aria-label="Coğrafya görünümü"
                :options="[{ value: 'ulke', label: 'Ülkeler' }, { value: 'sehir', label: 'Şehirler' }, { value: 'ilce', label: 'İlçeler' }]"
              />
              <p class="text-sm text-muted-foreground">Yalnızca bu panelin verisi değişir; sayfanın bölümleri aynı kalır.</p>
            </CardContent>
          </Card>
        </div>
        <div class="space-y-2">
          <p class="text-xs text-muted-foreground">Sayfa bölümleri: Tabs</p>
          <Tabs v-model="sectionTab">
            <TabsList>
              <TabsTrigger value="genel">Genel</TabsTrigger>
              <TabsTrigger value="plan" :count="3">Plan</TabsTrigger>
              <TabsTrigger value="uyeler" :count="24">Üyeler</TabsTrigger>
            </TabsList>
            <TabsContent value="genel" class="pt-4">
              <p class="text-sm text-muted-foreground">Sayfanın genel bilgileri.</p>
            </TabsContent>
            <TabsContent value="plan" class="pt-4">
              <p class="text-sm text-muted-foreground">Plan bölümü.</p>
            </TabsContent>
            <TabsContent value="uyeler" class="pt-4">
              <p class="text-sm text-muted-foreground">Üye bölümü.</p>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </section>

    <Separator class="my-8" />

    <section class="space-y-6">
      <SectionHeader as="h2" title="Gölge, köşe ve ikon boyutu" />
      <div class="space-y-2">
        <SectionHeader size="sm" title="Cam yüzeyler: trac-glass" class="mb-0" />
        <Button variant="outline" size="sm" @click="themeStore.setTransparency(themeStore.transparency === 'off' ? 'auto' : 'off')">
          Saydamlık: {{ themeStore.transparency === 'off' ? 'kapalı' : 'otomatik' }}
        </Button>
        <div class="flex flex-wrap items-end gap-4 rounded-md bg-linear-to-r from-primary/40 via-warning/40 to-success/40 p-4">
          <div class="trac-glass flex h-16 w-64 items-center justify-center rounded-full text-sm shadow-md">Alt kapsül</div>
          <div class="trac-glass flex h-32 w-64 items-center justify-center rounded-2xl text-sm shadow-md">Menü kartı</div>
          <div class="trac-glass flex h-24 w-40 items-center justify-center rounded-md text-sm">Açılır menü</div>
        </div>
      </div>
      <div class="space-y-2">
        <SectionHeader size="sm" title="Gölge: yüzen katmanlar shadow-md, kartlar shadow-card" class="mb-0" />
        <div class="flex flex-wrap gap-4">
          <div class="rounded-lg border bg-popover p-4 text-sm shadow-md">Yüzen katman (shadow-md)</div>
          <div class="rounded-lg border bg-background p-4 text-sm">Kutu (gölge yok)</div>
        </div>
      </div>
      <div class="space-y-2">
        <SectionHeader size="sm" title="Köşe" class="mb-0" />
        <div class="flex flex-wrap items-center gap-4 text-xs">
          <div class="rounded-lg border p-4">rounded-lg · kutu</div>
          <div class="rounded-md border px-3 py-2">rounded-md · kontrol</div>
          <div class="rounded-md border bg-muted p-0.75"><div class="rounded-sm bg-background px-2 py-1">rounded-sm · iç segment</div></div>
          <span class="rounded-full bg-primary px-3 py-1 text-primary-foreground">rounded-full · rozet</span>
          <div class="rounded-t-xl border px-4 py-2">rounded-t-xl · alt sheet</div>
        </div>
      </div>
      <div class="space-y-2">
        <SectionHeader size="sm" title="İkon boyutu" class="mb-0" />
        <div class="flex flex-wrap items-end gap-6 text-xs text-muted-foreground">
          <span v-for="[cls, usage] in ICON_SIZES" :key="cls" class="flex flex-col items-center gap-1">
            <Package :class="cls" aria-hidden="true" />
            {{ cls }} · {{ usage }}
          </span>
        </div>
      </div>
    </section>

    <Separator class="my-8" />

    <section>
      <SectionHeader as="h2" title="StatCard" />
      <div class="grid gap-4 md:grid-cols-2">
        <StatCard title="height=&quot;md&quot;" :icon="Clock" height="md">
          <div class="size-full rounded-md border border-dashed" />
        </StatCard>
        <StatCard title="height=&quot;lg&quot;" :icon="Clock" height="lg">
          <div class="size-full rounded-md border border-dashed" />
        </StatCard>
        <StatCard title="loading" loading />
        <StatCard title="error" error />
      </div>
    </section>

    <Separator class="my-8" />

    <section>
      <SectionHeader as="h2" title="Diğer primitifler" />
      <div class="flex flex-wrap items-center gap-6">
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button variant="outline">DropdownMenu</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel>Etiket</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem><Radio class="size-4" />Öğe</DropdownMenuItem>
            <DropdownMenuItem disabled>Devre dışı</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <UserAvatar class="size-10" />
        <div class="w-48 space-y-2">
          <Skeleton class="h-4 w-full" />
          <Skeleton class="h-4 w-2/3" />
        </div>
      </div>
    </section>
  </main>
</template>
