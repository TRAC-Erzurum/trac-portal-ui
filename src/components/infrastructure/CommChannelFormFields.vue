<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { Plus, X } from 'lucide-vue-next'
import { AlertBanner, EmptyState, FormField, LocationField, SectionHeader } from '@/components/shared'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Textarea } from '@/components/ui/textarea'
import { CTCSS_TONES, DCS_CODES } from './commChannelOptions'
import type { CommChannelForm } from './useCommChannelForm'

/** Fields shared by the create and edit channel sheets; the `type` slot holds the channel type. */
const props = defineProps<{
  form: CommChannelForm
  /** Prefix of the location field ids. */
  idPrefix: string
  /** Attributes of the frequency inputs (`type`, `step`, `inputmode`); must match how the form parses them. */
  frequencyInputAttrs: Record<string, string>
}>()

defineSlots<{
  type?: () => unknown
}>()

const { t } = useI18n()

// The form object is created once per sheet, so its refs can be taken out here.
const {
  description,
  brand,
  location,
  place,
  coverage,
  onPlaceChange,
  branchProvince,
  outsideBranchProvince,
  rxFrequency,
  txFrequency,
  offset,
  hasTxFrequency,
  txToneType,
  rxToneType,
  txCtcssTone,
  rxCtcssTone,
  txDcsCode,
  txDcsPolarity,
  rxDcsCode,
  rxDcsPolarity,
  repeaterMode,
  dmrColorCode,
  dmrNetwork,
  dmrRepeaterId,
  talkgroups,
  addTalkgroup,
  removeTalkgroup,
  echolinkNode,
  echolinkName,
  aprsFrequency,
  aprsIsIgate,
  aprsIsDigipeater,
  aprsIgateMode,
  aprsDigipeaterType,
  aprsPath,
  aprsServer,
  showLocationFields,
  showRepeaterFields,
  showAnalogFields,
  showDmrFields,
  showEcholinkFields,
  showAprsFields,
} = props.form
</script>

