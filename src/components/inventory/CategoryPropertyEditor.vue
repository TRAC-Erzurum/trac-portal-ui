<script setup lang="ts">
import { ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { Plus, Save, X } from 'lucide-vue-next'
import { FormField } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface PropertyData {
  id?: string
  name: string
  type: string
  isRequired: boolean
  sortOrder: number
  enumValues: string[] | null
  numberArrayMaxLength: number | null
  minValue: number | null
  maxValue: number | null
}

const PROPERTY_TYPES = ['enum', 'multi_select', 'number', 'number_array', 'string', 'boolean', 'date'] as const

const props = defineProps<{
  property?: PropertyData
}>()

const emit = defineEmits<{
  save: [data: Record<string, unknown>]
  cancel: []
}>()

const { t } = useI18n()
const requiredId = useId()

const name = ref('')
const type = ref<string>('string')
const isRequired = ref(false)
const sortOrder = ref(0)
const enumValues = ref<string[]>([])
const newEnumValue = ref('')
const minValue = ref<number | null>(null)
const maxValue = ref<number | null>(null)
const numberArrayMaxLength = ref<number | null>(null)

function initForm() {
  if (props.property) {
    name.value = props.property.name
    type.value = props.property.type
    isRequired.value = props.property.isRequired
    sortOrder.value = props.property.sortOrder
    enumValues.value = props.property.enumValues ? [...props.property.enumValues] : []
    minValue.value = props.property.minValue
    maxValue.value = props.property.maxValue
    numberArrayMaxLength.value = props.property.numberArrayMaxLength
  } else {
    name.value = ''
    type.value = 'string'
    isRequired.value = false
    sortOrder.value = 0
    enumValues.value = []
    minValue.value = null
    maxValue.value = null
    numberArrayMaxLength.value = null
  }
}

watch(() => props.property, initForm, { immediate: true })

function addEnumValue() {
  const val = newEnumValue.value.trim()
  if (val && !enumValues.value.includes(val)) {
    enumValues.value.push(val)
    newEnumValue.value = ''
  }
}

function removeEnumValue(index: number) {
  enumValues.value.splice(index, 1)
}

/** The editor sits inside the category form: Enter in one of its inputs must not submit that form. */
function preventFormSubmit(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement) event.preventDefault()
}

function handleSave() {
  if (!name.value.trim()) return

  const data: Record<string, unknown> = {
    name: name.value.trim(),
    type: type.value,
    isRequired: isRequired.value,
    sortOrder: sortOrder.value,
  }

  if (type.value === 'enum' || type.value === 'multi_select') {
    data.enumValues = enumValues.value.length > 0 ? enumValues.value : null
  }

  if (type.value === 'number') {
    data.minValue = minValue.value
    data.maxValue = maxValue.value
  }

  if (type.value === 'number_array') {
    data.numberArrayMaxLength = numberArrayMaxLength.value
  }

  emit('save', data)
}
</script>

<template>
  <div class="space-y-3" @keydown.enter="preventFormSubmit">
    <div class="grid grid-cols-2 gap-3">
      <FormField v-slot="{ field }" :label="t('inventory.propertyName')" required label-class="text-xs" class="space-y-1.5">
        <Input v-bind="field" v-model="name" class="h-8 text-sm" />
      </FormField>
      <FormField v-slot="{ field }" :label="t('inventory.propertyType')" label-class="text-xs" class="space-y-1.5">
        <Select v-model="type">
          <SelectTrigger v-bind="field" class="h-8 text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem
              v-for="pt in PROPERTY_TYPES"
              :key="pt"
              :value="pt"
            >
              {{ t(`inventory.propertyTypes.${pt}`) }}
            </SelectItem>
          </SelectContent>
        </Select>
      </FormField>
    </div>

    <div class="flex items-center gap-2">
      <Checkbox
        :id="requiredId"
        :model-value="isRequired"
        @update:model-value="(v) => (isRequired = v === true)"
      />
      <Label :for="requiredId" class="text-xs font-normal cursor-pointer">{{ t('inventory.required') }}</Label>
    </div>

    <template v-if="type === 'enum' || type === 'multi_select'">
      <FormField v-slot="{ field }" :label="t('inventory.enumValues')" label-class="text-xs" class="space-y-1.5">
        <div class="flex flex-wrap gap-1 mb-2">
          <span
            v-for="(val, idx) in enumValues"
            :key="idx"
            class="inline-flex items-center gap-1 text-xs bg-muted px-2 py-0.5 rounded-full"
          >
            {{ val }}
            <button
              type="button"
              class="hover:text-destructive"
              @click="removeEnumValue(idx)"
              :aria-label="t('common.delete')"
            >
              <X class="size-3.5" />
            </button>
          </span>
        </div>
        <div class="flex gap-2">
          <Input
            v-bind="field"
            v-model="newEnumValue"
            class="h-8 text-sm flex-1"
            @keyup.enter="addEnumValue"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            class="h-8"
            :aria-label="t('common.add')"
            @click="addEnumValue"
            :disabled="!newEnumValue.trim()"
          >
            <Plus class="size-3.5" />
          </Button>
        </div>
      </FormField>
    </template>

    <template v-if="type === 'number'">
      <div class="grid grid-cols-2 gap-3">
        <FormField v-slot="{ field }" :label="t('inventory.minValue')" label-class="text-xs" class="space-y-1.5">
          <Input
            v-bind="field"
            :model-value="minValue ?? ''"
            type="number"
            class="h-8 text-sm"
            @update:model-value="(v) => { minValue = (v === '' || v === undefined) ? null : Number(v) }"
          />
        </FormField>
        <FormField v-slot="{ field }" :label="t('inventory.maxValue')" label-class="text-xs" class="space-y-1.5">
          <Input
            v-bind="field"
            :model-value="maxValue ?? ''"
            type="number"
            class="h-8 text-sm"
            @update:model-value="(v) => { maxValue = (v === '' || v === undefined) ? null : Number(v) }"
          />
        </FormField>
      </div>
    </template>

    <template v-if="type === 'number_array'">
      <FormField v-slot="{ field }" :label="t('inventory.numberArrayMaxLength')" label-class="text-xs" class="space-y-1.5">
        <Input
          v-bind="field"
          :model-value="numberArrayMaxLength ?? ''"
          type="number"
          min="1"
          class="h-8 text-sm"
          @update:model-value="(v) => { numberArrayMaxLength = (v === '' || v === undefined) ? null : Number(v) }"
        />
      </FormField>
    </template>

    <div class="flex items-center justify-end gap-2 pt-2">
      <Button type="button" variant="outline" size="sm" class="h-7" @click="emit('cancel')">
        <X class="size-3.5 mr-1" />
        {{ t('common.cancel') }}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        class="h-7"
        @click="handleSave"
        :disabled="!name.trim()"
      >
        <Save class="size-3.5 mr-1" />
        {{ t('common.save') }}
      </Button>
    </div>
  </div>
</template>
