<script setup lang="ts">
/** Light group heading of a list (D57): "Telsiz · 4". `count` is the group total, not the loaded rows. */
interface Props {
  label: string
  count?: number
}

const props = defineProps<Props>()
</script>

<template>
  <h3 data-slot="list-group-header" class="border-b border-border px-1.5 pt-4 pb-1.5 text-xs font-semibold">
    {{ props.label }}
    <span v-if="props.count !== undefined" class="font-normal text-muted-foreground">· {{ props.count }}</span>
  </h3>
</template>
