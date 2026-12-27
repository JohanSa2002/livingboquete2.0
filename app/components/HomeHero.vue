<script setup lang="ts">
const { lang, localePath } = useLocale()

// Full-screen photos that take turns. Files and widths must match
// scripts/generate-hero-images.mjs, which pre-renders them into /public/hero at
// build time — see that file for why.
const srcset = (name: string, widths: number[]) => widths.map(w => `/hero/${name}-${w}.webp ${w}w`).join(', ')
const SMALL = [480, 768, 1080, 1400]
const slides = [
  { src: '/hero/hero-1920.webp', srcset: srcset('hero', [480, 768, 1080, 1440, 1920]), es: 'Atardecer sobre el volcán Barú y Boquete', en: 'Sunset over Barú volcano and Boquete' },
  { src: '/hero/terraza-1400.webp', srcset: srcset('terraza', SMALL), es: 'Terraza con vista al volcán Barú', en: 'Terrace facing Barú volcano' },
  { src: '/hero/casa-1400.webp', srcset: srcset('casa', SMALL), es: 'Casa iluminada al anochecer', en: 'House lit up at dusk' },
  { src: '/hero/jardin-1400.webp', srcset: srcset('jardin', SMALL), es: 'Jardín y terraza de una casa al atardecer', en: 'Garden and terrace of a house at sunset' },
]

useHead({
  link: [{
    rel: 'preload',
    as: 'image',
    href: slides[0]!.src,
    imagesrcset: slides[0]!.srcset,
    imagesizes: '100vw',
    fetchpriority: 'high',
  }],
})

const current = ref(0)
const previous = ref(-1)
// Only the first photo is in the HTML; each of the others is fetched one turn
// before it is needed.
const wanted = ref(new Set([0]))
// The turn is timed by the progress bar's own CSS animation, so the bar and the
// photo can't drift apart. It starts on the client, and never on its own for
// visitors who asked for less motion.
const playing = ref(false)

function show(i: number) {
  if (i === current.value) return
  previous.value = current.value
  current.value = i
  wanted.value.add(i).add((i + 1) % slides.length)
}
const next = () => show((current.value + 1) % slides.length)

onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  wanted.value.add(1)
  playing.value = true
})
</script>

<template>
  <section class="home-hero">
    <template v-for="(s, i) in slides" :key="s.src">
      <img
        v-if="wanted.has(i)"
        :src="s.src"
        :srcset="s.srcset"
        sizes="100vw"
        width="1920"
        height="1080"
        :alt="lang === 'en' ? s.en : s.es"
        :aria-hidden="i !== current || undefined"
        :loading="i ? undefined : 'eager'"
        :fetchpriority="i ? 'low' : 'high'"
        class="hero-photo"
        :class="{ 'is-current': i === current, 'is-previous': i === previous }"
      >
    </template>
    <div class="hero-wash" />

    <div class="pad-sec hero-shell">
      <div class="hero-pane">
        <div class="hero-kicker"><span /> {{ lang === 'en' ? 'MIKA Homes · Boquete, Panama' : 'MIKA Homes · Boquete, Panamá' }}</div>
        <h1 class="hero-title">
          {{ lang === 'en' ? 'Find your next home among the mountains.' : 'Encuentra tu próximo hogar entre montañas.' }}
        </h1>
        <p class="hero-sub">
          {{ lang === 'en'
            ? 'Monthly rentals in Boquete for digital nomads, professionals and families looking for nature, cool weather and a quieter pace of life.'
            : 'Alquileres mensuales en Boquete para nómadas digitales, profesionales y familias que buscan naturaleza, clima fresco y una vida más tranquila.' }}
        </p>
        <div class="hero-actions">
          <NuxtLink :to="localePath('/propiedades')" class="btn hero-primary">
            {{ lang === 'en' ? 'Explore properties' : 'Explorar propiedades' }}
            <Icon name="arrow-right" :size="18" />
          </NuxtLink>
          <a href="#zonas" class="hero-secondary">{{ lang === 'en' ? 'Discover the areas' : 'Descubrir las zonas' }}</a>
        </div>
      </div>

      <div class="hero-turns" :class="{ 'is-paused': !playing }" role="group" :aria-label="lang === 'en' ? 'Cover photos' : 'Fotos de portada'">
        <button
          v-for="(s, i) in slides"
          :key="s.src"
          type="button"
          class="hero-turn"
          :class="{ 'is-current': i === current, 'is-done': i < current }"
          :aria-label="`${lang === 'en' ? 'Photo' : 'Foto'} ${i + 1}: ${lang === 'en' ? s.en : s.es}`"
          :aria-current="i === current || undefined"
          @click="show(i)"
        >
          <span class="hero-track"><span class="hero-fill" @animationend="next" /></span>
        </button>
        <button type="button" class="hero-pause" :aria-label="playing ? (lang === 'en' ? 'Pause photos' : 'Pausar fotos') : (lang === 'en' ? 'Play photos' : 'Reproducir fotos')" @click="playing = !playing">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path :d="playing ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l13 8-13 8z'" />
          </svg>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.home-hero {
  position: relative;
  /* Runs up under the header, which is clear while it lies over the photo. */
  margin-top: calc(var(--header-h) * -1);
  min-height: max(620px, 100svh);
  display: flex;
  align-items: flex-end;
  overflow: hidden;
  background: var(--color-forest-dark);
}
/* The photo leaving stays whole underneath while the new one fades in on top:
   fading both would let the background darken the change. */
