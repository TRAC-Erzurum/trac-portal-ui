<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Plus, Star, Trash2 } from 'lucide-vue-next'
import { FormField, IconButton, LocationField } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { CallSignInput } from '@/components/ui/call-sign-input'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import type { BranchForm } from './useBranchForm'

/** Fields shared by the create and edit branch sheets. */
const props = defineProps<{
  form: BranchForm
  /** Prefix of the location and call sign ids. */
  idPrefix: string
  /** Headquarters: the name is locked; type, location and call signs are hidden. */
  headquarters?: boolean
  /** Text area instead of a single-line address input. */
  multilineAddress?: boolean
}>()

const { t } = useI18n()

// The form object is created once per sheet, so its refs can be taken out here.
const {
  name,
  type,
  location,
  address,
  phone,
  email,
  callSigns,
  nameError,
  callSignsError,
  emailError,
  addCallSign,
  removeCallSign,
  setDefaultCallSign,
} = props.form
</script>

<template>
  <div class="space-y-6">
    <FormField v-slot="{ field }" :label="t('branches.name')" required :error="nameError">
      <Input
        v-bind="field"
        v-model="name"
        type="text"
        :placeholder="t('branches.namePlaceholder')"
        :disabled="props.headquarters"
        required
      />
      <p v-if="props.headquarters" class="text-xs text-muted-foreground">{{ t('branches.headquartersNameFixed') }}</p>
    </FormField>

    <template v-if="!props.headquarters">
      <FormField v-slot="{ field }" :label="t('branches.type')" required>
        <Select v-model="type">
          <SelectTrigger v-bind="field" class="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="branch">{{ t('branches.typeBranch') }}</SelectItem>
            <SelectItem value="representative">{{ t('branches.typeRepresentative') }}</SelectItem>
          </SelectContent>
        </Select>
      </FormField>

      <LocationField
        v-model="location"
        :show-map="false"
        :show-district="false"
        :id-prefix="props.idPrefix"
      />

      <Separator />

      <!-- The label row also holds the add button, so the group is labelled by hand. -->
      <FormField
        :id="`${props.idPrefix}-call-signs`"
        v-slot="{ labelId, invalid }"
        group
        :aria-labelledby="`${props.idPrefix}-call-signs-label`"
        :error="callSignsError"
        class="space-y-3"
      >
        <div class="flex items-center justify-between">
          <Label :id="labelId" as="span">{{ t('branches.callSigns') }}</Label>
          <Button type="button" variant="outline" size="sm" class="h-8" @click="addCallSign">
            <Plus class="size-3.5" />
            {{ t('branches.addCallSign') }}
          </Button>
        </div>

        <div v-for="(callSign, index) in callSigns" :key="index" class="flex items-center gap-2">
          <div class="relative flex-1">
            <CallSignInput
              v-model="callSign.callSign"
              :class="invalid ? 'border-destructive' : ''"
            />
            <span
              v-if="callSign.isDefault"
              role="img"
              class="absolute right-2 top-1/2 -translate-y-1/2"
              :aria-label="t('branches.defaultCallSign')"
            >
              <Star class="size-4 fill-warning text-warning" aria-hidden="true" />
            </span>
            <IconButton
              v-else
              :label="t('branches.setDefault')"
              size="icon-xs"
              class="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-warning"
              @click="setDefaultCallSign(index)"
            >
              <Star class="size-4" />
            </IconButton>
          </div>
          <IconButton variant="destructive"
            :label="t('branches.removeCallSign')"
            size="icon"
            @click="removeCallSign(index)"
          >
            <Trash2 class="size-4" />
          </IconButton>
        </div>
      </FormField>
    </template>

    <Separator />

    <FormField v-slot="{ field }" :label="t('branches.address')">
      <Textarea
        v-if="props.multilineAddress"
        v-bind="field"
        v-model="address"
        rows="3"
        :placeholder="t('branches.addressPlaceholder')"
        class="resize-none"
      />
      <Input
        v-else
        v-bind="field"
        v-model="address"
        type="text"
        :placeholder="t('branches.addressPlaceholder')"
      />
    </FormField>

    <FormField v-slot="{ field }" :label="t('branches.phone')">
      <Input v-bind="field" v-model="phone" type="tel" :placeholder="t('branches.phonePlaceholder')" />
    </FormField>

    <FormField v-slot="{ field }" :label="t('branches.email')" :error="emailError">
      <Input v-bind="field" v-model="email" type="email" :placeholder="t('branches.emailPlaceholder')" />
    </FormField>
  </div>
</template>
