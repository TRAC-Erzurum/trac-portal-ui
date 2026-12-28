<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import AppLayout from '@/components/layout/AppLayout.vue'
import { EmptyState, FormField, StatusDot } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useAprsSettings, useFormValidation } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import type { AprsSettings } from '@/types/aprs'

const { t } = useI18n()
const { settings, refresh } = useAprsSettings()

const isLoading = ref(true)
const isSaving = ref(false)
const callSign = ref('')
const ssid = ref('')

const { errorOf, touchField, submitForm } = useFormValidation(
  {
    callSign: [
      (value) => (value && !/^[0-9A-Za-z]{3,6}$/.test(String(value).trim()) ? t('form.validation.invalid') : true),
    ],
    ssid: [
      (value) => (value && !/^[0-9A-Za-z]{1,2}$/.test(String(value).trim()) ? t('form.validation.invalid') : true),
    ],
  },
  { callSign, ssid },
)

function fill() {
  callSign.value = settings.value?.loginCallSign ?? ''
  ssid.value = settings.value?.loginSsid ?? ''
}

async function load() {
  isLoading.value = true
  await refresh()
  fill()
  isLoading.value = false
}

async function save() {
  if (isSaving.value || !submitForm()) return
  isSaving.value = true
  try {
    const login = callSign.value.trim().toUpperCase()
    settings.value = await api.put<AprsSettings>('/aprs/settings', {
      loginCallSign: login || null,
      loginSsid: login ? ssid.value.trim().toUpperCase() || null : null,
    })
    fill()
    toast.success(t('common.success'))
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isSaving.value = false
  }
}

onMounted(load)
</script>

<template>
  <AppLayout>
    <Skeleton v-if="isLoading" class="h-48 max-w-md rounded-lg" />
    <EmptyState v-else-if="!settings" variant="error" @retry="load" />
    <div v-else class="max-w-md space-y-6">
      <form class="space-y-4" novalidate @submit.prevent="save">
        <FormField
          v-slot="{ field }"
          :label="t('aprs.loginCallSign')"
          :error="errorOf('callSign')"
          @blur="touchField('callSign')"
        >
          <Input v-bind="field" v-model="callSign" :maxlength="6" autocapitalize="characters" autocomplete="off" />
        </FormField>
        <FormField
          v-slot="{ field }"
          :label="t('aprs.ssid')"
          :hint="t('aprs.loginSsidHint')"
          :error="errorOf('ssid')"
          @blur="touchField('ssid')"
        >
          <Input v-bind="field" v-model="ssid" :maxlength="2" autocapitalize="characters" autocomplete="off" />
        </FormField>
        <Button type="submit" :loading="isSaving">{{ t('common.save') }}</Button>
      </form>

      <div v-if="settings.configured" class="space-y-2">
        <StatusDot v-if="!settings.connections.length" tone="neutral">
          {{ t('aprs.connection.disconnected') }}
        </StatusDot>
        <div v-for="connection in settings.connections" :key="connection.loginId" class="flex flex-wrap items-center gap-x-3 text-sm">
          <span class="font-medium">{{ connection.loginId }}</span>
          <StatusDot :tone="connection.connected ? 'success' : 'neutral'">
            {{ t(`aprs.connection.${connection.connected ? 'connected' : 'disconnected'}`) }}
          </StatusDot>
          <span class="text-muted-foreground">{{ t('aprs.userCount', { count: connection.userCount }) }}</span>
        </div>
      </div>
    </div>
  </AppLayout>
</template>
