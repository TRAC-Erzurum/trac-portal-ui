<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { ChevronDown } from 'lucide-vue-next'
import { cn } from '@/lib/utils'
import { matchesTurkishSearch } from '@/lib/turkish-search'

const props = withDefaults(
  defineProps<{
    modelValue: string
    options: string[]
    placeholder?: string
    disabled?: boolean
    id?: string
    class?: string
    /** Only option values are emitted; other typed text reverts to the current value. */
    strict?: boolean
    /** ARIA state from `FormField`; set on the inner input instead of the wrapper. */
    ariaDescribedby?: string
    ariaInvalid?: boolean
    ariaRequired?: boolean
  }>(),
  { placeholder: '', disabled: false, class: '', strict: false, ariaInvalid: undefined, ariaRequired: undefined }
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const inputRef = ref<HTMLInputElement | null>(null)
const isOpen = ref(false)
const query = ref(props.modelValue)
const highlightedIndex = ref(-1)
const hasTyped = ref(false)

const filteredOptions = computed(() => {
  // In strict mode the input holds the current value until the user types: show every option.
  if (props.strict && !hasTyped.value) return props.options
  if (!query.value.trim()) return props.options
  return props.options.filter((opt) => matchesTurkishSearch(opt, query.value))
})

const showDropdown = computed(() => isOpen.value && filteredOptions.value.length > 0)

function open() {
  if (props.disabled) return
  isOpen.value = true
  query.value = props.modelValue
  highlightedIndex.value = -1
  hasTyped.value = false
}

function close() {
  isOpen.value = false
  query.value = props.modelValue
  highlightedIndex.value = -1
}

function findTypedOption(): string | undefined {
  const typed = query.value.trim().toLocaleLowerCase('tr')
  if (!typed) return undefined
  return props.options.find((opt) => opt.toLocaleLowerCase('tr') === typed)
}

// Leaving the field: in strict mode, text that spells out an option counts as picking it.
function commitAndClose() {
  if (props.strict && isOpen.value && hasTyped.value) {
    const match = findTypedOption()
    if (match !== undefined && match !== props.modelValue) emit('update:modelValue', match)
  }
  close()
}

function select(value: string) {
  emit('update:modelValue', value)
  query.value = value
  close()
}

function onInput(e: Event) {
  const target = e.target as HTMLInputElement
  query.value = target.value
  isOpen.value = true
  highlightedIndex.value = -1
  hasTyped.value = true
  if (!props.strict) emit('update:modelValue', target.value)
}

function onFocus() {
  open()
  if (props.strict) inputRef.value?.select()
}

function onBlur() {
  setTimeout(commitAndClose, 150)
}

function onKeydown(e: KeyboardEvent) {
  // Without this, Enter would submit the surrounding form before the typed option is picked.
  if (props.strict && e.key === 'Enter' && highlightedIndex.value < 0 && isOpen.value && hasTyped.value) {
    e.preventDefault()
    const only = filteredOptions.value.length === 1 ? filteredOptions.value[0] : undefined
    const match = findTypedOption() ?? (query.value.trim() ? only : undefined)
    if (match !== undefined) select(match)
    else close()
    return
  }
  if (!showDropdown.value) return
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    highlightedIndex.value = Math.min(highlightedIndex.value + 1, filteredOptions.value.length - 1)
    return
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault()
    highlightedIndex.value = Math.max(highlightedIndex.value - 1, -1)
    return
  }
  if (e.key === 'Enter' && highlightedIndex.value >= 0) {
    const selected = filteredOptions.value[highlightedIndex.value]
    if (selected !== undefined) {
      e.preventDefault()
      select(selected)
    }
    return
  }
  if (e.key === 'Escape') {
    close()
    inputRef.value?.blur()
  }
}

function handleOptionClick(value: string) {
  select(value)
}

watch(
  () => props.modelValue,
  (v) => {
    query.value = v
  }
)

watch(
  () => props.options,
  () => {
    highlightedIndex.value = -1
  }
)

const rootRef = ref<HTMLElement | null>(null)

function handleClickOutside(e: MouseEvent) {
  if (rootRef.value && !rootRef.value.contains(e.target as Node)) {
    commitAndClose()
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', handleClickOutside)
})
</script>

<template>
  <div ref="rootRef" class="relative w-full">
    <div class="relative">
      <input
        :id="id"
        ref="inputRef"
        type="text"
        :value="query"
        :placeholder="placeholder"
        :disabled="disabled"
        autocomplete="off"
        role="combobox"
        :aria-expanded="showDropdown"
        aria-autocomplete="list"
        :aria-describedby="ariaDescribedby"
        :aria-invalid="ariaInvalid"
        :aria-required="ariaRequired"
        :aria-controls="id ? `${id}-listbox` : undefined"
        :class="cn('border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 h-9 w-full min-w-0 rounded-md border bg-transparent pl-3 pr-9 py-1 text-base transition-[color,box-shadow] outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm', props.class)"
        @input="onInput"
        @focus="onFocus"
        @blur="onBlur"
        @keydown="onKeydown"
      />
      <ChevronDown
        class="pointer-events-none absolute right-2 top-1/2 size-4 -translate-y-1/2 shrink-0 opacity-50"
        aria-hidden
      />
    </div>
    <ul
      v-if="showDropdown"
      :id="id ? `${id}-listbox` : undefined"
      role="listbox"
      class="border-input bg-popover text-popover-foreground absolute z-50 mt-1 max-h-60 w-full overflow-y-auto overflow-x-hidden rounded-md border py-1 shadow-md"
    >
      <li
        v-for="(opt, idx) in filteredOptions"
        :key="opt"
        role="option"
        :aria-selected="idx === highlightedIndex"
        class="relative flex cursor-pointer select-none items-center rounded-md px-3 py-2 text-sm wrap-anywhere outline-none hover:bg-accent hover:text-accent-foreground"
        :class="{ 'bg-accent text-accent-foreground': idx === highlightedIndex }"
        @mousedown.prevent="handleOptionClick(opt)"
      >
        {{ opt }}
      </li>
    </ul>
  </div>
</template>
