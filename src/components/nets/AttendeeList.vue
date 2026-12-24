<script setup lang="ts">
import { destructiveFirst } from '@/lib/actions'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Award, Edit2, Search, Trash2, User, Users } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  DetailSheet,
  EmptyState,
  ListCountLine,
  ListRow,
  ListRowSkeleton,
  ListToolbar,
  type ActionMenuItem,
  type ListRowField,
} from '@/components/shared'

interface Attendee {
  id: string
  callSign: string
  name?: string
  city?: string
  district?: string
  readability?: number
  signalStrength?: number
  createdAt: string
  picture?: string | null
  operatorId?: string
}

interface Props {
  attendees: Attendee[]
  isLoading: boolean
  canManage: boolean
  showCertificateDownload?: boolean
  canDownloadOthersCertificates?: boolean
  currentUserOperatorId?: string
  /** Marks the viewer's own row. */
  highlightOwn?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showCertificateDownload: false,
  canDownloadOthersCertificates: false,
  highlightOwn: false
})

const emit = defineEmits<{
  edit: [attendee: Attendee]
  delete: [attendee: Attendee]
  downloadCertificate: [attendee: Attendee]
}>()

const { t } = useI18n()
const router = useRouter()

const searchQuery = ref('')
const selectedId = ref<string | null>(null)

const filteredAttendees = computed(() => {
  const query = searchQuery.value.toLocaleLowerCase('tr-TR').trim()
  if (!query) return props.attendees
  return props.attendees.filter(a =>
    [a.callSign, a.name, a.city, a.district].some(value => value?.toLocaleLowerCase('tr-TR').includes(query)),
  )
})

// The newest attendee is first in the list and has the highest order number.
const orderNumbers = computed(
  () => new Map(props.attendees.map((a, index) => [a.id, props.attendees.length - index])),
)

const selected = computed(() => props.attendees.find(a => a.id === selectedId.value) ?? null)

const titleFor = (attendee: Attendee) => `#${orderNumbers.value.get(attendee.id)} ${attendee.callSign}`

const locationFor = (attendee: Attendee) =>
  [attendee.city, attendee.district].filter(Boolean).join(', ')

const fieldsFor = (attendee: Attendee): ListRowField[] => [
  { label: t('operators.signal'), value: attendee.signalStrength ?? '—', numeric: true },
  { label: t('operators.readability'), value: attendee.readability ?? '—', numeric: true },
]

const isOwnRow = (attendee: Attendee) =>
  props.highlightOwn && !!props.currentUserOperatorId && attendee.operatorId === props.currentUserOperatorId

const canDownloadCertificate = (attendee: Attendee) => {
  if (!props.showCertificateDownload) return false
  if (props.canDownloadOthersCertificates) return true
  return !!props.currentUserOperatorId && attendee.operatorId === props.currentUserOperatorId
}

function actionsFor(attendee: Attendee): ActionMenuItem[] {
  const actions: ActionMenuItem[] = []
  if (attendee.operatorId) {
    actions.push({ key: 'profile', label: t('common.profile'), icon: User, onSelect: () => router.push(`/operators/${attendee.operatorId}`) })
  }
  if (canDownloadCertificate(attendee)) {
    actions.push({ key: 'certificate', label: t('certificates.download'), icon: Award, onSelect: () => emit('downloadCertificate', attendee) })
  }
  if (props.canManage) {
    actions.push({ key: 'edit', label: t('common.edit'), icon: Edit2, onSelect: () => emit('edit', attendee) })
    actions.push({ key: 'delete', label: t('common.delete'), icon: Trash2, destructive: true, onSelect: () => emit('delete', attendee) })
  }
  return actions
}

// Close the sheet first so that the action's own dialog or sheet is not stacked on it.
function runFromSheet(action: ActionMenuItem) {
  selectedId.value = null
  action.onSelect?.()
}
</script>

<template>
  <div class="space-y-4">
    <template v-if="!isLoading">
      <div class="flex justify-end gap-2">
        <slot name="actions" />
      </div>
      <ListToolbar
        :search="searchQuery"
        :search-placeholder="t('common.search')"
        @update:search="searchQuery = $event"
      />
    </template>

    <div>
      <ListCountLine
        :shown="filteredAttendees.length"
        :total="attendees.length"
        :entity="t('list.p8.attendeeEntity')"
        :loading="isLoading"
      />
      <Separator />

      <div v-if="isLoading" class="@container">
        <ListRowSkeleton :count="6" />
      </div>

      <EmptyState
        v-else-if="filteredAttendees.length === 0"
        :icon="searchQuery ? Search : Users"
        :message="searchQuery ? t('common.noResults') : t('netDetail.noAttendees')"
      >
        <template v-if="searchQuery" #action>
          <Button variant="link" size="sm" @click="searchQuery = ''">
            {{ t('common.clearSearch') }}
          </Button>
        </template>
      </EmptyState>

      <div v-else class="@container">
        <ListRow
          v-for="attendee in filteredAttendees"
          :key="attendee.id"
          :title="titleFor(attendee)"
          :title-secondary="attendee.name"
          :subtitle="locationFor(attendee) || undefined"
          :fields="fieldsFor(attendee)"
          :menu="actionsFor(attendee)"
          :class="isOwnRow(attendee) ? 'bg-primary/10' : undefined"
          clickable
          @select="selectedId = attendee.id"
        >
          <template v-if="isOwnRow(attendee)" #title-suffix>
            <span class="text-xs font-normal text-muted-foreground">{{ t('stats.contest.you') }}</span>
          </template>
        </ListRow>
      </div>
    </div>
  </div>

  <DetailSheet
    :open="selected !== null"
    :title="selected ? titleFor(selected) : ''"
    :description="selected?.name"
    size="sm"
    @update:open="(open) => !open && (selectedId = null)"
  >
    <template v-if="selected">
      <p v-if="locationFor(selected)" class="text-sm">{{ locationFor(selected) }}</p>
      <dl class="grid grid-cols-2 gap-4 text-sm">
        <div v-for="field in fieldsFor(selected)" :key="field.label">
          <dt class="text-muted-foreground">{{ field.label }}</dt>
          <dd class="tabular-nums">{{ field.value }}</dd>
        </div>
      </dl>
    </template>
    <template #footer="{ close }">
      <template v-if="selected">
        <Button
          v-for="action in destructiveFirst(actionsFor(selected))"
          :key="action.key"
          :variant="action.destructive ? 'destructive' : 'outline'"
          @click="runFromSheet(action)"
        >
          {{ action.label }}
        </Button>
      </template>
      <Button variant="outline" @click="close">{{ t('common.close') }}</Button>
    </template>
  </DetailSheet>
</template>
