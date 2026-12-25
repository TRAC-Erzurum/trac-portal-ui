<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Copy, KeyRound, Plus, Power } from 'lucide-vue-next'
import AppLayout from '@/components/layout/AppLayout.vue'
import {
  EmptyState,
  FormField,
  FormSheet,
  IconButton,
  ListRow,
  ListRowSkeleton,
  MobileFab,
} from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useConfirm, useFormat, useFormValidation } from '@/composables'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import type { OidcClientItem, OidcClientWithSecret } from '@/types/oidc'

const { t } = useI18n()
const { dateTime } = useFormat()
const confirm = useConfirm()

const clients = ref<OidcClientItem[]>([])
const isLoading = ref(true)
const loadFailed = ref(false)
const busyId = ref<string | null>(null)

const showCreate = ref(false)
const newName = ref('')
const newRedirectUris = ref('')
const isCreating = ref(false)

const { errorOf, touchField, submitForm, resetValidation } = useFormValidation(
  {
    name: [(value: string) => !!value.trim() || t('form.validation.required')],
    redirectUris: [(value: string) => !!value.trim() || t('form.validation.required')],
  },
  { name: newName, redirectUris: newRedirectUris },
)

/** Shown once after create or rotate, then discarded. */
const revealed = ref<OidcClientWithSecret | null>(null)

// Not inline in the template: vue-tsc loses the FormField slot scope when an attribute contains `//`.
const REDIRECT_URI_EXAMPLE = 'https://example.org/auth/callback'

const discoveryUrl = `${window.location.origin}/api/oidc/.well-known/openid-configuration`

function showError(e: unknown) {
  toast.error(translateError((e as ApiError).message))
}

async function fetchClients() {
  isLoading.value = true
  loadFailed.value = false
  try {
    clients.value = await api.get<OidcClientItem[]>('/oidc/admin/clients')
  } catch {
    loadFailed.value = true
  } finally {
    isLoading.value = false
  }
}

function openCreate() {
  newName.value = ''
  newRedirectUris.value = ''
  resetValidation()
  showCreate.value = true
}

async function createClient() {
  if (!submitForm()) return
  isCreating.value = true
  try {
    const redirectUris = newRedirectUris.value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
    const result = await api.post<OidcClientWithSecret>('/oidc/admin/clients', {
      name: newName.value.trim(),
      redirectUris,
    })
    showCreate.value = false
    revealed.value = result
    toast.success(t('oidc.clients.created'))
    await fetchClients()
  } catch (e) {
    showError(e)
  } finally {
    isCreating.value = false
  }
}

async function rotateSecret(client: OidcClientItem) {
  const confirmed = await confirm({
    title: t('oidc.clients.rotateSecret'),
    description: t('oidc.clients.rotateSecretConfirm', { name: client.name }),
    confirmLabel: t('oidc.clients.rotateSecret'),
    destructive: true,
  })
  if (!confirmed) return
  busyId.value = client.id
  try {
    revealed.value = await api.post<OidcClientWithSecret>(`/oidc/admin/clients/${client.id}/rotate-secret`)
    toast.success(t('oidc.clients.secretRotated'))
  } catch (e) {
    showError(e)
  } finally {
    busyId.value = null
  }
}

async function deactivate(client: OidcClientItem) {
  const confirmed = await confirm({
    title: t('oidc.clients.deactivate'),
    description: t('oidc.clients.deactivateConfirm', { name: client.name }),
    confirmLabel: t('oidc.clients.deactivate'),
    destructive: true,
  })
  if (!confirmed) return
  busyId.value = client.id
  try {
    await api.post(`/oidc/admin/clients/${client.id}/deactivate`)
    toast.success(t('oidc.clients.deactivated'))
    await fetchClients()
  } catch (e) {
    showError(e)
  } finally {
    busyId.value = null
  }
}

async function rotateKey() {
  const confirmed = await confirm({
    title: t('oidc.clients.rotateKey'),
    description: t('oidc.clients.rotateKeyConfirm'),
    confirmLabel: t('oidc.clients.rotateKey'),
    destructive: true,
  })
  if (!confirmed) return
  busyId.value = 'key'
  try {
    await api.post('/oidc/admin/keys/rotate')
    toast.success(t('oidc.clients.keyRotated'))
  } catch (e) {
    showError(e)
  } finally {
    busyId.value = null
  }
}

async function copy(value: string) {
  try {
    await navigator.clipboard.writeText(value)
    toast.success(t('oidc.clients.copied'))
  } catch {
    // Clipboard blocked: the value stays selectable on screen.
  }
}

function closeReveal(open: boolean) {
  if (!open) revealed.value = null
}

onMounted(fetchClients)
</script>

