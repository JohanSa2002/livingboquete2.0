<script setup lang="ts">
import type { ListingSummary as Listing } from '#shared/types/content'
import { formatListingPrice, kindMeta, listingFacts, listingTypeLabel } from '#shared/utils/listings'

// One listing, in two shapes: a row in a list (`list`) and the floating preview
// over the map (`preview`, adds the calls to action). Either way the whole card
// opens the listing's page. In the explorer, `mappable` adds a button that
// shows it on the map.
const props = withDefaults(defineProps<{ listing: Listing; active?: boolean; variant?: 'list' | 'preview'; mappable?: boolean }>(), { variant: 'list' })
const emit = defineEmits<{ select: []; hover: [on: boolean]; close: [] }>()

const { lang, localePath, t } = useLocale()
const l = computed(() => props.listing)
const meta = computed(() => kindMeta(l.value.kind))
const facts = computed(() => listingFacts(l.value, lang.value))

// The amount leads the card; "/mes" follows smaller. Land drops the size that
// formatListingPrice adds, since the facts line already opens with it.
const price = computed(() => {
  const [amount, unit] = formatListingPrice({ ...l.value, sqmLot: 0 }, lang.value).split('/')
  return { amount, unit }
})

// "$850/mes" already says it's a rental, so those only name the home.
const typeLabel = computed(() => {
  const label = listingTypeLabel(l.value, lang.value)
  return l.value.kind === 'rent' ? label.replace(/ (en alquiler|for rent)$/, '') : label
})

