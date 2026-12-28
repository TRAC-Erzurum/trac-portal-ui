import { Edit, Power, PowerOff } from 'lucide-vue-next'
import type { Router } from 'vue-router'
import type { ActionMenuItem } from '@/components/shared'
import type { CommunicationChannel } from '@/types/communication-channel'

/** `IGate`, `Digipeater` or `IGate + Digipeater`. */
export function stationRoles(isIgate?: boolean, isDigipeater?: boolean): string {
  return [isIgate ? 'IGate' : null, isDigipeater ? 'Digipeater' : null].filter(Boolean).join(' + ')
}

/** Menu of a personal station; the API's flags decide what is offered. Stations are never edited or deleted here. */
export function stationActions(
  channel: CommunicationChannel,
  t: (key: string) => string,
  router: Router,
  toggleStatus: () => void,
): ActionMenuItem[] {
  const items: ActionMenuItem[] = []
  const { equipmentId, ownerOperatorId } = channel
  if (equipmentId && ownerOperatorId) {
    items.push({
      key: 'editInEquipment',
      label: t('station.editInEquipment'),
      icon: Edit,
      onSelect: () => {
        void router.push({ path: `/operators/${ownerOperatorId}/inventory`, query: { equipment: equipmentId } })
      },
    })
  }
  if (channel.isActive && channel.canDeactivate) {
    items.push({
      key: 'deactivate',
      label: t('communicationChannels.deactivate'),
      icon: PowerOff,
      destructive: true,
      onSelect: toggleStatus,
    })
  } else if (!channel.isActive && channel.canActivate) {
    items.push({ key: 'activate', label: t('communicationChannels.activate'), icon: Power, onSelect: toggleStatus })
  }
  return items
}
