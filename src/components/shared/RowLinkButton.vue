<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { ChevronRight } from 'lucide-vue-next'
import IconButton from './IconButton.vue'

/** The right-side "go to page" button of a list row: the only way a row leads to another page. */
defineProps<{ to: RouteLocationRaw; label: string }>()
</script>

<template>
  <IconButton :as="RouterLink" :to="to" :label="label" class="relative z-10">
    <ChevronRight class="size-4" />
  </IconButton>
</template>
