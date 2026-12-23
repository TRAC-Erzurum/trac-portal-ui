<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { Upload } from 'lucide-vue-next'
import { FormField } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import CertificateTemplateCanvasEditor from '@/components/certificates/CertificateTemplateCanvasEditor.vue'
import type { CertificateTemplateForm } from '@/components/certificates/useCertificateTemplateForm'

/** Form body of the create and edit certificate template sheets. */
const props = defineProps<{
  /** Return value of `useCertificateTemplateForm()`. It must stay the same object. */
  form: CertificateTemplateForm
  disabled?: boolean
}>()

const { t } = useI18n()

const { name, imagePath, elements, isUploading, uploadImage, errorOf, touchField } = props.form
const fileInputRef = ref<HTMLInputElement>()
</script>

<template>
  <div class="space-y-6">
  <div class="space-y-4">
  <FormField
    id="cert-name"
    v-slot="{ field }"
    :label="t('certificates.name')"
    required
    :error="errorOf('name')"
    @blur="touchField('name')"
  >
    <Input v-bind="field" v-model="name" type="text" :placeholder="t('certificates.name')" />
  </FormField>

  <FormField
    group
    :label="`${t('certificates.image')} (${t('common.maxUploadSize')})`"
    required
    :error="errorOf('imagePath')"
  >
    <input
      ref="fileInputRef"
      type="file"
      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
      class="hidden"
      @change="uploadImage"
    />
    <Button
      type="button"
      variant="outline"
      class="w-full"
      :loading="isUploading"
      @click="fileInputRef?.click()"
    >
      <Upload class="size-4" aria-hidden="true" />
      {{ t('certificates.uploadImage') }}
    </Button>
    <p v-if="imagePath" class="truncate text-xs text-muted-foreground">
      {{ imagePath }}
    </p>
  </FormField>
  </div>

  <CertificateTemplateCanvasEditor v-model="elements" :image-path="imagePath" :disabled="disabled" />
  </div>
</template>
