<script setup lang="ts">
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { ArrowRight } from 'lucide-vue-next'
import IconButton from './IconButton.vue'

/** The right-side "go to page" button of a list row: the only way a row leads to another page. */
defineProps<{ to: RouteLocationRaw; label: string }>()
</script>

<template>
  <IconButton :as="RouterLink" :to="to" :label="label" variant="outline" class="relative z-10">
    <ArrowRight class="size-4" />
  </IconButton>
</template>