const waHref = computed(() => {
  const digits = (l.value.contact?.phone ?? '').replace(/\D/g, '')
  const msg = lang.value === 'en'
    ? `Hi! I'm interested in "${t(l.value.name)}" (${l.value.id}). Could we schedule a visit?`
    : `¡Hola! Me interesa "${t(l.value.name)}" (${l.value.id}). ¿Podemos agendar una visita?`
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(msg)}` : ''
})
</script>

<template>
  <article
    data-no-reveal
    class="lcard"
    :class="[`lcard--${variant}`, { 'is-active': active }]"
    :style="`--kc:${meta.color}`"
    @mouseenter="emit('hover', true)"
    @mouseleave="emit('hover', false)"
    @focusin="emit('hover', true)"
    @focusout="emit('hover', false)"
  >
    <div class="lcard-media">
      <NuxtImg
        v-if="hasPhoto(l.img)"
        :src="l.img"
        :width="variant === 'preview' ? 320 : 280"
        :height="variant === 'preview' ? 220 : 200"
        densities="x1 x2"
        :alt="t(l.name)"
        class="lcard-img"
        loading="lazy"
      />
      <BlogPostArt v-else :seed="l.id" :color="meta.color" class="lcard-img" />
    </div>

    <div class="lcard-body">
      <div class="lcard-top">
        <span class="lcard-price num">{{ price.amount }}<small v-if="price.unit">/{{ price.unit }}</small></span>
        <span v-if="l.verified" class="lcard-verified" :title="lang === 'en' ? 'Verified in person' : 'Verificada en persona'">
          <Icon name="check" :size="14" />{{ lang === 'en' ? 'Verified' : 'Verificada' }}
        </span>
      </div>
      <h3 class="lcard-name"><NuxtLink :to="localePath(`/propiedades/${l.id}`)">{{ t(l.name) }}</NuxtLink></h3>
      <p class="lcard-loc"><Icon name="location" :size="14" />{{ t(l.loc) }}</p>
      <p class="lcard-facts">{{ facts.map(f => f.replaceAll(' ', '\u00A0')).join(' · ') }}</p>
      <p v-if="l.kind !== 'rent' && l.title === 'derechos'" class="lcard-warn">
        <Icon name="alert" :size="14" />{{ lang === 'en' ? 'Possession rights (not titled)' : 'Derechos posesorios (sin título)' }}
      </p>
      <div v-if="variant === 'list'" class="lcard-foot">
        <span class="lcard-type"><span class="lcard-dot" /><span>{{ typeLabel }}</span></span>
        <button
          v-if="mappable"
          type="button"
          class="lcard-map"
          :aria-pressed="active"
          :aria-label="lang === 'en' ? `Show ${t(l.name)} on the map` : `Ver ${t(l.name)} en el mapa`"
          @click="emit('select')"
        >
          <Icon name="location" :size="15" /><span>{{ lang === 'en' ? 'Map' : 'Mapa' }}</span>
        </button>
      </div>

      <div v-if="variant === 'preview'" class="lcard-actions">
        <NuxtLink :to="localePath(`/propiedades/${l.id}`)" class="lcard-cta">
          {{ lang === 'en' ? 'View details' : 'Ver detalles' }}
          <Icon name="arrow-right" :size="15" />
        </NuxtLink>
        <a v-if="waHref" :href="waHref" target="_blank" rel="noopener" class="lcard-cta lcard-cta--ghost" :aria-label="`WhatsApp — ${t(l.name)}`">
          <Icon name="chat" :size="15" />
          WhatsApp
        </a>
      </div>
    </div>

    <button
      v-if="variant === 'preview'"
      type="button"
      class="lcard-close"
      :aria-label="lang === 'en' ? 'Close' : 'Cerrar'"
      @click="emit('close')"
    >
      <Icon name="close" :size="18" />
    </button>
  </article>
</template>

<style scoped>
.lcard {
  position: relative;
  display: grid;
  grid-template-columns: 148px minmax(0, 1fr);
  gap: 16px;
  padding: 10px;
  border-radius: 16px;
  background: var(--color-white);
  border: 1px solid var(--color-border);
  transition: border-color .15s ease, box-shadow .15s ease;
}
.lcard.is-active { border-color: var(--kc); box-shadow: 0 0 0 1px var(--kc); }
.lcard:has(a:focus-visible) { box-shadow: var(--shadow-focus); }

.lcard-media {
  position: relative;
  min-height: 148px;
  border-radius: 10px;
  overflow: hidden;
  background: var(--color-sand-deep);
}
.lcard-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }

.lcard-body { display: flex; flex-direction: column; min-width: 0; padding: 4px 4px 2px 0; }
.lcard-top { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 4px; }
.lcard-price { font-family: var(--font-display); font-weight: 800; font-size: 21px; line-height: 1.15; letter-spacing: -.01em; color: var(--color-ink); }
.lcard-price small { font-size: 14px; font-weight: 600; letter-spacing: 0; color: var(--color-ink-soft); }
.lcard-verified { display: inline-flex; align-items: center; gap: 3px; font-size: 13px; font-weight: 600; color: var(--color-forest); white-space: nowrap; }
.lcard-name { margin: 0 0 4px; font-family: var(--font-display); font-weight: 700; font-size: 16px; line-height: 1.25; color: var(--color-ink); text-wrap: balance; }
.lcard-name a { color: inherit; text-decoration: none; }
/* The link covers the whole card; buttons inside it sit above. */
.lcard-name a::after { content: ''; position: absolute; inset: 0; border-radius: 16px; }
.lcard-name a:focus-visible { box-shadow: none; }
.lcard-loc { display: flex; align-items: center; gap: 4px; margin: 0 0 6px; font-size: 13.5px; color: var(--color-ink-soft); }
.lcard-facts { margin: 0 0 8px; font-size: 14px; line-height: 1.4; color: var(--color-ink-mid); }
.lcard-warn { display: flex; align-items: center; gap: 4px; margin: 0 0 8px; font-size: 13px; font-weight: 600; color: var(--color-terracotta); }

.lcard-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: auto; min-height: 32px; }
.lcard-type { min-width: 0; display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; white-space: nowrap; color: var(--color-ink-soft); }
.lcard-type span:last-child { overflow: hidden; text-overflow: ellipsis; }
.lcard-dot { flex: none; width: 9px; height: 9px; border-radius: 50%; background: var(--kc); }
.lcard-map {
  position: relative; z-index: 1;
  display: inline-flex; align-items: center; gap: 4px; flex: none;
  min-height: 32px; padding: 0 11px 0 8px;
  border: 1px solid var(--color-border); border-radius: 999px;
  background: var(--color-white); color: var(--color-ink);
  font: inherit; font-size: 13px; font-weight: 700; cursor: pointer;
  transition: transform .14s var(--ease-out);
}
/* A 44px target without a 44px button. */
.lcard-map::after { content: ''; position: absolute; inset: -6px; }
.lcard-map[aria-pressed='true'] { background: var(--kc); border-color: var(--kc); color: var(--color-white); }
.lcard-map:active { transform: scale(.96); }

/* --- Preview over the map --- */
.lcard--preview { grid-template-columns: 132px minmax(0, 1fr); box-shadow: 0 8px 24px -8px rgba(37, 29, 20, .35); border-color: transparent; }
.lcard--preview .lcard-top { padding-right: 38px; }
.lcard-actions { position: relative; z-index: 1; display: flex; flex-wrap: wrap; gap: 8px; margin-top: auto; }
.lcard-cta {
  display: inline-flex; align-items: center; gap: 6px;
  min-height: 40px; padding: 0 14px;
  border-radius: 999px;
  background: var(--kc); color: var(--color-white);
  font-weight: 700; font-size: 13.5px; text-decoration: none;
  transition: transform .15s var(--ease-out);
}
.lcard-cta--ghost { background: transparent; color: var(--kc); box-shadow: inset 0 0 0 1.5px var(--kc); }
.lcard-cta:active { transform: scale(.97); }
.lcard-cta:focus-visible { box-shadow: var(--shadow-focus); border-radius: 999px; }
.lcard-close {
  position: absolute; top: 6px; right: 6px; z-index: 1;
  display: grid; place-items: center; width: 40px; height: 40px;
  border: none; border-radius: 50%;
  background: var(--color-sand); color: var(--color-ink); cursor: pointer;
}

@media (hover: hover) and (pointer: fine) {
  .lcard:hover { border-color: var(--kc); }
  .lcard--list:hover { box-shadow: var(--shadow-md); }
  .lcard-map:hover { border-color: var(--color-ink); }
  .lcard-cta:hover { filter: brightness(1.12); }
}
@media (max-width: 420px) {
  .lcard { grid-template-columns: 116px minmax(0, 1fr); gap: 12px; }
  .lcard--preview { grid-template-columns: 104px minmax(0, 1fr); }
  /* Icon only: next to "Apartamento en venta" the word didn't fit. */
  .lcard-map { width: 38px; min-height: 38px; padding: 0; justify-content: center; }
  .lcard-map span { display: none; }
}
@media (prefers-reduced-motion: reduce) { .lcard, .lcard-map, .lcard-cta { transition: none; } }
</style>
