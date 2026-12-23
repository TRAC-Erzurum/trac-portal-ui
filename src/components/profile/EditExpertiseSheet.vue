<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Plus, Trash2, X } from 'lucide-vue-next'
import { FormField, FormSheet } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'

interface Training {
  title: string
  institution?: string
  year?: number
}

interface UserProfile {
  expertiseAreas?: string[] | null
  trainings?: Training[] | null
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
const expertiseAreas = ref<string[]>([])
const newExpertiseInput = ref('')
const trainings = ref<Training[]>([])
const isLoading = ref(false)

watch(() => props.open, (isOpen) => {
  if (isOpen && props.initialProfile) {
    expertiseAreas.value = props.initialProfile.expertiseAreas ? [...props.initialProfile.expertiseAreas] : []
    trainings.value = props.initialProfile.trainings ? JSON.parse(JSON.stringify(props.initialProfile.trainings)) : []
  }
})

function addExpertise() {
  const val = newExpertiseInput.value.trim()
  if (val && !expertiseAreas.value.includes(val)) {
    expertiseAreas.value.push(val)
    newExpertiseInput.value = ''
  }
}

function removeExpertise(index: number) {
  expertiseAreas.value.splice(index, 1)
}

function addTraining() {
  trainings.value.push({ title: '', institution: '', year: undefined })
}

function removeTraining(index: number) {
  trainings.value.splice(index, 1)
}

async function handleSubmit() {
  isLoading.value = true
  try {
    const payload = {
      expertiseAreas: expertiseAreas.value,
      trainings: trainings.value.filter(t => !!t.title),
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
    :title="t('account.editExpertise')"
    :description="t('account.editExpertiseDesc')"
    size="xl"
    body-class="space-y-10"
    :submitting="isLoading"
    @update:open="emit('update:open', $event)"
    @submit="handleSubmit"
  >
    <!-- Expertise Areas -->
    <FormField v-slot="{ field }" :label="t('account.expertiseAreas')" label-class="text-base font-semibold" class="space-y-4">
      <div class="flex flex-wrap gap-2 min-h-[40px] p-2 border rounded-md bg-muted/30">
        <div
          v-for="(area, idx) in expertiseAreas"
          :key="idx"
          class="inline-flex items-center rounded-full border text-xs font-semibold bg-secondary text-secondary-foreground gap-1 px-3 py-1"
        >
          {{ area }}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            class="trac-chip-remove-btn"
            :aria-label="t('common.delete')"
            @click="removeExpertise(idx)"
          >
            <X class="h-3 w-3" />
          </Button>
        </div>
        <p v-if="!expertiseAreas.length" class="text-sm text-muted-foreground italic px-1">
          {{ t('account.expertiseEmpty') }}
        </p>
      </div>

      <div class="flex gap-2">
        <Input
          v-bind="field"
          v-model="newExpertiseInput"
          :placeholder="t('account.expertiseAreaPlaceholder')"
          @keyup.enter.prevent="addExpertise"
        />
        <Button type="button" variant="outline" size="sm" @click="addExpertise">
          <Plus class="h-4 w-4 mr-2" />
          {{ t('account.addExpertiseArea') }}
        </Button>
      </div>
    </FormField>

    <!-- Trainings & Certificates -->
    <FormField :label="t('account.trainings')" group label-class="text-base font-semibold" class="space-y-4">
      <div class="space-y-4">
        <div v-for="(training, index) in trainings" :key="index" class="space-y-3 p-4 border rounded-lg relative bg-muted/20">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            class="absolute top-2 right-2 trac-btn-icon-destructive"
            :aria-label="t('common.delete')"
            @click="removeTraining(index)"
          >
            <Trash2 class="w-4 h-4" />
          </Button>

          <div class="space-y-4 pr-8">
            <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <FormField v-slot="{ field }" :label="t('account.trainingTitle')" class="sm:col-span-3">
                <Input v-bind="field" v-model="training.title" />
              </FormField>
              <FormField v-slot="{ field }" :label="t('account.trainingYear')">
                <Input v-bind="field" v-model.number="training.year" type="number" />
              </FormField>
            </div>

            <FormField v-slot="{ field }" :label="t('account.trainingInstitution')">
              <Input v-bind="field" v-model="training.institution" />
            </FormField>
          </div>
        </div>

        <Button type="button" variant="outline" class="w-full border-dashed" @click="addTraining">
          <Plus class="w-4 h-4 mr-2" />
          {{ t('account.addTraining') }}
        </Button>
      </div>
    </FormField>
  </FormSheet>
</template>
