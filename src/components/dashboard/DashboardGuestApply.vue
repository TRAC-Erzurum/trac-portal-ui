<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Building2 } from 'lucide-vue-next'
import { toast } from 'vue-sonner'
import { EmptyState, ListRow, ListRowSkeleton, StatusDot } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import type { LatLng } from '@/lib/maidenhead'
import { translateError } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import type { FacetedList } from '@/types/facets'
import DashboardPointsMap from './DashboardPointsMap.vue'
import DashboardWidget from './widgets/DashboardWidget.vue'
import { useBlockData } from './useBlockData'
import { ownPoint } from './own-point'

interface ApplyBranch {
  id: string
  name: string
  city?: string | null
  isHeadquarters: boolean
  isActive: boolean
}

const MAX_BRANCHES = 2

const { t } = useI18n()
const authStore = useAuthStore()
const enabled = computed(() => authStore.isGuest && authStore.hasOperator)
const own = computed(() => ownPoint(authStore.user?.operator))
const points = ref<{ id: string; label: string; at: LatLng }[]>([])
const applying = ref<string | null>(null)

const sameCity = (a?: string | null, b?: string | null) =>
  !!a?.trim() && a.trim().toLocaleLowerCase('tr') === b?.trim().toLocaleLowerCase('tr')

async function fetchPoints(branches: ApplyBranch[]) {
  const found = await Promise.all(
    branches.map(async (branch) => {
      if (!branch.city?.trim()) return null
      try {
        const res = await api.get<{ lat: number; lng: number } | null>(
          `/qth/geocode?city=${encodeURIComponent(branch.city.trim())}`,
        )
        if (!res || !Number.isFinite(res.lat) || !Number.isFinite(res.lng)) return null
        return { id: branch.id, label: branch.name, at: [res.lat, res.lng] as LatLng }
      } catch {
        return null
      }
    }),
  )
  points.value = found.filter((point) => point !== null)
}

const { data, loading, failed, load } = useBlockData(async () => {
  const [list, memberships] = await Promise.all([
    api.get<FacetedList<ApplyBranch>>('/branches?pageNumber=1&pageSize=100'),
    api.get<{ branchId: string; status: string }[]>('/users/me/memberships'),
  ])
  const pending = new Set(memberships.filter((m) => m.status === 'pending').map((m) => m.branchId))
  const city = authStore.user?.operator?.city
  const score = (b: ApplyBranch) =>
    (pending.has(b.id) ? 4 : 0) + (sameCity(b.city, city) ? 2 : 0) + (b.isHeadquarters ? 1 : 0)
  const branches = (list.data ?? [])
    .filter((b) => b.isActive !== false)
    .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name, 'tr'))
    .slice(0, MAX_BRANCHES)
  // The map is an addition; the rows do not wait for it.
  void fetchPoints(branches)
  return branches.map((b) => ({ ...b, pending: pending.has(b.id) }))
})
if (enabled.value) void load()

async function apply(branchId: string) {
  if (applying.value) return
  applying.value = branchId
  try {
    await api.post(`/branches/${branchId}/members`)
    toast.success(t('memberships.requestSent'))
    await load()
  } catch (e) {
    toast.error(translateError((e as { message?: string }).message ?? 'error.serverError'))
  } finally {
    applying.value = null
  }
}

const visible = computed(
  () => enabled.value && (loading.value || failed.value || (data.value?.length ?? 0) > 0),
)
</script>

<template>
  <DashboardWidget v-if="visible" :icon="Building2" :title="t('home.guest.title')">
    <ListRowSkeleton v-if="loading" :count="2" class="px-2" />
    <EmptyState v-else-if="failed" variant="error" compact @retry="load" />
    <div v-else class="space-y-3 p-3">
      <p class="text-sm">{{ t('home.guest.intro') }}</p>
      <div>
        <ListRow v-for="branch in data" :key="branch.id" :title="branch.name" :subtitle="branch.city ?? undefined">
          <template #actions>
            <StatusDot v-if="branch.pending" tone="warning">{{ t('home.guest.pending') }}</StatusDot>
            <Button v-else variant="outline" size="sm" :disabled="!!applying" @click="apply(branch.id)">
              {{ t('home.guest.apply') }}
            </Button>
          </template>
        </ListRow>
      </div>
      <template v-if="points.length">
        <DashboardPointsMap :points="points" :own="own" />
        <p v-if="own" class="text-xs text-muted-foreground">{{ t('home.guest.mapYou') }}</p>
      </template>
    </div>
  </DashboardWidget>
</template>
