import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAsyncStaleGuard } from './useAsyncStaleGuard'
import { useListQuery } from './useListQuery'
import { api } from '@/lib/api'
import { facetCount, type FilterOption, type ListFilter } from '@/lib/filters'
import type { FacetedList, Facets } from '@/types/facets'
import type { NetSchedulerListItem, NetSchedulerStatus, NetSchedulerStatusFilter } from '@/types/net-scheduler'

export interface SchedulerPlanListOptions {
  /** URL prefix of the query keys: `plan` gives `plan.search`, `plan.status`, ... */
  prefix?: string
  /** Fixed branch of a detail page; no Şube filter then */
  branchId?: () => string | undefined
  /** Şube filter, as the nets list has it: values `my-branches`, `all` and `branch:<id>` */
  branchFilter?: { options: () => FilterOption[]; defaultValue: 'my-branches' | 'all' }
  /** Nothing is fetched while this is false (the user may not see plans) */
  enabled?: () => boolean
}

const PAGE_SIZE = 6
const STATUSES: readonly NetSchedulerStatus[] = ['active', 'paused', 'ended']

/**
 * Data of the net plan list (#187, D93). Call it in the page, not in the tab, so the list loads
 * with the page (the Plan tab shows `total`) and survives tab switches. Render with `SchedulerPlanList`.
 */
export function useSchedulerPlanList(options: SchedulerPlanListOptions = {}) {
  const { t } = useI18n()
  const branch = options.branchId ? undefined : options.branchFilter
  const defaultBranchFilter: string = branch?.defaultValue ?? 'all'
  const query = useListQuery(
    { search: '', status: 'current', branchFilter: defaultBranchFilter, branchId: '' },
    {
      prefix: options.prefix ?? 'plan',
      allowed: {
        status: ['current', ...STATUSES, 'all'] satisfies NetSchedulerStatusFilter[],
        branchFilter: defaultBranchFilter === 'my-branches' ? ['all', 'my-branches', 'selected'] : ['all', 'selected'],
      },
    },
  )

  const items = ref<NetSchedulerListItem[]>([])
  /** `undefined` until the first response */
  const total = ref<number>()
  const facets = ref<Facets>()
  const isLoading = ref(true)
  const isLoadingMore = ref(false)
  const loadFailed = ref(false)
  const loadMoreFailed = ref(false)
  const guard = useAsyncStaleGuard()

  /** API query without paging; `null` while disabled */
  const apiQuery = computed(() => {
    if (options.enabled && !options.enabled()) return null
    const applied = query.applied.value
    const params = new URLSearchParams({ status: applied.status })
    if (applied.search.trim()) params.set('search', applied.search.trim())
    if (options.branchId) {
      const branchId = options.branchId()
      if (!branchId) return null
      params.set('branchId', branchId)
    } else if (branch) {
      if (applied.branchFilter !== 'selected') params.set('branchFilter', applied.branchFilter)
      else if (applied.branchId) {
        params.set('branchFilter', 'branch')
        params.set('branchId', applied.branchId)
      }
    }
    return params.toString()
  })

  async function fetchList(append = false) {
    const base = apiQuery.value
    if (base === null) return
    const token = append ? guard.beginAppend() : guard.beginReplace()
    loadMoreFailed.value = false
    if (append) isLoadingMore.value = true
    else {
      isLoading.value = true
      isLoadingMore.value = false
      loadFailed.value = false
    }
    try {
      const offset = append ? items.value.length : 0
      const response = await api.get<FacetedList<NetSchedulerListItem>>(
        `/net-schedulers?${base}&limit=${PAGE_SIZE}&offset=${offset}`,
      )
      if (!guard.isCurrent(token)) return
      items.value = append ? [...items.value, ...response.data] : response.data
      total.value = response.total
      if (!append) facets.value = response.facets
    } catch {
      if (!guard.isCurrent(token)) return
      if (append) loadMoreFailed.value = true
      else {
        items.value = []
        total.value = undefined
        facets.value = undefined
        loadFailed.value = true
      }
    } finally {
      if (guard.isCurrent(token)) {
        isLoading.value = false
        isLoadingMore.value = false
      }
    }
  }

  watch(apiQuery, () => void fetchList(), { immediate: true })

  const filters = computed<ListFilter[]>(() => {
    const count = (status: NetSchedulerStatus) => facetCount(facets.value, 'status', status)
    const counted = (value: string, label: string, statuses: readonly NetSchedulerStatus[]): FilterOption => ({
      value,
      label,
      count: facets.value?.status ? statuses.reduce((sum, status) => sum + count(status), 0) : undefined,
    })
    const status: ListFilter = {
      key: 'status',
      label: t('list.filter.status'),
      value: query.state.status,
      defaultValue: 'current',
      options: [
        counted('current', t('scheduler.filterCurrent'), ['active', 'paused']),
        counted('active', t('list.value.active'), ['active']),
        counted('paused', t('scheduler.statusPaused'), ['paused']),
        counted('ended', t('scheduler.statusEnded'), ['ended']),
        counted('all', t('list.all'), STATUSES),
      ],
    }
    if (!branch) return [status]
    return [
      {
        key: 'branchFilter',
        label: t('list.filter.branch'),
        value: query.state.branchFilter === 'selected' ? `branch:${query.state.branchId}` : query.state.branchFilter,
        defaultValue: defaultBranchFilter,
        collapses: true,
        options: branch.options(),
      },
      status,
    ]
  })

  /** For `ListToolbar`'s `@change` */
  function setFilters(values: Record<string, string>) {
    if (values.branchFilter?.startsWith('branch:')) {
      query.set({ ...values, branchFilter: 'selected', branchId: values.branchFilter.slice(7) })
    } else if ('branchFilter' in values) query.set({ ...values, branchId: '' })
    else query.set(values)
  }

  return reactive({
    search: computed(() => query.state.search),
    setSearch: (value: string) => {
      query.state.search = value
    },
    filters,
    setFilters,
    items,
    total,
    facets,
    isLoading,
    isLoadingMore,
    loadFailed,
    loadMoreFailed,
    hasMore: computed(() => items.value.length < (total.value ?? 0)),
    loadMore: () => {
      if (!isLoadingMore.value) void fetchList(true)
    },
    /** Reload from the first row; call after a plan is created or changed */
    refresh: () => void fetchList(),
  })
}

export type SchedulerPlanListState = ReturnType<typeof useSchedulerPlanList>
