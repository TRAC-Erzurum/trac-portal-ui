<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDocumentVisibility, useIntersectionObserver } from '@vueuse/core'
import NetsQslCard from './NetsQslCard.vue'

const { t } = useI18n()

const CELL_MS = 220
const STAMP_MS = 1250
const PLAN_MS = 2500

const stamped = ref(false)
const values = ref(['', '', '', '', ''])
const timers: number[] = []

function checkIn() {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  const entry = [
    `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${pad(now.getFullYear() % 100)}`,
    `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}`,
    '145.600',
    'FM',
    '59',
  ]
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const later = (fn: () => void, ms: number) => {
    if (still) fn()
    else timers.push(window.setTimeout(fn, ms))
  }
  entry.forEach((value, i) => later(() => (values.value[i] = value), i * CELL_MS))
  later(() => (stamped.value = true), STAMP_MS)
}

onBeforeUnmount(() => timers.forEach((timer) => window.clearTimeout(timer)))

/* The card fills itself the first time it is seen. */
const card = useTemplateRef<InstanceType<typeof NetsQslCard>>('card')
const cardObserver = useIntersectionObserver(
  () => card.value?.$el as HTMLElement | undefined,
  (entries) => {
    if ((entries.at(-1)?.intersectionRatio ?? 0) < 0.4) return
    cardObserver.stop()
    checkIn()
  },
  { threshold: 0.4 },
)

const PLANS = ['daily', 'weekly', 'monthly'] as const
type Plan = (typeof PLANS)[number]

const plan = ref<Plan>('weekly')

/* The plan view cycles by itself while it is on screen. */
const planTool = useTemplateRef<HTMLElement>('planTool')
const planInView = ref(false)
const visibility = useDocumentVisibility()
const still = ref(true)
onMounted(() => (still.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches))

useIntersectionObserver(planTool, (entries) => (planInView.value = entries.at(-1)?.isIntersecting ?? false))

watch(
  () => planInView.value && visibility.value === 'visible' && !still.value,
  (running, _, onCleanup) => {
    if (!running) return
    const interval = window.setInterval(() => {
      plan.value = PLANS[(PLANS.indexOf(plan.value) + 1) % PLANS.length]!
    }, PLAN_MS)
    onCleanup(() => window.clearInterval(interval))
  },
)

/** The calendar is four weeks of seven days. */
function isNetDay(day: number) {
  if (plan.value === 'daily') return true
  return plan.value === 'weekly' ? day % 7 === 2 : day === 2
}

const PARTICIPANTS = ['59', '57', '59']
</script>

<template>
  <section id="cevrim" class="lp-alu">
    <div class="lp-wrap">
      <div class="lp-two">
        <div>
          <h2>{{ t('landing.nets.title') }}</h2>
          <p>{{ t('landing.nets.text1') }}</p>
          <p style="margin-top: 12px">{{ t('landing.nets.text2') }}</p>
        </div>
        <NetsQslCard ref="card" :values="values" :stamped="stamped" />
      </div>

      <div class="lp-tools">
        <div ref="planTool" class="lp-tool">
          <h3>{{ t('landing.plans.title') }}</h3>
          <p>{{ t('landing.plans.text') }}</p>
          <div class="lp-chips">
            <span
              v-for="option in PLANS"
              :key="option"
              class="lp-chip lp-plan"
              :aria-current="plan === option ? 'true' : undefined"
            >
              {{ t(`landing.plans.${option}`) }}
            </span>
          </div>
          <div class="lp-cal" role="img" :aria-label="t('landing.plans.calendar')">
            <i v-for="day in 28" :key="day" :class="{ 'lp-on': isNetDay(day - 1) }"></i>
          </div>
        </div>
        <div class="lp-tool">
          <h3>{{ t('landing.participants.title') }}</h3>
          <p>{{ t('landing.participants.text') }}</p>
          <div class="lp-screen">
            <div v-for="(report, i) in PARTICIPANTS" :key="i">
              <span>{{ t('landing.participants.sample', { n: i + 1 }) }}</span>
              <span>{{ report }}</span>
            </div>
            <div v-if="stamped" class="lp-me">
              <span>{{ t('landing.participants.you') }}</span>
              <span>59</span>
            </div>
          </div>
        </div>
        <div class="lp-tool">
          <h3>{{ t('landing.report.title') }}</h3>
          <p>{{ t('landing.report.text') }}</p>
        </div>
      </div>
    </div>
  </section>
</template>
