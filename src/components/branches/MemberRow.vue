<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useMediaQuery } from '@vueuse/core'
import { ShieldCheck, Trash2, UserCog } from 'lucide-vue-next'
import { DetailSheet, FormField, ListRow, type ActionMenuItem } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatCallSign } from '@/lib/formatters'
import { MEMBERSHIP_STATUS_TONE, roleShowsShield } from '@/lib/status-tones'

/**
 * Row of a branch member (#182, D67). Without management rights the row links to the operator.
 * With them, wide screens keep the link and add a "⋯" menu; narrow screens open a Sheet (D55).
 */
interface Props {
  role: string
  operatorId?: string
  operator?: {
    callSign?: string
    prefix?: string
    suffix?: string
    fullName?: string
    user?: { fullName?: string; globalRole?: string } | null
  }
  pending?: boolean
  canChangeRole?: boolean
  canRemove?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  operatorId: undefined,
  operator: undefined,
  pending: false,
  canChangeRole: false,
  canRemove: false,
})

const emit = defineEmits<{
  roleChange: [role: string]
  remove: []
}>()

const { t } = useI18n()
const router = useRouter()
const isWide = useMediaQuery('(min-width: 1024px)')
const sheetOpen = ref(false)

const fullName = computed(() => props.operator?.user?.fullName || props.operator?.fullName || '')
const callSign = computed(() => {
  const op = props.operator
  if (!op?.callSign) return ''
  return formatCallSign({ callSign: op.callSign, prefix: op.prefix, suffix: op.suffix })
})
const title = computed(() => callSign.value || fullName.value || t('common.unknown'))
const shownRole = computed(() => (props.operator?.user?.globalRole === 'super_admin' ? 'super_admin' : props.role))
const link = computed(() => (props.operatorId ? `/operators/${props.operatorId}` : undefined))
const manageable = computed(() => !props.pending && (props.canChangeRole || props.canRemove))
const opensSheet = computed(() => manageable.value && !isWide.value)

const menu = computed<ActionMenuItem[]>(() => {
  const items: ActionMenuItem[] = []
  if (!manageable.value) return items
  if (props.canChangeRole) {
    items.push({ key: 'role', label: t('list.p9.changeRole'), icon: UserCog, onSelect: () => { sheetOpen.value = true } })
  }
  if (props.canRemove) {
    items.push({ key: 'remove', label: t('branches.removeMember'), icon: Trash2, destructive: true, onSelect: () => emit('remove') })
  }
  return items
})

function changeRole(role: unknown) {
  if (typeof role !== 'string' || !role || role === props.role) return
  sheetOpen.value = false
  emit('roleChange', role)
}

function remove() {
  sheetOpen.value = false
  emit('remove')
}

function openProfile() {
  if (link.value) void router.push(link.value)
}
</script>

<template>
  <div>
    <ListRow
      :title="title"
      :subtitle="callSign ? fullName : undefined"
      :to="opensSheet ? undefined : link"
      :clickable="opensSheet"
      :fields="[{ label: t('list.field.role'), value: t(`roles.${shownRole}`) }]"
      :status="pending ? [{ label: t('memberships.pending'), tone: MEMBERSHIP_STATUS_TONE.pending }] : []"
      :menu="menu"
      @select="sheetOpen = true"
    >
      <template v-if="roleShowsShield(shownRole)" #title-suffix>
        <ShieldCheck class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </template>
    </ListRow>

    <DetailSheet v-if="manageable" v-model:open="sheetOpen" :title="title" :description="callSign ? fullName : undefined">
      <FormField v-if="canChangeRole" v-slot="{ field }" :label="t('list.field.role')">
        <Select :model-value="role" @update:model-value="changeRole">
          <SelectTrigger v-bind="field" class="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="value in ['president', 'admin', 'member', 'volunteer']" :key="value" :value="value">
              {{ t(`roles.${value}`) }}
            </SelectItem>
          </SelectContent>
        </Select>
      </FormField>
      <p v-else class="text-sm">{{ t(`roles.${shownRole}`) }}</p>
      <template #footer>
        <Button v-if="canRemove" variant="destructive" @click="remove">
          <Trash2 class="size-4" />
          {{ t('branches.removeMember') }}
        </Button>
        <Button v-if="link" as-child variant="outline">
          <RouterLink :to="link" @click.prevent="openProfile">{{ t('common.detail') }}</RouterLink>
        </Button>
      </template>
    </DetailSheet>
  </div>
</template>
