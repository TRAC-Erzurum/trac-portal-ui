<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Share2 } from 'lucide-vue-next'
import { DetailSheet } from '@/components/shared'
import { Separator } from '@/components/ui/separator'
import { Button } from '@/components/ui/button'
import { toast } from 'vue-sonner'

const props = defineProps<{
  open: boolean
  shareUrl: string
  shareQrDataUrl: string
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const { t } = useI18n()

const copyLink = async () => {
  const url = props.shareUrl
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
      toast.success(t('netDetail.linkCopied'))
      return
    }
  } catch {
    // fallback below
  }
  const textarea = document.createElement('textarea')
  textarea.value = url
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  try {
    const ok = document.execCommand('copy')
    if (ok) toast.success(t('netDetail.linkCopied'))
    else toast.error(t('error.serverError'))
  } catch {
    toast.error(t('error.serverError'))
  } finally {
    document.body.removeChild(textarea)
  }
}
</script>

<template>
  <DetailSheet
    :open="open"
    :title="t('netDetail.shareQRTitle')"
    :description="t('netDetail.shareQRDescription')"
    size="sm"
    body-class="space-y-4"
    @update:open="emit('update:open', $event)"
  >
    <div class="flex justify-center bg-muted/30 rounded-lg p-4">
      <img
        v-if="shareQrDataUrl"
        :src="shareQrDataUrl"
          :alt="t('netDetail.shareQrAlt')"
        class="size-64 object-contain"
      />
    </div>
    <Separator />
    <p class="text-xs text-muted-foreground text-center">
      {{ t('common.or') }}
    </p>
    <Button
      variant="outline"
      size="sm"
      class="w-full gap-2"
      @click="copyLink"
    >
      <Share2 class="size-4" />
      {{ t('netDetail.copyLink') }}
    </Button>
    <p class="text-xs text-muted-foreground text-right pt-2">
      {{ t('netDetail.shareQRExpiry') }}
    </p>
  </DetailSheet>
</template>
