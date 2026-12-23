<script setup lang="ts">
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Radio, UserCog } from 'lucide-vue-next'
import { AlertBanner } from '@/components/shared'
import { Button } from '@/components/ui/button'

const { t } = useI18n()
const router = useRouter()
</script>

<template>
  <AlertBanner
    tone="warning"
    :icon="UserCog"
    :title="t('dashboard.noOperatorBanner.title')"
    :message="t('dashboard.noOperatorBanner.description')"
  >
    <template #action>
      <Button
        variant="outline"
        size="sm"
        :title="t('dashboard.noOperatorBanner.action')"
        :aria-label="t('dashboard.noOperatorBanner.action')"
        @click="router.push('/account?edit=operator')"
      >
        <Radio class="h-4 w-4 mr-2" aria-hidden="true" />
        {{ t('dashboard.noOperatorBanner.action') }}
      </Button>
    </template>
  </AlertBanner>
</template>
