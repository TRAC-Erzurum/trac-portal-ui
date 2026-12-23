<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Plus, Trash2 } from 'lucide-vue-next'
import { FormField, FormSheet } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'

interface EmergencyContact {
  name: string
  callSign?: string
  phone: string
}

interface UserProfile {
  emergencyContacts?: EmergencyContact[] | null
}

const props = defineProps<{
  open: boolean
  initialProfile?: UserProfile | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'updated': []
}>()

const { t } = useI18n()
const emergencyContacts = ref<EmergencyContact[]>([])
const isLoading = ref(false)

watch(() => props.open, (isOpen) => {
  if (isOpen && props.initialProfile) {
    emergencyContacts.value = props.initialProfile.emergencyContacts ? JSON.parse(JSON.stringify(props.initialProfile.emergencyContacts)) : []
  }
})

function addEmergencyContact() {
  emergencyContacts.value.push({ name: '', callSign: '', phone: '' })
}

function removeEmergencyContact(index: number) {
  emergencyContacts.value.splice(index, 1)
}

async function handleSubmit() {
  isLoading.value = true
  try {
    const payload = {
      emergencyContacts: emergencyContacts.value.filter(c => !!c.name && !!c.phone)
    }

    await api.patch('/user', payload)
    toast.success(t('profile.profileUpdated'))
    emit('updated')
    emit('update:open', false)
  } catch (e) {
    const error = e as ApiError
    toast.error(translateError(error.message))
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <FormSheet
    :open="open"
    :title="t('account.emergencyContacts')"
    :description="t('profile.editEmergencyDesc')"
    size="xl"
    :submitting="isLoading"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <FormField :label="t('account.emergencyContacts')" group label-class="text-base font-semibold" class="space-y-4">
      <div class="space-y-4">
        <div v-for="(contact, index) in emergencyContacts" :key="index" class="space-y-3 p-4 border rounded-lg relative bg-muted/20">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            class="absolute top-2 right-2 trac-btn-icon-destructive"
            :aria-label="t('common.delete')"
            @click="removeEmergencyContact(index)"
          >
            <Trash2 class="w-4 h-4" />
          </Button>
          <div class="space-y-4 pr-8">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormField v-slot="{ field }" :label="t('form.fullName')">
                <Input v-bind="field" v-model="contact.name" />
              </FormField>
              <FormField v-slot="{ field }" :label="t('form.callSign')">
                <Input v-bind="field" v-model="contact.callSign" class="uppercase" />
              </FormField>
            </div>
            <FormField v-slot="{ field }" :label="t('account.phone')">
              <Input
                v-bind="field"
                v-model="contact.phone"
                type="tel"
                placeholder="+90 (5xx) xxx xx xx"
                @input="contact.phone = ($event.target as HTMLInputElement).value.replace(/[^\d+()\s-]/g, '')"
              />
            </FormField>
          </div>
        </div>

        <Button type="button" variant="outline" class="w-full border-dashed py-8 hover:text-primary hover:border-primary/50 transition-all" @click="addEmergencyContact">
          <Plus class="w-4 h-4 mr-2" />
          {{ t('account.addEmergencyContact') }}
        </Button>
      </div>
    </FormField>
  </FormSheet>
</template>
