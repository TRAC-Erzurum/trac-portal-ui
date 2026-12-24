<!--
  Tabbed page area, kept in the `tab` query key. Put it directly under the header block / page header.
  One named slot per tab value; only the selected one is mounted. With a single visible tab no bar renders.

  <PageTabs :tabs="[{ value: 'overview', label: t('tabs.overview') },
                    { value: 'members', label: t('tabs.members'), count: membersTotal, visible: isMember }]"
            default-value="overview">
    <template #overview>...</template>
    <template #members>...</template>
  </PageTabs>

  Pages that need the selected value call `usePageTab(tabs, 'overview')`.
-->
<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useResizeObserver } from '@vueuse/core'
import { ChevronDown } from 'lucide-vue-next'
import { Tabs, TabsContent, TabsCount, TabsList, TabsTrigger, tabsTriggerClass } from '@/components/ui/tabs'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { usePageTab, type PageTab } from '@/composables/usePageTab'

const props = withDefaults(defineProps<{
  tabs: PageTab[]
  defaultValue: string
  /** Set `false` while tab visibility is still loading, so a deep-linked `?tab=` is not dropped. */
  ready?: boolean
}>(), {
  ready: true,
})

defineSlots<Record<string, () => unknown>>()

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { current, visibleTabs, select } = usePageTab(() => props.tabs, () => props.defaultValue)

// An unknown or hidden `tab` value is dropped without a history entry.
const ownRoute = route.name
watch(
  [() => route.query.tab, visibleTabs, () => props.ready],
  ([value, tabs, ready]) => {
    if (!ready || value === undefined || route.name !== ownRoute) return
    if (tabs.some((tab) => tab.value === value)) return
    const query = { ...route.query }
    delete query.tab
    void router.replace({ query, hash: route.hash })
  },
  { immediate: true },
)

const items = computed(() =>
  visibleTabs.value.map((tab) => ({
    ...tab,
    badge: tab.count == null ? undefined : tab.count > 999 ? '999+' : tab.count,
  })),
)

// Widths come from an invisible copy of all tabs, so tabs in the menu can still be measured.
const barRef = shallowRef<HTMLElement | null>(null)
const measureRef = shallowRef<HTMLElement | null>(null)
const barWidth = ref(0)
const widths = ref<number[]>([])
const GAP = 4 // `gap-1`

function measure() {
  if (!barRef.value || !measureRef.value) return
  barWidth.value = barRef.value.clientWidth
  widths.value = Array.from(measureRef.value.children, (el) => (el as HTMLElement).offsetWidth)
}

useResizeObserver(barRef, measure)
useResizeObserver(measureRef, measure)
watch(items, measure, { flush: 'post' })

const inBar = computed(() => {
  const all = items.value
  // The last measured child is the "more" trigger.
  if (widths.value.length !== all.length + 1 || barWidth.value === 0) return all
  const width = (index: number) => widths.value[index]! + GAP
  const total = all.reduce((sum, _, index) => sum + width(index), -GAP)
  if (total <= barWidth.value) return all

  const budget = barWidth.value - widths.value[all.length]!
  const selected = all.findIndex((tab) => tab.value === current.value)
  let used = width(selected)
  const taken = new Set([selected])
  for (let index = 0; index < all.length; index++) {
    if (index === selected) continue
    if (used + width(index) > budget) break
    used += width(index)
    taken.add(index)
  }
  return all.filter((_, index) => taken.has(index))
})

const inMenu = computed(() => items.value.filter((tab) => !inBar.value.includes(tab)))
</script>

<template>
  <slot
    v-if="items.length === 1"
    :name="items[0]!.value"
  />
  <Tabs
    v-else-if="items.length > 1"
    :model-value="current"
    @update:model-value="select(String($event))"
  >
    <div class="sticky top-[calc(3rem+env(safe-area-inset-top,0px))] z-10 lg:top-12">
      <div
        aria-hidden="true"
        class="invisible absolute inset-x-0 top-0 h-0 overflow-hidden"
      >
        <div
          ref="measureRef"
          class="flex w-max gap-1"
        >
          <span
            v-for="tab in items"
            :key="tab.value"
            :class="tabsTriggerClass"
          >
            {{ tab.label }}
            <TabsCount
              v-if="tab.badge !== undefined"
              :count="tab.badge"
              :tone="tab.countTone"
            />
          </span>
          <span :class="tabsTriggerClass">
            {{ t('tabs.more') }}
            <ChevronDown class="size-4" />
          </span>
        </div>
      </div>

      <div ref="barRef">
        <TabsList>
          <TabsTrigger
            v-for="tab in inBar"
            :key="tab.value"
            :value="tab.value"
            :count="tab.badge"
            :count-tone="tab.countTone"
          >
            {{ tab.label }}
          </TabsTrigger>

          <template #trailing>
            <DropdownMenu v-if="inMenu.length">
              <DropdownMenuTrigger :class="tabsTriggerClass">
                {{ t('tabs.more') }}
                <ChevronDown
                  class="size-4"
                  aria-hidden="true"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  v-for="tab in inMenu"
                  :key="tab.value"
                  class="justify-between gap-6"
                  @select="select(tab.value)"
                >
                  <span>{{ tab.label }}</span>
                  <span
                    v-if="tab.badge !== undefined"
                    class="font-mono text-muted-foreground tabular-nums"
                  >{{ tab.badge }}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </template>
        </TabsList>
      </div>
    </div>

    <TabsContent
      v-for="tab in items"
      :key="tab.value"
      :value="tab.value"
      class="pt-4"
    >
      <slot :name="tab.value" />
    </TabsContent>
  </Tabs>
</template>
