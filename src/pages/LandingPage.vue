<script setup lang="ts">
import { provideLandingChannels } from '@/composables/useLandingChannels'
import LandingTopBar from '@/components/landing/LandingTopBar.vue'
import LandingHero from '@/components/landing/LandingHero.vue'
import LandingMeterStrip from '@/components/landing/LandingMeterStrip.vue'
import LandingNets from '@/components/landing/LandingNets.vue'
import LandingLogbook from '@/components/landing/LandingLogbook.vue'
import LandingAwards from '@/components/landing/LandingAwards.vue'
import LandingDisaster from '@/components/landing/LandingDisaster.vue'
import LandingChannels from '@/components/landing/LandingChannels.vue'
import LandingQth from '@/components/landing/LandingQth.vue'
import LandingMore from '@/components/landing/LandingMore.vue'
import LandingStart from '@/components/landing/LandingStart.vue'
import LandingFooter from '@/components/landing/LandingFooter.vue'
import '@/components/landing/landing.css'

provideLandingChannels()
</script>

<template>
  <div class="lp-root">
    <LandingTopBar />
    <LandingHero />
    <LandingMeterStrip />
    <LandingQth />
    <LandingNets />
    <LandingLogbook />
    <LandingAwards />
    <LandingMeterStrip variant="70cm" />
    <LandingDisaster />
    <LandingChannels />
    <LandingMore />
    <LandingStart />
    <LandingFooter />
  </div>
</template>
