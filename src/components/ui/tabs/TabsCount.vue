<script setup lang="ts">
import { cn } from "@/lib/utils"

// Must sit inside an element with `tabsTriggerClass`: the active tone follows that trigger's state.
const props = withDefaults(defineProps<{
  count: number | string
  tone?: "default" | "warning"
}>(), {
  tone: "default",
})
</script>

<template>
  <span
    data-slot="tabs-count"
    :class="cn(
      'rounded-full px-1.5 font-mono text-xs font-semibold tabular-nums',
      props.tone === 'warning'
        ? 'bg-warning/15 text-warning-strong'
        : 'bg-muted text-muted-foreground group-data-[state=active]:bg-primary/16 group-data-[state=active]:text-primary',
    )"
  >{{ props.count }}</span>
</template>
