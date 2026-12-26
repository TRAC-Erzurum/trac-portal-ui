<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronDown, Type } from 'lucide-vue-next'
import {
  CONTEST_FIELD_KEYS,
  NET_FIELD_KEYS,
  SHARED_FIELD_KEYS,
  type CertificateFieldKey,
} from '@/components/certificates/certificate-fields'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

const props = defineProps<{
  /** Fields already on the template; each can be placed once. */
  used: ReadonlySet<string>
  /** `menu`: a field dropdown (desktop panel). `list`: all fields as buttons (phone sheet). */
  layout: 'menu' | 'list'
  disabled?: boolean
}>()

const emit = defineEmits<{
  'add-text': []
  'add-field': [key: CertificateFieldKey]
}>()

const { t } = useI18n()

const groups = computed(() =>
  [
    { label: null, keys: SHARED_FIELD_KEYS },
    { label: t('certificates.editor.netOnly'), keys: NET_FIELD_KEYS },
    { label: t('certificates.editor.contestOnly'), keys: CONTEST_FIELD_KEYS },
  ]
    .map((group) => ({ ...group, keys: group.keys.filter((key) => !props.used.has(key)) }))
    .filter((group) => group.keys.length > 0),
)
</script>

<template>
  <div class="flex flex-col gap-2">
    <Button variant="outline" :disabled="disabled" @click="emit('add-text')">
      <Type />
      {{ t('certificates.editor.text') }}
    </Button>

    <p v-if="groups.length === 0" class="text-sm text-muted-foreground">
      {{ t('certificates.allPlaceholdersAdded') }}
    </p>

    <DropdownMenu v-else-if="layout === 'menu'">
      <DropdownMenuTrigger as-child>
        <Button variant="outline" :disabled="disabled">
          {{ t('certificates.addPlaceholder') }}
          <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class="max-h-80 w-64 overflow-y-auto">
        <template v-for="(group, index) in groups" :key="group.label ?? 'shared'">
          <DropdownMenuSeparator v-if="index > 0" />
          <DropdownMenuLabel v-if="group.label">{{ group.label }}</DropdownMenuLabel>
          <DropdownMenuItem v-for="key in group.keys" :key="key" @select="emit('add-field', key)">
            {{ t(`certificates.placeholders.${key}`) }}
          </DropdownMenuItem>
        </template>
      </DropdownMenuContent>
    </DropdownMenu>

    <template v-else>
      <div v-for="group in groups" :key="group.label ?? 'shared'" class="space-y-2">
        <p v-if="group.label" class="pt-2 text-xs font-semibold text-muted-foreground">{{ group.label }}</p>
        <div class="grid grid-cols-2 gap-2">
          <Button v-for="key in group.keys" :key="key" variant="outline" :disabled="disabled" @click="emit('add-field', key)">
            <span class="truncate">{{ t(`certificates.placeholders.${key}`) }}</span>
          </Button>
        </div>
      </div>
    </template>
  </div>
</template>
