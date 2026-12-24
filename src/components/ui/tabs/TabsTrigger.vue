<script setup lang="ts">
import type { TabsTriggerProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { TabsTrigger, useForwardProps } from "reka-ui"
import { cn } from "@/lib/utils"
import TabsCount from "./TabsCount.vue"
import { tabsTriggerClass } from "./classes"

const props = defineProps<TabsTriggerProps & {
  class?: HTMLAttributes["class"]
  count?: number | string
  countTone?: "default" | "warning"
}>()

const delegatedProps = reactiveOmit(props, "class", "count", "countTone")
const forwardedProps = useForwardProps(delegatedProps)
</script>

<template>
  <TabsTrigger
    data-slot="tabs-trigger"
    v-bind="forwardedProps"
    :class="cn(tabsTriggerClass, props.class)"
  >
    <span>
      <slot />
      <!-- Accessible name reads "Label, 24" -->
      <span
        v-if="props.count !== undefined"
        class="sr-only"
      >, {{ props.count }}</span>
    </span>
    <TabsCount
      v-if="props.count !== undefined"
      aria-hidden="true"
      :count="props.count"
      :tone="props.countTone"
    />
  </TabsTrigger>
</template>