<template>
  <div class="space-y-6">
    <slot name="type" />

    <FormField
      v-if="showRepeaterFields"
      v-slot="{ field }"
      :label="t('communicationChannels.brand')"
      label-class="text-xs"
    >
      <Input
        v-bind="field"
        v-model="brand"
        type="text"
        :placeholder="t('communicationChannels.brandPlaceholder')"
      />
    </FormField>

    <FormField
      v-slot="{ field }"
      :label="t('communicationChannels.description')"
      :hint="`${description.length}/500`"
    >
      <Textarea
        v-bind="field"
        v-model="description"
        rows="3"
        maxlength="500"
        :placeholder="t('communicationChannels.descriptionPlaceholder')"
        class="resize-none"
      />
    </FormField>

    <Separator />

    <template v-if="showLocationFields">
      <div class="space-y-4">
        <SectionHeader size="sm" as="h4" :title="t('communicationChannels.locationSection')" />

        <FormField group :label="t('communicationChannels.selectLocationOnMap')">
          <LocationField
            :model-value="place"
            :standalone="false"
            :id-prefix="props.idPrefix"
            @update:model-value="onPlaceChange"
          />
          <AlertBanner
            v-if="outsideBranchProvince"
            tone="warning"
            size="sm"
            :message="t('communicationChannels.locationOutsideBranchProvince', { city: place.city, branchCity: branchProvince })"
          />
        </FormField>

        <FormField v-slot="{ field }" :label="t('communicationChannels.location')">
          <Input
            v-bind="field"
            v-model="location"
            type="text"
            :placeholder="t('communicationChannels.locationPlaceholder')"
          />
        </FormField>

        <FormField v-slot="{ field }" :label="t('communicationChannels.coverage')">
          <Input
            v-bind="field"
            v-model="coverage"
            type="text"
            :placeholder="t('communicationChannels.coveragePlaceholder')"
          />
        </FormField>
      </div>

      <Separator />
    </template>

    <template v-if="showRepeaterFields">
      <FormField group :label="t('communicationChannels.repeaterMode')">
        <div class="flex overflow-hidden rounded-lg border border-border">
          <button
            v-for="mode in (['analog', 'digital', 'mixed'] as const)"
            :key="mode"
            type="button"
            class="flex-1 px-3 py-2 text-xs font-medium transition-colors"
            :class="repeaterMode === mode
              ? 'bg-primary text-primary-foreground'
              : 'bg-background text-muted-foreground hover:bg-muted'"
            @click="repeaterMode = mode"
          >
            {{ t(`communicationChannels.repeaterModes.${mode}`) }}
          </button>
        </div>
      </FormField>

      <template v-if="showDmrFields">
        <div class="space-y-4">
          <SectionHeader size="sm" as="h4" :title="t('communicationChannels.dmrSection')" />

          <div class="grid grid-cols-2 gap-4">
            <FormField v-slot="{ field }" :label="t('communicationChannels.dmrColorCode')">
              <Select v-model="dmrColorCode">
                <SelectTrigger v-bind="field" class="w-full">
                  <SelectValue :placeholder="t('communicationChannels.dmrColorCodePlaceholder')" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="cc in 16" :key="cc - 1" :value="cc - 1">
                    CC {{ cc - 1 }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField v-slot="{ field }" :label="t('communicationChannels.dmrNetwork')">
              <Select v-model="dmrNetwork">
                <SelectTrigger v-bind="field" class="w-full">
                  <SelectValue :placeholder="t('communicationChannels.dmrNetworkPlaceholder')" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="brandmeister">BrandMeister</SelectItem>
                  <SelectItem value="tgif">TGIF</SelectItem>
                  <SelectItem value="freedmr">FreeDMR</SelectItem>
                  <SelectItem value="other">{{ t('common.other') }}</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <FormField v-slot="{ field }" :label="t('communicationChannels.dmrRepeaterId')">
            <Input v-bind="field" v-model.number="dmrRepeaterId" type="number" placeholder="286001" />
          </FormField>

          <Separator />

          <div class="space-y-3">
            <SectionHeader size="sm" as="h4" class="mb-3" :title="t('communicationChannels.talkgroups')">
              <template #actions>
                <Button type="button" size="sm" @click="addTalkgroup">
                  <Plus class="mr-1 size-3.5" />
                  {{ t('common.add') }}
                </Button>
              </template>
            </SectionHeader>

            <EmptyState
              v-if="talkgroups.length === 0"
              compact
              class="py-4 text-xs"
              :message="t('communicationChannels.noTalkgroups')"
            />

            <div
              v-for="(tg, index) in talkgroups"
              :key="index"
              class="flex items-center gap-2 rounded-lg border border-border/50 bg-muted/10 p-2"
            >
              <Input
                v-model.number="tg.talkgroupId"
                type="number"
                placeholder="TG ID"
                class="h-8 w-20 text-xs"
              />
              <Input
                v-model="tg.talkgroupName"
                type="text"
                :placeholder="t('communicationChannels.talkgroupName')"
                class="h-8 flex-1 text-xs"
              />
              <Select v-model="tg.timeslot">
                <SelectTrigger class="h-8 w-16 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem :value="1">TS1</SelectItem>
                  <SelectItem :value="2">TS2</SelectItem>
                </SelectContent>
              </Select>
              <label class="flex cursor-pointer items-center gap-1 whitespace-nowrap">
                <Checkbox v-model="tg.isStatic" />
                <span class="text-3xs">{{ t('communicationChannels.static') }}</span>
              </label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                class="size-7 shrink-0 p-0"
                :aria-label="t('common.delete')"
                @click="removeTalkgroup(index)"
              >
                <X class="size-3.5" />
              </Button>
            </div>
          </div>
        </div>

        <Separator v-if="showAnalogFields" />
      </template>

      <template v-if="showAnalogFields">
        <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
          <!-- TX Card -->
          <div class="space-y-4 rounded-lg border border-border bg-muted/20 p-4">
            <div class="flex items-center gap-2">
              <div class="rounded-md bg-muted p-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" class="size-4 text-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
              </div>
              <h4 class="text-sm font-semibold">TX</h4>
              <span class="text-xs text-muted-foreground">{{ t('communicationChannels.txLabel') }}</span>
            </div>

            <FormField
              v-slot="{ field }"
              :label="t('communicationChannels.frequency')"
              label-class="text-xs"
              required
            >
              <div class="flex items-center gap-2">
                <Input
                  v-bind="{ ...field, ...props.frequencyInputAttrs }"
                  v-model="txFrequency"
                  placeholder="439.125"
                  class="flex-1"
                />
                <span class="text-xs text-muted-foreground">MHz</span>
              </div>
            </FormField>

            <Separator class="my-2" />
            <FormField
              v-slot="{ field }"
              :label="t('communicationChannels.tone')"
              label-class="text-xs"
              class="space-y-3"
            >
              <Select v-model="txToneType">
                <SelectTrigger v-bind="field" class="h-8 w-full text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{{ t('communicationChannels.toneTypes.none') }}</SelectItem>
                  <SelectItem value="ctcss">CTCSS</SelectItem>
                  <SelectItem value="dcs">DCS</SelectItem>
                </SelectContent>
              </Select>

              <Select v-if="txToneType === 'ctcss'" v-model="txCtcssTone">
                <SelectTrigger class="h-8 w-full text-xs">
                  <SelectValue :placeholder="t('communicationChannels.selectCtcssTone')" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="tone in CTCSS_TONES" :key="tone" :value="tone">
                    {{ tone }} Hz
                  </SelectItem>
                </SelectContent>
              </Select>

              <div v-if="txToneType === 'dcs'" class="flex gap-2">
                <Select v-model="txDcsCode">
                  <SelectTrigger class="h-8 w-full text-xs">
                    <SelectValue :placeholder="t('communicationChannels.selectDcsCode')" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem v-for="code in DCS_CODES" :key="code" :value="code">
                      D{{ code }}
                    </SelectItem>
                  </SelectContent>
                </Select>
                <Select v-model="txDcsPolarity">
                  <SelectTrigger class="h-8 w-16 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="N">N</SelectItem>
                    <SelectItem value="I">I</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </FormField>
          </div>

          <!-- RX Card -->
          <div
            class="space-y-4 rounded-lg border border-border bg-muted/20 p-4"
            :class="{ 'opacity-50': !hasTxFrequency }"
          >
            <div class="flex items-center gap-2">
              <div class="rounded-md bg-muted p-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" class="size-4 text-foreground" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
              </div>
              <h4 class="text-sm font-semibold">RX</h4>
              <span class="text-xs text-muted-foreground">{{ t('communicationChannels.rxLabel') }}</span>
            </div>

            <FormField
              v-slot="{ field }"
              :label="t('communicationChannels.offset')"
              label-class="text-xs"
            >
              <div class="flex items-center gap-2">
                <Input
                  v-bind="field"
                  v-model.number="offset"
                  type="number"
                  step="1"
                  placeholder="-600"
                  :disabled="!hasTxFrequency"
                  class="flex-1"
                />
                <span class="text-xs text-muted-foreground">kHz</span>
              </div>
            </FormField>

            <FormField :label="t('communicationChannels.frequency')" label-class="text-xs">
              <template #default="{ field }">
                <div class="flex items-center gap-2">
                  <Input
                    v-bind="{ ...field, ...props.frequencyInputAttrs }"
                    v-model="rxFrequency"
                    placeholder="439.725"
                    :disabled="!hasTxFrequency"
                    class="flex-1"
                  />
                  <span class="text-xs text-muted-foreground">MHz</span>
                </div>
              </template>
              <template #hint>
                <span class="text-3xs">{{ t('communicationChannels.offsetOrRxHint') }}</span>
              </template>
            </FormField>

            <Separator class="my-2" />
            <FormField
              v-slot="{ field }"
              :label="t('communicationChannels.tone')"
              label-class="text-xs"
              class="space-y-3"
            >
              <Select v-model="rxToneType" :disabled="!hasTxFrequency">
                <SelectTrigger v-bind="field" class="h-8 w-full text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{{ t('communicationChannels.toneTypes.none') }}</SelectItem>
                  <SelectItem value="ctcss">CTCSS</SelectItem>
                  <SelectItem value="dcs">DCS</SelectItem>
                </SelectContent>
              </Select>

              <Select v-if="rxToneType === 'ctcss'" v-model="rxCtcssTone" :disabled="!hasTxFrequency">
                <SelectTrigger class="h-8 w-full text-xs">
                  <SelectValue :placeholder="t('communicationChannels.selectCtcssTone')" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="tone in CTCSS_TONES" :key="tone" :value="tone">
                    {{ tone }} Hz
                  </SelectItem>
                </SelectContent>
              </Select>

              <div v-if="rxToneType === 'dcs'" class="flex gap-2">
                <Select v-model="rxDcsCode" :disabled="!hasTxFrequency">
                  <SelectTrigger class="h-8 w-full text-xs">
                    <SelectValue :placeholder="t('communicationChannels.selectDcsCode')" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem v-for="code in DCS_CODES" :key="code" :value="code">
                      D{{ code }}
                    </SelectItem>
                  </SelectContent>
                </Select>
                <Select v-model="rxDcsPolarity" :disabled="!hasTxFrequency">
                  <SelectTrigger class="h-8 w-16 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="N">N</SelectItem>
                    <SelectItem value="I">I</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </FormField>
          </div>
        </div>

        <p v-if="!hasTxFrequency" class="text-center text-xs text-muted-foreground">
          {{ t('communicationChannels.enterTxFirst') }}
        </p>
      </template>
    </template>

    <div v-if="showEcholinkFields" class="space-y-4">
      <SectionHeader size="sm" as="h4" :title="t('communicationChannels.echolinkSection')" />

      <div class="grid grid-cols-2 gap-4">
        <FormField v-slot="{ field }" :label="t('communicationChannels.echolinkNode')">
          <Input v-bind="field" v-model="echolinkNode" type="text" placeholder="123456" />
        </FormField>
        <FormField v-slot="{ field }" :label="t('communicationChannels.echolinkName')">
          <Input v-bind="field" v-model="echolinkName" type="text" placeholder="TA3ABC-L" />
        </FormField>
      </div>
    </div>

    <div v-if="showAprsFields" class="space-y-4">
      <SectionHeader size="sm" as="h4" :title="t('communicationChannels.aprsSection')" />

      <FormField v-slot="{ field }" :label="t('communicationChannels.aprsFrequency')">
        <Input
          v-bind="{ ...field, ...props.frequencyInputAttrs }"
          v-model="aprsFrequency"
          placeholder="144.800"
        />
      </FormField>

      <FormField group :label="t('communicationChannels.aprsStationType')" class="space-y-3">
        <div class="flex gap-6">
          <label class="flex cursor-pointer items-center gap-2">
            <Checkbox v-model="aprsIsIgate" />
            <span class="text-sm">{{ t('communicationChannels.aprsIgate') }}</span>
          </label>
          <label class="flex cursor-pointer items-center gap-2">
            <Checkbox v-model="aprsIsDigipeater" />
            <span class="text-sm">{{ t('communicationChannels.aprsDigipeater') }}</span>
          </label>
        </div>
      </FormField>

      <div v-if="aprsIsIgate" class="space-y-3 rounded-lg border border-border/50 p-3">
        <h5 class="text-xs font-medium">{{ t('communicationChannels.aprsIgateSettings') }}</h5>

        <FormField v-slot="{ field }" :label="t('communicationChannels.aprsIgateMode')">
          <Select v-model="aprsIgateMode">
            <SelectTrigger v-bind="field" class="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="rx_only">{{ t('communicationChannels.aprsIgateModes.rx_only') }}</SelectItem>
              <SelectItem value="tx_rx">{{ t('communicationChannels.aprsIgateModes.tx_rx') }}</SelectItem>
            </SelectContent>
          </Select>
        </FormField>

        <FormField v-slot="{ field }" :label="t('communicationChannels.aprsServer')">
          <Input v-bind="field" v-model="aprsServer" type="text" placeholder="rotate.aprs2.net:14580" />
        </FormField>
      </div>

      <div v-if="aprsIsDigipeater" class="space-y-3 rounded-lg border border-border/50 p-3">
        <h5 class="text-xs font-medium">{{ t('communicationChannels.aprsDigipeaterSettings') }}</h5>

        <FormField v-slot="{ field }" :label="t('communicationChannels.aprsDigipeaterType')">
          <Select v-model="aprsDigipeaterType">
            <SelectTrigger v-bind="field" class="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="fill_in">{{ t('communicationChannels.aprsDigipeaterTypes.fill_in') }}</SelectItem>
              <SelectItem value="wide">{{ t('communicationChannels.aprsDigipeaterTypes.wide') }}</SelectItem>
            </SelectContent>
          </Select>
        </FormField>

        <FormField
          v-slot="{ field }"
          :label="t('communicationChannels.aprsPath')"
          :hint="t('communicationChannels.aprsPathHint')"
        >
          <Input v-bind="field" v-model="aprsPath" type="text" placeholder="WIDE1-1, WIDE2-2" />
        </FormField>
      </div>
    </div>
  </div>
</template>
