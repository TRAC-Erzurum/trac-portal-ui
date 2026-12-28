<script setup lang="ts">
import { ref } from 'vue'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

defineProps<{ text: string }>()

const open = ref(false)
</script>

<template>
  <!-- Opens on hover, focus and, unlike a plain tooltip, on tap. -->
  <Tooltip v-model:open="open" disable-closing-trigger>
    <TooltipTrigger as-child @click="open = true">
      <slot />
    </TooltipTrigger>
    <TooltipContent class="max-w-64">{{ text }}</TooltipContent>
  </Tooltip>
</template>