.hero-photo { position: absolute; inset: 0; z-index: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; }
.hero-photo.is-previous { z-index: 1; opacity: 1; }
.hero-photo.is-current { z-index: 2; opacity: 1; }
.hero-photo.is-previous ~ .hero-photo.is-current,
.hero-photo.is-current:has(~ .hero-photo.is-previous) { animation: hero-photo-in .8s ease-in-out; }
@keyframes hero-photo-in { from { opacity: 0; } }
.hero-wash {
  position: absolute;
  inset: 0;
  z-index: 3;
  background: linear-gradient(180deg, rgba(15, 22, 15, .6), transparent 170px),
    linear-gradient(0deg, rgba(15, 22, 15, .78), rgba(15, 22, 15, .3) 55%, rgba(15, 22, 15, .1)),
    linear-gradient(90deg, rgba(18, 28, 19, .5), transparent 65%);
}
.hero-shell {
  position: relative;
  z-index: 4;
  width: 100%;
  max-width: 1240px;
  margin: 0 auto;
  padding-top: calc(var(--header-h) + 40px);
  padding-bottom: 22px;
}
.hero-pane {
  max-width: 690px;
  text-align: left;
  /* The pane fades up with the page instead of popping in with the image. */
  animation: hero-pane-in .6s var(--ease-out-strong) both;
}
.hero-kicker { display: flex; align-items: center; gap: 10px; color: var(--color-gold-pale); font-size: 12px; font-weight: 700; letter-spacing: .15em; text-transform: uppercase; margin-bottom: 22px; }
.hero-kicker span { width: 30px; height: 2px; background: var(--color-gold-light); }
.hero-title {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: var(--text-hero);
  line-height: 1.05;
  letter-spacing: -.025em;
  margin: 0 0 18px;
  color: var(--color-sand);
  text-wrap: balance;
}
.hero-sub {
  font-family: var(--font-body);
  font-size: clamp(16px, 1.6vw, 19px);
  line-height: 1.55;
  max-width: 560px;
  margin: 0;
  color: rgba(245, 242, 233, .88);
  text-wrap: pretty;
}
.hero-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 16px 24px; margin-top: 28px; }
.hero-primary { background: var(--color-sand); color: var(--color-forest-dark); }
.hero-primary:hover { background: var(--color-white); }
.hero-secondary { color: var(--color-cream); font-weight: 700; text-underline-offset: 5px; text-decoration-color: var(--color-gold-light); }
.hero-turns { display: flex; align-items: center; gap: 8px; margin-top: clamp(28px, 5vh, 52px); }
/* A thin line to look at, 44px tall to press. */
.hero-turn { flex: 1; display: grid; align-items: center; height: 44px; padding: 0; border: 0; background: none; cursor: pointer; }
.hero-track { display: block; height: 2px; overflow: hidden; border-radius: 2px; background: rgba(245, 242, 233, .35); transition: background-color .2s ease; }
.hero-fill { display: block; height: 100%; background: var(--color-sand); transform: scaleX(0); transform-origin: left; }
.hero-turn.is-current .hero-track { background: rgba(245, 242, 233, .65); }
.hero-turn.is-done .hero-fill { transform: none; }
.hero-turn.is-current .hero-fill { animation: hero-turn 6s linear forwards; }
.is-paused .hero-turn.is-current .hero-fill { animation-play-state: paused; }
@keyframes hero-turn { to { transform: none; } }
.hero-pause { flex: none; display: grid; place-items: center; width: 44px; height: 44px; margin-right: -14px; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--color-sand); cursor: pointer; }
.hero-pause:focus-visible { border-radius: 50%; }
@media (hover: hover) and (pointer: fine) { .hero-turn:hover .hero-track { background: rgba(245, 242, 233, .65); } }
@keyframes hero-pane-in {
  from { opacity: 0; transform: translateY(12px) scale(.98); }
  to { opacity: 1; transform: none; }
}
@media (max-width: 560px) {
  .hero-actions { align-items: flex-start; flex-direction: column; }
}
@media (prefers-reduced-motion: reduce) {
  .hero-pane { animation: hero-pane-fade .3s ease both; }
  .hero-photo { animation: none !important; }
  @keyframes hero-pane-fade { from { opacity: 0; } to { opacity: 1; } }
}
</style>
