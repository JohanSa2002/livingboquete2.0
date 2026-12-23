<script setup lang="ts">
import type { ListingSummary as Listing } from '#shared/types/content'
import { formatListingPrice, kindMeta, listingFacts, listingTypeLabel } from '#shared/utils/listings'

// One listing, in two shapes: photo on top (`list`) and the floating preview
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
        :width="variant === 'preview' ? 320 : 420"
        :height="variant === 'preview' ? 340 : 315"
        densities="x1 x2"
        :alt="t(l.name)"
        class="lcard-img"
        loading="lazy"
      />
      <BlogPostArt v-else :seed="l.id" :color="meta.color" class="lcard-img" />
      <span v-if="variant === 'list'" class="lcard-type"><span class="lcard-dot" />{{ typeLabel }}</span>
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
      v-if="mappable"
      type="button"
      class="lcard-map"
      :aria-pressed="active"
      :aria-label="lang === 'en' ? `Show ${t(l.name)} on the map` : `Ver ${t(l.name)} en el mapa`"
      :title="lang === 'en' ? 'Show on the map' : 'Ver en el mapa'"
      @click="emit('select')"
    >
      <Icon name="location" :size="19" />
    </button>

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
  display: flex;
  flex-direction: column;
  border-radius: 20px;
  background: var(--color-white);
  box-shadow: 0 1px 2px rgba(37, 29, 20, .08), 0 0 0 1px var(--color-border-soft);
  transition: box-shadow .2s ease;
}
.lcard.is-active { box-shadow: 0 0 0 2.5px var(--kc); }
.lcard:has(.lcard-name a:focus-visible) { box-shadow: 0 0 0 3px var(--color-forest); }

.lcard-media {
  position: relative;
  aspect-ratio: 4 / 3;
  border-radius: 20px 20px 0 0;
  overflow: hidden;
  background: var(--color-sand-deep);
}
.lcard-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
img.lcard-img { transition: transform .35s var(--ease-out); }

.lcard-body { display: flex; flex-direction: column; min-width: 0; padding: 16px 18px 18px; }
.lcard-top { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 8px; margin-bottom: 6px; }
.lcard-price { font-family: var(--font-display); font-weight: 800; font-size: 25px; line-height: 1.1; letter-spacing: -.02em; color: var(--color-ink); }
.lcard-price small { font-size: 14px; font-weight: 600; letter-spacing: 0; color: var(--color-ink-soft); }
.lcard-verified { display: inline-flex; align-items: center; gap: 3px; font-size: 13px; font-weight: 600; color: var(--color-forest); white-space: nowrap; }
.lcard-name { margin: 0 0 4px; font-family: var(--font-display); font-weight: 700; font-size: 16.5px; line-height: 1.3; color: var(--color-ink); text-wrap: balance; }
.lcard-name a { color: inherit; text-decoration: none; }
/* The link covers the whole card; buttons inside it sit above. */
.lcard-name a::after { content: ''; position: absolute; inset: 0; border-radius: 20px; }
.lcard-name a:focus-visible { box-shadow: none; }
.lcard-loc { display: flex; align-items: center; gap: 4px; margin: 0 0 6px; font-size: 13.5px; color: var(--color-ink-soft); }
.lcard-facts { margin: 4px 0 0; padding-top: 10px; border-top: 1px solid var(--color-border-soft); font-size: 14px; line-height: 1.4; color: var(--color-ink-mid); }
.lcard-warn { display: flex; align-items: center; gap: 4px; margin: 8px 0 0; font-size: 13px; font-weight: 600; color: var(--color-terracotta); }

.lcard-type {
  position: absolute; left: 12px; bottom: 12px;
  display: inline-flex; align-items: center; gap: 6px;
  min-height: 28px; padding: 0 11px; border-radius: 999px;
  background: var(--color-white); color: var(--color-ink);
  font-size: 13px; font-weight: 700;
}
.lcard-dot { flex: none; width: 9px; height: 9px; border-radius: 50%; background: var(--kc); }
.lcard-map {
  position: absolute; top: 12px; right: 12px; z-index: 1;
  display: grid; place-items: center; width: 44px; height: 44px;
  border: 0; border-radius: 50%;
  background: var(--color-white); color: var(--color-ink);
  box-shadow: 0 2px 8px rgba(37, 29, 20, .25);
  cursor: pointer;
  transition: transform .14s var(--ease-out);
}
.lcard-map[aria-pressed='true'] { background: var(--kc); color: var(--color-white); }
.lcard-map:active { transform: scale(.94); }

/* --- Preview over the map --- */
.lcard--preview { display: grid; grid-template-columns: 148px minmax(0, 1fr); box-shadow: 0 12px 32px -10px rgba(37, 29, 20, .45); }
.lcard--preview .lcard-media { aspect-ratio: auto; border-radius: 20px 0 0 20px; }
.lcard--preview .lcard-body { padding: 16px; }
.lcard--preview .lcard-price { font-size: 22px; }
.lcard--preview .lcard-top { padding-right: 38px; }
.lcard-actions { position: relative; z-index: 1; display: flex; flex-wrap: wrap; gap: 8px; margin-top: auto; padding-top: 12px; }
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
  .lcard--list:not(.is-active):hover { box-shadow: 0 18px 36px -18px rgba(37, 29, 20, .45), 0 0 0 1px var(--color-border); }
  .lcard--list:hover img.lcard-img { transform: scale(1.035); }
  .lcard-cta:hover { filter: brightness(1.12); }
}
@media (max-width: 420px) {
  .lcard--preview { grid-template-columns: 104px minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) { .lcard, img.lcard-img, .lcard-map, .lcard-cta { transition: none; } }
</style>
