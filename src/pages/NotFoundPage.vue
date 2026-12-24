<script setup lang="ts">
import { Home } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import { SectionHeader } from '@/components/shared'
import { Button } from '@/components/ui/button'

const { t } = useI18n()
</script>

<template>
  <div class="min-h-screen flex items-center justify-center p-8">
    <div class="text-center">
      <h1 class="text-8xl font-bold text-primary/20">404</h1>
      <SectionHeader as="h2" :title="t('notFound.title')" class="mt-4 mb-0 justify-center" />
      <p class="text-muted-foreground mt-2">{{ t('notFound.description') }}</p>
      <Button variant="outline" class="mt-6" @click="$router.push('/')">
        <Home class="size-4" />
        {{ t('common.goHome') }}
      </Button>
    </div>
  </div>
</template>