<template>
  <AppLayout :title="t('oidc.clients.title')">
    <template #actions>
      <Button variant="default" class="hidden lg:inline-flex" @click="openCreate">
        <Plus class="size-4" />
        {{ t('oidc.clients.add') }}
      </Button>
      <Button variant="outline" :loading="busyId === 'key'" @click="rotateKey">
        <KeyRound class="size-4" />
        {{ t('oidc.clients.rotateKey') }}
      </Button>
    </template>

    <p class="text-muted-foreground mb-4">{{ t('oidc.clients.description') }}</p>

    <Card compact class="mb-6 text-sm">
      <p class="text-muted-foreground">{{ t('oidc.clients.discoveryUrl') }}</p>
      <p class="font-mono break-all select-all">{{ discoveryUrl }}</p>
    </Card>

    <div v-if="isLoading">
      <ListRowSkeleton :count="3" />
    </div>

    <EmptyState v-else-if="loadFailed" variant="error" @retry="fetchClients" />
    <EmptyState v-else-if="clients.length === 0" :message="t('oidc.clients.empty')" />

    <div v-else class="pb-16 lg:pb-0">
      <ListRow
        v-for="client in clients"
        :key="client.id"
        :title="client.name"
        :subtitle="client.clientId"
        :dimmed="!client.active"
        :fields="[{ label: t('oidc.clients.redirectUris'), value: client.redirectUris.join(', '), priority: 2, width: 'lg' }, { label: t('oidc.clients.createdAt'), value: dateTime(client.createdAt), priority: 2 }]"
        :status="[{ label: client.active ? t('oidc.clients.active') : t('oidc.clients.inactive'), tone: client.active ? 'success' : 'neutral' }]"
      >
        <template #actions>
          <template v-if="client.active">
            <IconButton variant="outline" :label="t('oidc.clients.rotateSecret')" :disabled="busyId === client.id" @click="rotateSecret(client)">
              <KeyRound class="size-4" />
            </IconButton>
            <IconButton variant="destructive" :label="t('oidc.clients.deactivate')" :disabled="busyId === client.id" @click="deactivate(client)">
              <Power class="size-4" />
            </IconButton>
          </template>
          <!-- Keeps the columns aligned with the rows that have buttons. -->
          <div v-else class="w-17" />
        </template>
      </ListRow>
    </div>

    <FormSheet
      v-model:open="showCreate"
      size="sm"
      :title="t('oidc.clients.add')"
      :description="t('oidc.clients.description')"
      :submitting="isCreating"
      novalidate
      @submit="createClient"
    >
      <FormField id="oidc-client-name" v-slot="{ field }" :label="t('oidc.clients.name')" required :error="errorOf('name')" @blur="touchField('name')">
        <Input v-bind="field" v-model="newName" :placeholder="t('oidc.clients.namePlaceholder')" />
      </FormField>
      <FormField
        id="oidc-client-redirects"
        v-slot="{ field }"
        :label="t('oidc.clients.redirectUris')"
        :hint="t('oidc.clients.redirectUrisHint')"
        required
        :error="errorOf('redirectUris')"
        @blur="touchField('redirectUris')"
      >
        <Textarea
          v-bind="field"
          v-model="newRedirectUris"
          rows="4"
          class="font-mono text-sm"
          :placeholder="REDIRECT_URI_EXAMPLE"
        />
      </FormField>
    </FormSheet>

    <Dialog :open="!!revealed" @update:open="closeReveal">
      <DialogContent
        v-if="revealed"
        class="sm:max-w-lg"
        :show-close="false"
        @interact-outside.prevent
        @escape-key-down.prevent
      >
        <DialogHeader>
          <DialogTitle>{{ t('oidc.clients.secretTitle') }}</DialogTitle>
          <DialogDescription>{{ t('oidc.clients.secretWarning') }}</DialogDescription>
        </DialogHeader>
        <div class="space-y-4 text-sm">
          <div class="space-y-1">
            <p class="text-muted-foreground">{{ t('oidc.clients.clientId') }}</p>
            <div class="flex items-start gap-2">
              <p class="font-mono break-all select-all flex-1 min-w-0">{{ revealed.client.clientId }}</p>
              <IconButton :label="t('oidc.clients.copy')" @click="copy(revealed.client.clientId)">
                <Copy class="size-4" />
              </IconButton>
            </div>
          </div>
          <div class="space-y-1">
            <p class="text-muted-foreground">{{ t('oidc.clients.clientSecret') }}</p>
            <div class="flex items-start gap-2">
              <p class="font-mono break-all select-all flex-1 min-w-0">{{ revealed.clientSecret }}</p>
              <IconButton :label="t('oidc.clients.copy')" @click="copy(revealed.clientSecret)">
                <Copy class="size-4" />
              </IconButton>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" @click="revealed = null">{{ t('oidc.clients.copiedClose') }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <MobileFab :label="t('oidc.clients.add')" @click="openCreate" />
  </AppLayout>
</template>
