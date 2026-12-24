<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const rows = ['operators', 'inventory', 'sso', 'phone'] as const
const statuses = ['working', 'maintenance', 'broken'] as const
/** The chips are a visual sample only (D130). */
const status = ref<(typeof statuses)[number]>('working')
</script>

<template>
  <section id="diger" class="lp-band-dark">
    <div class="lp-wrap">
      <h2>{{ t('landing.more.title') }}</h2>
      <div class="lp-ports">
        <div v-for="row in rows" :key="row" class="lp-port">
          <span class="lp-lamp lp-g" aria-hidden="true" />
          <h3>{{ t(`landing.more.${row}Title`) }}</h3>
          <p>{{ t(`landing.more.${row}Text`) }}</p>
          <div v-if="row === 'inventory'" class="lp-seg2">
            <button
              v-for="item in statuses"
              :key="item"
              type="button"
              class="lp-chip"
              :aria-pressed="status === item"
              @click="status = item"
            >
              {{ t(`landing.more.${item}`) }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
