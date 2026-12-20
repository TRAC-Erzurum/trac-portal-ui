<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from 'vue-sonner'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { translateError } from '@/i18n'
import { api, type ApiError } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import type { Branch, UserBranchMembership } from '@/stores/branch'
import type { ContestMetric, ContestRecurrence, ContestDetail } from '@/types/contest'

interface CertificateTemplate {
  id: string
  name: string
}

const props = defineProps<{
  open: boolean
  contest?: ContestDetail | null
  /** Organizer branch id (from list filter) or empty. */
  defaultBranchId?: string
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
  'saved': []
}>()

const { t } = useI18n()
const authStore = useAuthStore()

const isEdit = computed(() => !!props.contest)
const locked = computed(() => !!props.contest && new Date(props.contest.startsAt).getTime() <= Date.now())

const organizerId = ref<string>("")
const name = ref("")
const description = ref("")
const metric = ref<ContestMetric>('CONFIRMED_QSO')
const recurrence = ref<ContestRecurrence>('ONE_TIME')
const startValue = ref("")
const endValue = ref("")
const graceHours = ref(72)
const rankEnabled = ref(true)
const rankCount = ref(3)
const rankTemplateId = ref<string>('')
const thresholdEnabled = ref(false)
const thresholdValue = ref(20)
const thresholdTemplateId = ref<string>('')

const branches = ref<Branch[]>([])
const templates = ref<CertificateTemplate[]>([])
const isLoading = ref(false)
const isSubmitted = ref(false)

const leadableBranches = computed(() =>
  branches.value.filter((b) => authStore.canLeadBranch(b.id)),
)

const metricHelpKey = (m: ContestMetric): string => {
  const map: Record<ContestMetric, string> = {
    NET_PARTICIPATION: 'contests.metricNetParticipationHelp',
    NET_CONTROL: 'contests.metricNetControlHelp',
    CONFIRMED_QSO: 'contests.metricConfirmedQsoHelp',
    UNIQUE_STATIONS: 'contests.metricUniqueStationsHelp',
  }
  return map[m]
}

const loadBranches = async () => {
  try {
    if (authStore.isSuperAdmin || authStore.isHeadquartersLeader) {
      // Headquarters leaders and super admins can lead every branch.
      const res = await api.get<{ data: Branch[] }>('/branches?pageNumber=1&pageSize=100')
      branches.value = res.data
    } else {
      const memberships = await api.get<UserBranchMembership[]>('/users/me/branches')
      branches.value = memberships.map((m) => m.branch)
    }
    if (!organizerId.value && leadableBranches.value.length === 1) {
      organizerId.value = leadableBranches.value[0].id
    }
  } catch {
    branches.value = []
  }
}

const loadTemplates = async (branchId: string) => {
  templates.value = []
  if (!branchId) return
  try {
    templates.value = await api.get<CertificateTemplate[]>(`/branches/${branchId}/certificate-templates`)
  } catch {
    templates.value = []
  }
}

watch(organizerId, (id) => loadTemplates(id))

const reset = () => {
  organizerId.value = props.contest?.branchId ?? props.contest?.organizer.id ?? props.defaultBranchId ?? ""
  name.value = props.contest?.name ?? ""
  description.value = props.contest?.description ?? ""
  metric.value = props.contest?.metric ?? "CONFIRMED_QSO"
  recurrence.value = props.contest?.recurrence ?? "ONE_TIME"
  graceHours.value = props.contest?.graceHours ?? 72
  rankCount.value = props.contest?.rankCount ?? 3
  rankEnabled.value = (props.contest?.rankCount ?? 0) > 0
  rankTemplateId.value = props.contest?.rankCertificateTemplateId ?? ""
  thresholdEnabled.value = (props.contest?.thresholdValue ?? 0) > 0
  thresholdValue.value = props.contest?.thresholdValue ?? 20
  thresholdTemplateId.value = props.contest?.thresholdCertificateTemplateId ?? ""
  startValue.value = props.contest ? toInputValue(props.contest.startsAt, props.contest.recurrence) : ""
  endValue.value = props.contest?.endsAt ? toInputValue(props.contest.endsAt, props.contest.recurrence) : ""
  isSubmitted.value = false
}

watch(() => props.open, (open) => {
  if (open) {
    reset()
    loadBranches()
  }
})

