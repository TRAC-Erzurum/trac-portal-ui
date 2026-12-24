<script setup lang="ts">
import type { TabsListProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { TabsList } from "reka-ui"
import { cn } from "@/lib/utils"

// Non-class attributes (aria-label, aria-labelledby, ...) go to the role="tablist" element, not the wrapper.
defineOptions({ inheritAttrs: false })

const props = defineProps<TabsListProps & { class?: HTMLAttributes["class"] }>()

const delegatedProps = reactiveOmit(props, "class")
</script>

<template>
  <div
    data-slot="tabs-bar"
    :class="cn('flex gap-1 border-b bg-background', props.class)"
  >
    <TabsList
      data-slot="tabs-list"
      v-bind="{ ...delegatedProps, ...$attrs }"
      class="flex min-w-0 gap-1"
    >
      <slot />
    </TabsList>
    <!-- Sits in the bar but outside the tablist, e.g. an overflow menu trigger -->
    <slot name="trailing" />
  </div>
</template>
