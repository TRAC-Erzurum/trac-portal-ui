<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ChevronRight, MapPin, Radio, Trash2, Users } from 'lucide-vue-next'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { UserAvatar } from '@/components/ui/user-avatar'
import { useI18n } from 'vue-i18n'
import StatusBadge from '@/components/shared/StatusBadge.vue'
import { getMapLocatorUrl } from '@/lib/maidenhead'
import { formatCallSign, type CallSignParts } from '@/lib/formatters'
import { roleTone } from '@/lib/status-tones'

interface Props {
  id: string
  callSign: string
  prefix?: string
  suffix?: string
  fullName?: string
  city?: string
  district?: string
  gridSquare?: string
  attendedCount?: number
  managedCount?: number
  userFullName?: string
  userPicture?: string
  globalRole?: string
  showChevron?: boolean
  showDelete?: boolean
  deleteBlockedReasons?: string[]
  isDeleting?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showChevron: true,
  showDelete: false,
  isDeleting: false
})

const emit = defineEmits<{
  click: [id: string]
  delete: [id: string]
}>()

const { t } = useI18n()
const detailLink = computed(() => `/operators/${props.id}`)

const formattedCallSign = computed(() => {
  return formatCallSign(props as CallSignParts)
})

const displayName = computed(() => {
  return props.userFullName || props.fullName || ''
})

/** Only management roles get a badge on operator cards. */
const badgeRole = computed(() =>
  ['super_admin', 'president', 'admin'].find(role => role === props.globalRole),
)

const qth = computed(() => {
  const parts = [props.district, props.city].filter(Boolean)
  return parts.join(', ')
})

const mapLocatorUrl = computed(() => {
  const gs = props.gridSquare?.trim()
  return gs ? getMapLocatorUrl(gs) : null
})

</script>

<template>
  <Card class="w-full">
    <div class="flex items-center gap-3 min-w-0 flex-1">
      <UserAvatar :picture="userPicture" class="h-10 w-10 flex-shrink-0" />
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2 flex-wrap">
          <RouterLink
            v-if="showChevron"
            :to="detailLink"
            class="rounded-sm font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            @click="emit('click', props.id)"
          >
            {{ formattedCallSign }}
          </RouterLink>
          <span v-else class="font-semibold">{{ formattedCallSign }}</span>
          <StatusBadge v-if="badgeRole" :tone="roleTone(badgeRole)" size="sm">
            {{ t(`roles.${badgeRole}`) }}
          </StatusBadge>
          <span v-if="(attendedCount && attendedCount > 0) || (managedCount && managedCount > 0)" class="flex items-center gap-2 text-xs text-muted-foreground">
            <span v-if="attendedCount && attendedCount > 0" class="flex items-center gap-0.5">
              <Users class="h-3 w-3" />
              {{ attendedCount }}
            </span>
            <span v-if="managedCount && managedCount > 0" class="flex items-center gap-0.5">
              <Radio class="h-3 w-3" />
              {{ managedCount }}
            </span>
          </span>
        </div>
        <p class="text-sm text-muted-foreground truncate">
          <template v-if="displayName">{{ displayName }}</template>
          <template v-if="displayName && qth"> • </template>
          <template v-if="qth">{{ qth }}</template>
          <template v-if="!displayName && !qth">—</template>
        </p>
      </div>
    </div>
    <div v-if="showChevron || $slots.actions || mapLocatorUrl || deleteBlockedReasons?.length" class="mt-auto flex flex-wrap items-center justify-end gap-1.5 pt-2 pb-0 border-t">
      <div v-if="deleteBlockedReasons?.length" class="basis-full text-xs text-muted-foreground">
        <p v-for="reason in deleteBlockedReasons" :key="reason">{{ reason }}</p>
      </div>
      <slot name="actions" />
      <Button
        v-if="mapLocatorUrl"
        as-child
        variant="outline"
        size="sm"
        class="h-7 px-2 text-3xs"
      >
        <a
          :href="mapLocatorUrl"
          target="_blank"
          rel="noopener noreferrer"
        >
          <MapPin class="h-3.5 w-3.5 mr-1.5" />
          {{ t('map.showOnMap') }}
        </a>
      </Button>
      <Button
        v-if="showDelete"
        variant="outline"
        size="sm"
        class="h-7 px-2 text-3xs trac-btn-destructive-outlined"
        :disabled="isDeleting"
        @click.stop="emit('delete', props.id)"
      >
        <Trash2 class="h-3 w-3 mr-1.5" />
        {{ isDeleting ? t('common.loading') : t('common.delete') }}
      </Button>
      <Button v-if="showChevron" as-child variant="outline" size="sm" class="h-7 px-2 text-3xs">
        <RouterLink :to="detailLink" @click="emit('click', props.id)">
          <ChevronRight class="h-3.5 w-3.5 mr-1.5" />
          {{ t('common.detail') }}
        </RouterLink>
      </Button>
    </div>
  </Card>
</template>
