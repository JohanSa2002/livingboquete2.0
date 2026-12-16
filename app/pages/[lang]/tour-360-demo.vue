<script setup lang="ts">
import { DEMO_TOUR } from '#shared/tours'

// Working demo of the 360° tour with placeholder panoramas, to try the viewer
// before any listing has real photos. Not linked from the site, not indexed.
const { lang } = useLocale()
useHead({
  title: 'Tour virtual 360° · demo',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
})
</script>

<template>
  <section class="pad-sec" style="max-width:1100px;margin:0 auto;padding:54px 26px 64px" data-no-reveal>
    <h1 style="font-family:var(--font-display);font-weight:800;font-size:clamp(30px,4vw,44px);margin:0 0 8px;color:var(--color-ink)">
      {{ lang === 'en' ? 'Virtual 360° tour (demo)' : 'Tour virtual 360° (demo)' }}
    </h1>
    <p style="margin:0 0 22px;color:var(--color-ink-soft);font-size:15px">
      {{ lang === 'en'
        ? 'Placeholder panoramas. Drag to look around, click the glowing dots on the doors to change room.'
        : 'Panorámicas de prueba. Arrastra para mirar alrededor y haz clic en los puntos de las puertas para cambiar de habitación.' }}
    </p>
    <PanoramaTour :tour="DEMO_TOUR" title="Demo" />
  </section>
</template>
