<script setup lang="ts">
import { DEMO_PROJECT, DEMO_SINGLE_PROJECT } from '#shared/projects'

// Working demo of the availability plan → house sheet → 360° flow, with a
// switch to see how a single-home project behaves. Not linked, not indexed.
const { lang } = useLocale()
const route = useRoute()
const router = useRouter()
const single = computed(() => route.query.tipo === 'single')
const project = computed(() => (single.value ? DEMO_SINGLE_PROJECT : DEMO_PROJECT))
const setType = (t: 'multi' | 'single') => router.replace({ query: t === 'single' ? { tipo: 'single' } : {} })

useHead({
  title: 'Mapa de disponibilidad · demo',
  meta: [{ name: 'robots', content: 'noindex, nofollow' }],
})
</script>

<template>
  <section class="pad-sec" style="max-width:1100px;margin:0 auto;padding:54px 26px 64px" data-no-reveal>
    <h1 style="font-family:var(--font-display);font-weight:800;font-size:clamp(30px,4vw,44px);margin:0 0 8px;color:var(--color-ink)">
      {{ lang === 'en' ? 'Project availability (demo)' : 'Disponibilidad del proyecto (demo)' }}
    </h1>
    <p style="margin:0 0 16px;color:var(--color-ink-soft);font-size:15px">
      {{ lang === 'en'
        ? 'Placeholder plan and photos. Switch to "single home" to see a project without a plan.'
        : 'Plano y fotos de prueba. Cambia a "casa única" para ver un proyecto sin plano.' }}
    </p>
    <div role="group" :aria-label="lang === 'en' ? 'Project type' : 'Tipo de proyecto'" style="display:flex;gap:8px;margin-bottom:22px">
      <button
        v-for="opt in (['multi', 'single'] as const)"
        :key="opt"
        type="button"
        :aria-pressed="(opt === 'single') === single"
        :style="`padding:8px 16px;border-radius:999px;font:inherit;font-weight:700;cursor:pointer;border:1px solid var(--color-ink);${(opt === 'single') === single ? 'background:var(--color-ink);color:#fff' : 'background:transparent;color:var(--color-ink)'}`"
        @click="setType(opt)"
      >
        {{ opt === 'multi' ? (lang === 'en' ? 'Several homes' : 'Varias casas') : (lang === 'en' ? 'Single home' : 'Casa única') }}
      </button>
    </div>
    <ProjectViewer :key="project.id" :project="project" contact-href="https://wa.me/?text=Demo" />
  </section>
</template>