const toInputValue = (iso: string, rec: ContestRecurrence): string => {
  const d = new Date(iso)
  if (rec === "WEEKLY") {
    // ISO week-year is the year of the week's Thursday.
    const thursday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
    thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7))
    return `${thursday.getUTCFullYear()}-W${String(getIsoWeek(d)).padStart(2, "0")}`
  }
  if (rec === "MONTHLY") return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`
  if (rec === "YEARLY") return String(d.getUTCFullYear())
  return d.toISOString().slice(0, 16)
}

const getIsoWeek = (d: Date): number => {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  const dayNum = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1))
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
}

/** A datetime-local value ("YYYY-MM-DDTHH:mm") is entered as UTC, not local time. */
const utcInputToIso = (value: string): string | null => {
  const d = new Date(`${value}:00Z`)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

const resolveStartIso = (): string | null => {
  if (recurrence.value === "ONE_TIME") {
    return startValue.value ? utcInputToIso(startValue.value) : null
  }
  if (recurrence.value === "WEEKLY") {
    const m = startValue.value.match(/^(\d{4})-W(\d{2})$/)
    if (!m) return null
    const year = Number(m[1])
    const week = Number(m[2])
    // ISO week 1 contains January 4th; its Monday starts the numbering.
    const jan4 = new Date(Date.UTC(year, 0, 4))
    const mondayOfWeek1 = Date.UTC(year, 0, 4 - ((jan4.getUTCDay() || 7) - 1))
    return new Date(mondayOfWeek1 + (week - 1) * 7 * 86400000).toISOString()
  }
  if (recurrence.value === "MONTHLY") {
    return startValue.value ? new Date(`${startValue.value}-01T00:00:00Z`).toISOString() : null
  }
  if (recurrence.value === "YEARLY") {
    return startValue.value ? new Date(`${startValue.value}-01-01T00:00:00Z`).toISOString() : null
  }
  return null
}

const resolveEndIso = (): string | null => {
  if (recurrence.value === "ONE_TIME") {
    return endValue.value ? utcInputToIso(endValue.value) : null
  }
  if (!endValue.value) return null
  return utcInputToIso(endValue.value)
}

const validate = (): string | null => {
  if (!organizerId.value) return t("contests.selectOrganizer")
  if (!name.value.trim()) return t("form.validation.required")
  const startIso = resolveStartIso()
  if (!startIso) return t("form.validation.required")
  if (!locked.value && new Date(startIso).getTime() < Date.now()) return t("error.contestStartInPast")
  if (recurrence.value === "ONE_TIME") {
    const endIso = resolveEndIso()
    if (!endIso) return t("form.validation.required")
    if (new Date(endIso).getTime() <= new Date(startIso).getTime()) return t("error.invalidData")
  }
  if (!Number.isInteger(graceHours.value) || graceHours.value < 0 || graceHours.value > 336) return t("error.invalidData")
  if (rankEnabled.value && (!Number.isInteger(rankCount.value) || rankCount.value < 1 || rankCount.value > 10)) return t("error.invalidData")
  if (thresholdEnabled.value && (!Number.isInteger(thresholdValue.value) || thresholdValue.value < 1)) return t("error.invalidData")
  if (!rankEnabled.value && !thresholdEnabled.value) return t("error.contestNoResultRule")
  if (rankEnabled.value && !rankTemplateId.value) return t("contests.selectTemplate")
  if (thresholdEnabled.value && !thresholdTemplateId.value) return t("contests.selectTemplate")
  return null
}

const submit = async () => {
  isSubmitted.value = true
  const error = validate()
  if (error) {
    toast.error(error)
    return
  }
  isLoading.value = true
  const editable = {
    name: name.value.trim(),
    description: description.value.trim() || null,
    graceHours: graceHours.value,
    rankCertificateTemplateId: rankEnabled.value ? rankTemplateId.value : null,
    thresholdCertificateTemplateId: thresholdEnabled.value ? thresholdTemplateId.value : null,
  }
  // After the start the API refuses changes to metric, recurrence, start and rules: send only what can change.
  const payload = locked.value
    ? { ...editable, ...(recurrence.value === "ONE_TIME" ? {} : { endsAt: resolveEndIso() }) }
    : {
        ...editable,
        metric: metric.value,
        recurrence: recurrence.value,
        startsAt: resolveStartIso(),
        endsAt: resolveEndIso(),
        rankCount: rankEnabled.value ? rankCount.value : null,
        thresholdValue: thresholdEnabled.value ? thresholdValue.value : null,
      }
  try {
    if (isEdit.value && props.contest) {
      await api.patch(`/branches/${organizerId.value}/contests/${props.contest.id}`, payload)
      toast.success(t("contests.updated"))
    } else {
      await api.post(`/branches/${organizerId.value}/contests`, payload)
      toast.success(t("contests.createSuccess"))
    }
    emit("saved")
    emit("update:open", false)
  } catch (e) {
    toast.error(translateError((e as ApiError).message))
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <Sheet :open="open" @update:open="emit('update:open', $event)">
    <SheetContent class="w-full sm:max-w-lg overflow-y-auto">
      <SheetHeader>
        <SheetTitle>{{ isEdit ? t('contests.editTitle') : t('contests.createTitle') }}</SheetTitle>
        <SheetDescription>{{ t('contests.resultRules') }}</SheetDescription>
      </SheetHeader>
      <div class="space-y-4 py-4">
        <div class="space-y-2">
          <Label>{{ t('contests.organizer') }}</Label>
          <Select v-model="organizerId" :disabled="isEdit || isLoading">
            <SelectTrigger class="w-full">
              <SelectValue :placeholder="t('contests.selectOrganizer')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="b in leadableBranches" :key="b.id" :value="b.id">
                {{ b.isHeadquarters ? t('contests.headquarters') : b.name }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div class="space-y-2">
          <Label for="contest-name">{{ t('contests.nameEntity') }}</Label>
          <Input id="contest-name" v-model="name" :placeholder="t('contests.nameEntity')" />
        </div>

        <div class="space-y-2">
          <Label for="contest-desc">{{ t('contests.description') }}</Label>
          <Textarea id="contest-desc" v-model="description" />
        </div>

        <div class="space-y-2">
          <Label>{{ t('contests.metric') }}</Label>
          <Select v-model="metric" :disabled="locked">
            <SelectTrigger class="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="NET_PARTICIPATION">{{ t('contests.metricNetParticipation') }}</SelectItem>
              <SelectItem value="NET_CONTROL">{{ t('contests.metricNetControl') }}</SelectItem>
              <SelectItem value="CONFIRMED_QSO">{{ t('contests.metricConfirmedQso') }}</SelectItem>
              <SelectItem value="UNIQUE_STATIONS">{{ t('contests.metricUniqueStations') }}</SelectItem>
            </SelectContent>
          </Select>
          <p class="text-xs text-muted-foreground">{{ t(metricHelpKey(metric)) }}</p>
        </div>

        <div class="space-y-2">
          <Label>{{ t('contests.recurrence') }}</Label>
          <Select v-model="recurrence" :disabled="locked">
            <SelectTrigger class="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ONE_TIME">{{ t('contests.recurrenceOneTime') }}</SelectItem>
              <SelectItem value="WEEKLY">{{ t('contests.recurrenceWeekly') }}</SelectItem>
              <SelectItem value="MONTHLY">{{ t('contests.recurrenceMonthly') }}</SelectItem>
              <SelectItem value="YEARLY">{{ t('contests.recurrenceYearly') }}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-2">
            <Label>{{ t('contests.startDateUtc') }}</Label>
            <Input v-if="recurrence === 'ONE_TIME'" type="datetime-local" v-model="startValue" :disabled="locked" />
            <Input v-else-if="recurrence === 'WEEKLY'" type="week" v-model="startValue" :disabled="locked" />
            <Input v-else-if="recurrence === 'MONTHLY'" type="month" v-model="startValue" :disabled="locked" />
            <Input v-else type="number" v-model="startValue" placeholder="2026" min="2000" max="2200" :disabled="locked" />
          </div>
          <div class="space-y-2">
            <Label>{{ t('contests.endDateUtc') }}</Label>
            <Input type="datetime-local" v-model="endValue" :disabled="locked && recurrence === 'ONE_TIME'" />
          </div>
        </div>

        <div class="space-y-2">
          <Label>{{ t('contests.graceHours') }}</Label>
          <Input type="number" v-model.number="graceHours" min="0" max="336" />
          <p class="text-xs text-muted-foreground">{{ t('contests.graceHoursHelp') }}</p>
        </div>

        <div class="space-y-3 border rounded-lg p-3">
          <div class="flex items-center gap-2">
            <Checkbox v-model="rankEnabled" :disabled="locked" />
            <span class="text-sm font-medium">{{ t('contests.rankRule') }}</span>
          </div>
          <div v-if="rankEnabled" class="space-y-2">
            <div class="grid grid-cols-2 gap-3">
              <div class="space-y-2">
                <Label>{{ t('contests.rankCount') }}</Label>
                <Input type="number" v-model.number="rankCount" min="1" max="10" :disabled="locked" />
              </div>
              <div class="space-y-2">
                <Label>{{ t('contests.template') }}</Label>
                <Select v-model="rankTemplateId">
                  <SelectTrigger class="w-full"><SelectValue :placeholder="t('contests.selectTemplate')" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem v-for="tp in templates" :key="tp.id" :value="tp.id">{{ tp.name }}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>

        <div class="space-y-3 border rounded-lg p-3">
          <div class="flex items-center gap-2">
            <Checkbox v-model="thresholdEnabled" :disabled="locked" />
            <span class="text-sm font-medium">{{ t('contests.thresholdRule') }}</span>
          </div>
          <div v-if="thresholdEnabled" class="space-y-2">
            <div class="grid grid-cols-2 gap-3">
              <div class="space-y-2">
                <Label>{{ t('contests.thresholdValue') }}</Label>
                <Input type="number" v-model.number="thresholdValue" min="1" :disabled="locked" />
              </div>
              <div class="space-y-2">
                <Label>{{ t('contests.template') }}</Label>
                <Select v-model="thresholdTemplateId">
                  <SelectTrigger class="w-full"><SelectValue :placeholder="t('contests.selectTemplate')" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem v-for="tp in templates" :key="tp.id" :value="tp.id">{{ tp.name }}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>

        <p v-if="locked" class="text-xs text-amber-600 dark:text-amber-500">{{ t('contests.lockedHint') }}</p>
      </div>

      <div class="trac-sheet-actions">
        <Button variant="outline" @click="emit('update:open', false)">{{ t('common.cancel') }}</Button>
        <Button variant="outline" :disabled="isLoading" @click="submit">
          {{ isLoading ? t('common.loading') : t('common.save') }}
        </Button>
      </div>
    </SheetContent>
  </Sheet>
</template>
