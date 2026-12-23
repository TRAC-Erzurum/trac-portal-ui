<script setup lang="ts">
import { ref, type HTMLAttributes } from 'vue'
import { useI18n } from 'vue-i18n'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Eye, EyeOff } from 'lucide-vue-next'
import { cn } from '@/lib/utils'

// Attributes, listeners and `class` belong to the input, not to the positioning wrapper.
defineOptions({ inheritAttrs: false })

const model = defineModel<string>()

const props = defineProps<{
  id?: string
  placeholder?: string
  required?: boolean
  class?: HTMLAttributes['class']
}>()

const { t } = useI18n()
const showPassword = ref(false)

function togglePassword() {
  showPassword.value = !showPassword.value
}
</script>

<template>
  <div class="relative">
    <Input
      v-bind="$attrs"
      :id="id"
      v-model="model"
      :type="showPassword ? 'text' : 'password'"
      :placeholder="placeholder"
      :required="required"
      :class="cn('pr-10', props.class)"
    />
    <Button
      type="button"
      variant="ghost"
      size="icon"
      class="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
      :aria-label="showPassword ? t('common.hidePassword') : t('common.showPassword')"
      :aria-pressed="showPassword"
      @click="togglePassword"
    >
      <Eye v-if="!showPassword" class="size-4 text-muted-foreground" />
      <EyeOff v-else class="size-4 text-muted-foreground" />
    </Button>
  </div>
</template>
