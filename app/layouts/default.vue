<script setup lang="ts">
import inter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'
import manrope from '@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2?url'

const { lang } = useLocale()

useHead({
  link: [manrope, inter].map(href => ({ rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: 'anonymous', href })),
})
</script>

<template>
  <a href="#main" class="skip-link">{{ lang === 'en' ? 'Skip to content' : 'Ir al contenido' }}</a>
  <SiteHeader />
  <main id="main" tabindex="-1">
    <slot />
  </main>
  <SiteFooter />
</template>
