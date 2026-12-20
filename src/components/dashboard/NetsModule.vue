<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Radio } from 'lucide-vue-next'
import { NetCard, NetCardSkeleton } from '@/components/shared'

interface ActiveNet {
  id: string
  name: string
  attendeeCount: number
  startedAt: string
  durationMinutes: number
  certificateTemplateId?: string | null
  branch?: {
    id: string
    name: string
    isHeadquarters?: boolean
  }
  branchCallSign?: {
    id: string
    callSign: string
  }
  callSign?: string | null
}

interface PendingNet {
  id: string
  name: string
  scheduledAt?: string | null
  estimatedDurationMinutes?: number | null
  certificateTemplateId?: string | null
  branch?: {
    id: string
    name: string
    isHeadquarters?: boolean
  }
  branchCallSign?: {
    id: string
    callSign: string
  }
  callSign?: string | null
}

interface CancelledNet {
  id: string
  name: string
  endedAt?: string
  certificateTemplateId?: string | null
  branch?: {
    id: string
    name: string
    isHeadquarters?: boolean
  }
  branchCallSign?: {
    id: string
    callSign: string
  }
  callSign?: string | null
}

interface DisplayNet {
  id: string
  name: string
  status: 'active' | 'pending' | 'completed' | 'cancelled'
  attendeeCount?: number
  durationMinutes?: number
  startedAt?: string
  endedAt?: string
  scheduledAt?: string | null
  estimatedDurationMinutes?: number | null
  certificateTemplateId?: string | null
  branchLabel?: string
}

interface Props {
  activeNets: ActiveNet[]
  pendingNets: PendingNet[]
  recentNets: ActiveNet[]
  cancelledNets: CancelledNet[]
  isLoading?: boolean
  maxNets?: number
}

const props = withDefaults(defineProps<Props>(), {
  cancelledNets: () => [],
  isLoading: false,
  maxNets: 3,
})

const { t } = useI18n()

const resolveBranchLabel = (
  branch?: { name: string; isHeadquarters?: boolean },
  branchCallSign?: { callSign: string },
  callSign?: string | null
) => {
  if (!branch) return undefined
  const cs = callSign ?? branchCallSign?.callSign
  if (cs) {
    return `${cs} · ${branch.name}`
  }
  return branch.name
}

const displayNets = computed<DisplayNet[]>(() => {
  const result: DisplayNet[] = []
  const max = props.maxNets
  
  for (const net of props.activeNets) {
    if (result.length >= max) break
    result.push({
      id: net.id,
      name: net.name,
      startedAt: net.startedAt,
      status: 'active',
      attendeeCount: net.attendeeCount,
      durationMinutes: net.durationMinutes,
      certificateTemplateId: net.certificateTemplateId,
      branchLabel: resolveBranchLabel(net.branch, net.branchCallSign, net.callSign),
    })
  }
  
  for (const net of props.pendingNets) {
    if (result.length >= max) break
    result.push({
      id: net.id,
      name: net.name,
      scheduledAt: net.scheduledAt,
      estimatedDurationMinutes: net.estimatedDurationMinutes,
      status: 'pending',
      certificateTemplateId: net.certificateTemplateId,
      branchLabel: resolveBranchLabel(net.branch, net.branchCallSign, net.callSign),
    })
  }
  
  for (const net of props.recentNets) {
    if (result.length >= max) break
    result.push({
      id: net.id,
      name: net.name,
      status: 'completed',
      attendeeCount: net.attendeeCount,
      durationMinutes: net.durationMinutes,
      certificateTemplateId: net.certificateTemplateId,
      branchLabel: resolveBranchLabel(net.branch, net.branchCallSign, net.callSign),
    })
  }

  for (const net of props.cancelledNets) {
    if (result.length >= max) break
    result.push({
      id: net.id,
      name: net.name,
      status: 'cancelled',
      endedAt: net.endedAt,
      certificateTemplateId: net.certificateTemplateId,
      branchLabel: resolveBranchLabel(net.branch, net.branchCallSign, net.callSign),
    })
  }

  return result
})

</script>

<template>
  <section>
    <h3 class="text-sm font-medium text-muted-foreground flex items-center gap-2 mb-4">
      <Radio class="h-4 w-4" />
      {{ t('dashboard.nets') }}
    </h3>

    <div v-if="isLoading" class="grid grid-cols-1 lg:grid-cols-3 gap-3">
      <NetCardSkeleton v-for="i in 3" :key="i" />
    </div>

    <template v-else>
      <div v-if="displayNets.length > 0" class="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <NetCard
          v-for="net in displayNets"
          :key="net.id"
          :id="net.id"
          :name="net.name"
          :status="net.status"
          :attendee-count="net.attendeeCount"
          :duration-minutes="net.durationMinutes"
          :started-at="net.startedAt"
          :ended-at="net.endedAt"
          :scheduled-at="net.scheduledAt"
          :estimated-duration-minutes="net.estimatedDurationMinutes"
          :branch-label="net.branchLabel"
          :has-certificate="!!net.certificateTemplateId"
        />
      </div>

      <div v-else class="py-4 text-center">
        <p class="text-sm text-muted-foreground">{{ t('dashboard.noNets') }}</p>
      </div>
    </template>
  </section>
</template>
