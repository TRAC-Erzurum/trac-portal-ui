<script setup lang="ts">
/** Decorative "TRAC · 73 · ERZURUM" stamp of the auth QSL card (root issue #195, D193). */
</script>

<template>
  <svg
    viewBox="0 0 132 132"
    class="size-33 -rotate-9 fill-current font-heading font-bold text-destructive select-none"
    aria-hidden="true"
    focusable="false"
  >
    <circle cx="66" cy="66" r="64" fill="none" stroke="currentColor" stroke-width="2" />
    <path id="auth-stamp-top" d="M 20 66 A 46 46 0 0 1 112 66" fill="none" />
    <path id="auth-stamp-bottom" d="M 12 66 A 54 54 0 0 0 120 66" fill="none" />
    <text class="text-base tracking-widest" text-anchor="middle">
      <textPath href="#auth-stamp-top" startOffset="50%">TRAC</textPath>
    </text>
    <text x="66" y="68" class="text-5xl" text-anchor="middle" dominant-baseline="central">73</text>
    <text class="text-base tracking-widest" text-anchor="middle">
      <textPath href="#auth-stamp-bottom" startOffset="50%">ERZURUM</textPath>
    </text>
  </svg>
</template>
