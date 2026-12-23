<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Plus, X } from 'lucide-vue-next'
import { FormField } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

type PropertyType = 'enum' | 'multi_select' | 'number' | 'number_array' | 'string' | 'boolean' | 'date'

interface PropertyDefinition {
  id: string
  categoryId: string
  name: string
  type: PropertyType
  isRequired: boolean
  sortOrder: number
  enumValues?: string[] | null
  numberArrayMaxLength?: number | null
  minValue?: number | null
  maxValue?: number | null
}

interface PropertyValue {
  propertyDefinitionId: string
  value: any
}

interface Props {
  properties: PropertyDefinition[]
  modelValue: PropertyValue[]
  errors?: Record<string, string>
}

const props = withDefaults(defineProps<Props>(), {
  errors: () => ({}),
})

const emit = defineEmits<{
  'update:modelValue': [values: PropertyValue[]]
}>()

const { t } = useI18n()

const sortedProperties = computed(() =>
  [...props.properties].sort((a, b) => a.sortOrder - b.sortOrder),
)

function getValue(defId: string): any {
  return props.modelValue.find((v) => v.propertyDefinitionId === defId)?.value ?? null
}

function updateValue(defId: string, value: any) {
  const existing = props.modelValue.filter((v) => v.propertyDefinitionId !== defId)
  emit('update:modelValue', [...existing, { propertyDefinitionId: defId, value }])
}

function toggleOption(defId: string, option: string, checked: boolean) {
  const current = getValue(defId)
  const selected: string[] = Array.isArray(current) ? current : []
  updateValue(defId, checked ? [...selected, option] : selected.filter((x) => x !== option))
}

function getNumberArrayValue(defId: string): number[] {
  const val = getValue(defId)
  if (Array.isArray(val)) return val
  return []
}

function updateNumberArrayElement(defId: string, index: number, numVal: string) {
  const arr = [...getNumberArrayValue(defId)]
  arr[index] = numVal === '' ? 0 : Number(numVal)
  updateValue(defId, arr)
}

function addNumberArrayElement(defId: string, maxLen?: number | null) {
  const arr = [...getNumberArrayValue(defId)]
  if (maxLen && arr.length >= maxLen) return
  arr.push(0)
  updateValue(defId, arr)
}

function removeNumberArrayElement(defId: string, index: number) {
  const arr = [...getNumberArrayValue(defId)]
  arr.splice(index, 1)
  updateValue(defId, arr)
}

function hint(prop: PropertyDefinition): string {
  if (prop.type === 'number') return rangeHint(prop)
  if (prop.type === 'number_array' && prop.numberArrayMaxLength) {
    return `${t('inventory.numberArrayMaxLength')}: ${prop.numberArrayMaxLength}`
  }
  return ''
}

function rangeHint(prop: PropertyDefinition): string {
  if (prop.minValue != null && prop.maxValue != null)
    return `${prop.minValue} – ${prop.maxValue}`
  if (prop.minValue != null) return `≥ ${prop.minValue}`
  if (prop.maxValue != null) return `≤ ${prop.maxValue}`
  return ''
}
</script>

<template>
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <FormField
      v-for="(prop, index) in sortedProperties"
      :id="`prop-${prop.id}`"
      :key="prop.id"
      v-slot="{ field }"
      :label="prop.type === 'boolean' ? undefined : prop.name"
      :required="prop.isRequired"
      :hint="hint(prop)"
      :error="errors?.[prop.id]"
      :group="prop.type === 'multi_select' || prop.type === 'number_array'"
      :class="[
        'space-y-1.5',
        sortedProperties.length % 2 === 1 && index === sortedProperties.length - 1 && 'sm:col-span-2',
      ]"
    >
      <!-- Boolean: the label sits next to the checkbox -->
      <div v-if="prop.type === 'boolean'" class="flex items-center gap-2">
        <Checkbox
          v-bind="field"
          :model-value="!!getValue(prop.id)"
          @update:model-value="(v) => updateValue(prop.id, v === true)"
        />
        <Label :for="field.id" class="cursor-pointer gap-1">
          {{ prop.name }}
          <span v-if="prop.isRequired" class="text-destructive" aria-hidden="true">*</span>
        </Label>
      </div>

      <Select
        v-else-if="prop.type === 'enum'"
        :model-value="getValue(prop.id) ?? undefined"
        @update:model-value="(v) => updateValue(prop.id, v === null ? undefined : String(v))"
      >
        <SelectTrigger v-bind="field" class="w-full">
          <SelectValue placeholder="" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem v-for="option in (prop.enumValues || [])" :key="option" :value="option">
            {{ option }}
          </SelectItem>
        </SelectContent>
      </Select>

      <div v-else-if="prop.type === 'multi_select'" class="flex flex-wrap gap-3 py-1">
        <div
          v-for="(option, optionIndex) in (prop.enumValues || [])"
          :key="option"
          class="flex items-center gap-2"
        >
          <Checkbox
            :id="`${field.id}-${optionIndex}`"
            :model-value="(getValue(prop.id) ?? []).includes(option)"
            @update:model-value="(v) => toggleOption(prop.id, option, v === true)"
          />
          <Label :for="`${field.id}-${optionIndex}`" class="font-normal cursor-pointer">{{ option }}</Label>
        </div>
      </div>

      <Input
        v-else-if="prop.type === 'number'"
        v-bind="field"
        type="number"
        :model-value="getValue(prop.id) ?? ''"
        :min="prop.minValue ?? undefined"
        :max="prop.maxValue ?? undefined"
        @update:model-value="(v: string | number) => updateValue(prop.id, v === '' ? null : Number(v))"
      />

      <div v-else-if="prop.type === 'number_array'" class="flex flex-wrap items-center gap-1.5">
        <template v-for="(num, idx) in getNumberArrayValue(prop.id)" :key="idx">
          <span v-if="idx > 0" class="text-sm text-muted-foreground">×</span>
          <div class="relative">
            <Input
              type="number"
              class="w-20 pr-6"
              :model-value="num"
              :aria-label="`${prop.name} ${idx + 1}`"
              @update:model-value="(v: string | number) => updateNumberArrayElement(prop.id, idx, String(v))"
            />
            <button
              type="button"
              class="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              :aria-label="t('common.delete')"
              @click="removeNumberArrayElement(prop.id, idx)"
            >
              <X class="h-3.5 w-3.5" />
            </button>
          </div>
        </template>
        <Button
          v-if="!prop.numberArrayMaxLength || getNumberArrayValue(prop.id).length < prop.numberArrayMaxLength"
          type="button"
          variant="outline"
          size="sm"
          class="h-9 w-9 p-0"
          :aria-label="t('common.add')"
          @click="addNumberArrayElement(prop.id, prop.numberArrayMaxLength)"
        >
          <Plus class="h-4 w-4" />
        </Button>
      </div>

      <Input
        v-else-if="prop.type === 'string' || prop.type === 'date'"
        v-bind="field"
        :type="prop.type === 'date' ? 'date' : 'text'"
        :model-value="getValue(prop.id) ?? ''"
        @update:model-value="(v: string | number) => updateValue(prop.id, v === '' ? null : v)"
      />
    </FormField>
  </div>
</template>
