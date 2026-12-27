<script setup lang="ts">
import type { IconName } from '~/components/Icon.vue'

// "Living in Boquete": four wide rows whose photo comes up behind the text
// under the pointer. Touch screens have no hover, so there the photo is always
// on. Figures come from ZONES and COST_BASICS in shared/utils/constants.
//
// A row can also carry a `video` (a short, small, silent clip in /public). It is
// only downloaded once the pointer is on its row, and never on touch screens or
// for visitors who asked for less motion; the photo stays underneath meanwhile.
interface Row {
  icon: IconName
  img: string
  /** Which height of the photo the strip shows. */
  focus: string
  video?: string
  h: { es: string; en: string }
  p: { es: string; en: string }
}

const { lang } = useLocale()

const ROWS: Row[] = [
  {
    icon: 'mountain',
    img: '/lifestyle/vista-al-volcan.webp',
    focus: '36%',
    h: { es: 'Clima fresco todo el año', en: 'Cool weather all year' },
    p: {
      es: 'Entre 12 y 27 °C según la altitud de la zona. Aquí no hace falta aire acondicionado.',
      en: 'Between 12 and 27 °C depending on how high the area sits. No air conditioning needed here.',
    },
  },
  {
    icon: 'paw',
    img: '/lifestyle/casa-perro.webp',
    focus: '82%',
    h: { es: 'Naturaleza al abrir la puerta', en: 'Nature right outside the door' },
    p: {
      es: 'Jardines, fincas de café y senderos de montaña, con el volcán Barú de fondo.',
      en: 'Gardens, coffee farms and mountain trails, with Barú volcano as the backdrop.',
    },
  },
  {
    icon: 'wifi',
    img: '/lifestyle/casa-amueblada.webp',
    focus: '58%',
    h: { es: 'Internet para trabajar desde casa', en: 'Internet you can work from home on' },
    p: {
      es: 'Fibra de 100 a 300 Mbps en el pueblo. En las fincas baja, así que pregúntanos antes de elegir.',
      en: 'Fibre from 100 to 300 Mbps in town. It is slower out on the farms, so ask us before you choose.',
    },
  },
  {
    icon: 'users',
    img: '/hero-poster.webp',
    focus: '88%',
    h: { es: 'Una comunidad que te recibe', en: 'A community that welcomes you' },
    p: {
      es: 'Vecinos de siempre y gente llegada de fuera. Y nosotros, que vivimos aquí, por WhatsApp.',
      en: 'Lifelong locals and people from abroad. And us, who live here, on WhatsApp.',
    },
  },
]

const active = ref(-1)
let canPlay = false
onMounted(() => {
  canPlay = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches
})
</script>

<template>
  <section class="living pad-sec" aria-labelledby="living-title">
    <div class="living-inner">
      <div class="living-head">
        <div class="eyebrow">{{ lang === 'en' ? 'Living in Boquete' : 'Vivir en Boquete' }}</div>
        <h2 id="living-title" class="stays-h2">
          <template v-if="lang === 'en'">The simple life, <em>with every comfort.</em></template>
          <template v-else>Vida sencilla, <em>con todas las comodidades.</em></template>
        </h2>
      </div>

      <ul class="living-list">
        <li
          v-for="(row, i) in ROWS"
          :key="row.img"
          class="living-row"
          @mouseenter="active = canPlay ? i : -1"
          @mouseleave="active = -1"
        >
          <div class="living-media" aria-hidden="true">
            <NuxtImg
              :src="row.img"
              sizes="xs:100vw sm:100vw md:100vw lg:100vw xl:1240px"
              densities="x1"
              :quality="65"
              alt=""
              loading="lazy"
              decoding="async"
              :style="{ objectPosition: `center ${row.focus}` }"
            />
            <video v-if="row.video && active === i" :src="row.video" autoplay loop muted playsinline />
          </div>
          <span class="living-icon"><Icon :name="row.icon" :size="22" /></span>
          <div class="living-text">
            <h3>{{ lang === 'en' ? row.h.en : row.h.es }}</h3>
            <p>{{ lang === 'en' ? row.p.en : row.p.es }}</p>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.living { padding-top: clamp(64px, 7vw, 104px); padding-bottom: 16px; }
.living-inner { max-width: 1240px; margin: 0 auto; }
.living-head { margin-bottom: 36px; text-align: center; }
.living-head .eyebrow { margin-bottom: 12px; }
.living-list { display: grid; gap: 16px; margin: 0; padding: 0; list-style: none; }

/* Base look: photo on, light text. This is what touch screens get. */
.living-row {
  position: relative; isolation: isolate; overflow: hidden;
  display: flex; align-items: center; gap: 22px;
  min-height: 176px; padding: 28px 32px;
  border-radius: var(--radius-lg);
  background: var(--color-forest-dark); color: var(--color-cream);
}
.living-media { position: absolute; inset: 0; z-index: -1; }
.living-media img, .living-media video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.living-media::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(15, 22, 15, .84), rgba(15, 22, 15, .62) 50%, rgba(15, 22, 15, .22)); }
.living-icon {
  flex: none; display: grid; place-items: center; width: 54px; height: 54px; border-radius: 50%;
  background: rgba(255, 255, 255, .18); color: var(--color-white);
}
.living-text { max-width: 560px; }
.living-text h3 { margin: 0 0 6px; font-family: var(--font-display); font-weight: 700; font-size: clamp(19px, 1.8vw, 23px); line-height: 1.2; letter-spacing: -.015em; color: inherit; }
.living-text p { margin: 0; font-size: 15.5px; line-height: 1.55; }

/* With a pointer the rows rest as plain cards and the photo comes up on hover. */
@media (hover: hover) and (pointer: fine) {
  .living-row {
    min-height: 148px;
    background: var(--color-white); color: var(--color-ink);
    box-shadow: inset 0 0 0 1px var(--color-border);
    transition: transform .3s var(--ease-out), box-shadow .3s ease, color .3s ease;
  }
  .living-media { opacity: 0; transition: opacity .5s ease; }
  .living-media img { transform: scale(1.04); transition: transform .9s var(--ease-out); }
  .living-icon { background: var(--color-sage); color: var(--color-forest); transition: background-color .3s ease, color .3s ease; }
  .living-text p { color: var(--color-ink-soft); transition: color .3s ease; }

  .living-row:hover { color: var(--color-cream); transform: translateY(-4px); box-shadow: 0 24px 44px -26px rgba(41, 40, 32, .6); }
  .living-row:hover .living-media { opacity: 1; }
  .living-row:hover .living-media img { transform: none; }
  .living-row:hover .living-icon { background: rgba(255, 255, 255, .18); color: var(--color-white); }
  .living-row:hover .living-text p { color: inherit; }
}
@media (max-width: 560px) {
  .living-row { flex-direction: column; align-items: flex-start; justify-content: flex-end; gap: 14px; min-height: 230px; padding: 22px; }
  .living-media::after { background: linear-gradient(0deg, rgba(15, 22, 15, .88), rgba(15, 22, 15, .5) 60%, rgba(15, 22, 15, .2)); }
}
@media (prefers-reduced-motion: reduce) {
  .living-row, .living-media img { transform: none !important; transition: none; }
}
</style>
