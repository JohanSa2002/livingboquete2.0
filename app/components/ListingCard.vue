<script setup lang="ts">
import type { ListingSummary as Listing } from '#shared/types/content'
import type { IconName } from '~/components/Icon.vue'
import { formatListingPrice, kindMeta, listingFacts, listingTypeLabel } from '#shared/utils/listings'

// One listing in three shapes: photo on top (`list`), and the small card that a
// selected listing gets over the map: beside its marker (`popup`) or in the
// phone panel (`panel`). The whole card opens the listing's page. In the
// explorer, `mappable` adds a button that shows it on the map.
const props = withDefaults(defineProps<{ listing: Listing; active?: boolean; highlighted?: boolean; variant?: 'list' | 'popup' | 'panel'; mappable?: boolean }>(), { variant: 'list' })
const emit = defineEmits<{ select: []; hover: [on: boolean]; close: [] }>()

const { lang, localePath, t } = useLocale()
const en = computed(() => lang.value === 'en')
const l = computed(() => props.listing)
const meta = computed(() => kindMeta(l.value.kind))
const href = computed(() => localePath(`/propiedades/${l.value.id}`))
const waHref = computed(() => (props.variant === 'list' ? '' : listingWhatsApp(l.value, lang.value)))

const tag = computed(() => ({ rent: en.value ? 'Rent' : 'Alquiler', sale: en.value ? 'Sale' : 'Venta', land: en.value ? 'Land for sale' : 'Terreno en venta' })[l.value.kind])
// Land drops the size that formatListingPrice adds: the facts open with it.
const price = computed(() => {
  const [amount, unit] = formatListingPrice({ ...l.value, sqmLot: 0 }, lang.value).split('/')
  return { amount, unit }
})
const FACT_ICONS: IconName[] = ['bed', 'bath', 'area']
const facts = computed(() => {
  const list = listingFacts(l.value, lang.value).slice(0, 3)
  return list.map((text, i) => ({ text, icon: l.value.kind === 'land' ? (i ? null : 'land' as const) : FACT_ICONS[i]! }))
})

// The photo's box breathes until it arrives; if it never does, the drawing
// used for listings without photos takes its place.
const img = ref<{ $el: HTMLImageElement } | null>(null)
const loaded = ref(false)
const failed = ref(false)
onMounted(() => {
  const el = img.value?.$el
  if (!el?.complete) return
  if (el.naturalWidth) loaded.value = true
  else if (el.currentSrc) failed.value = true
})
watch(() => l.value.img, () => { loaded.value = failed.value = false })
</script>

<template>
  <article
    data-no-reveal
    class="lcard"
    :class="[`lcard--${variant}`, { 'is-active': active, 'is-lit': highlighted }]"
    :style="`--kc:${meta.color}`"
    @mouseenter="emit('hover', true)"
    @mouseleave="emit('hover', false)"
    @focusin="emit('hover', true)"
    @focusout="emit('hover', false)"
  >
    <div class="lcard-media">
      <template v-if="hasPhoto(l.img) && !failed">
        <span v-if="!loaded" class="skeleton lcard-wait" />
        <NuxtImg
          ref="img"
          :src="l.img"
          :width="variant === 'list' ? 420 : 320"
          :height="variant === 'list' ? 315 : 240"
          densities="x1 x2"
          :alt="`${listingTypeLabel(l, lang)}: ${t(l.name)}`"
          class="lcard-img"
          loading="lazy"
          @load="loaded = true"
          @error="failed = true"
        />
      </template>
      <BlogPostArt v-else :seed="l.id" :color="meta.color" class="lcard-img" />
      <span v-if="variant !== 'panel'" class="lcard-tag"><span class="lcard-dot" />{{ tag }}</span>
    </div>

    <div class="lcard-body">
      <div class="lcard-top">
        <span class="lcard-price num">{{ price.amount }}<small v-if="price.unit">/{{ price.unit }}</small></span>
        <span v-if="l.verified" class="lcard-verified" :title="en ? 'Verified in person' : 'Verificada en persona'">
          <Icon name="verified" :size="17" /><span :class="{ 'sr-only': variant !== 'list' }">{{ en ? 'Verified' : 'Verificada' }}</span>
        </span>
      </div>
      <h3 class="lcard-name"><NuxtLink :to="href">{{ t(l.name) }}</NuxtLink></h3>
      <p class="lcard-loc"><Icon name="location" :size="15" />{{ t(l.loc) }}</p>
      <ul class="lcard-facts">
        <li v-for="f in facts" :key="f.text"><Icon v-if="f.icon" :name="f.icon" :size="16" />{{ f.text }}</li>
      </ul>
      <p v-if="variant === 'list' && l.kind !== 'rent' && l.title === 'derechos'" class="lcard-warn">
        <Icon name="alert" :size="14" />{{ en ? 'Possession rights (not titled)' : 'Derechos posesorios (sin título)' }}
      </p>
      <div class="lcard-foot">
        <span v-if="variant === 'list'" class="lcard-go" aria-hidden="true">{{ en ? 'View property' : 'Ver propiedad' }}<Icon name="arrow-right" :size="16" /></span>
        <NuxtLink v-else :to="href" class="lcard-cta">{{ en ? 'View details' : 'Ver detalles' }}</NuxtLink>
        <a v-if="waHref" :href="waHref" target="_blank" rel="noopener" class="lcard-round" :aria-label="`WhatsApp — ${t(l.name)}`"><Icon name="chat" :size="19" /></a>
        <button
          v-if="mappable"
          type="button"
          class="lcard-round lcard-map"
          :aria-pressed="active"
          :aria-label="en ? `Show ${t(l.name)} on the map` : `Ver ${t(l.name)} en el mapa`"
          :title="en ? 'Show on the map' : 'Ver en el mapa'"
          @click="emit('select')"
        >
          <Icon name="location" :size="19" />
        </button>
      </div>
    </div>

    <FavoriteButton :id="l.id" :name="t(l.name)" class="lcard-fav" />
    <button v-if="variant !== 'list'" type="button" class="lcard-close" :aria-label="en ? 'Close' : 'Cerrar'" @click="emit('close')">
      <Icon name="close" :size="18" />
    </button>
  </article>
</template>

<style scoped>
.lcard {
  position: relative;
  display: flex;
  flex-direction: column;
  border-radius: 18px;
  background: var(--color-white);
  box-shadow: 0 1px 2px rgba(41, 40, 32, .05), 0 6px 18px -14px rgba(41, 40, 32, .25);
  transition: box-shadow .25s ease, transform .25s var(--ease-out);
}
.lcard.is-active { box-shadow: 0 0 0 2px var(--color-forest), 0 14px 30px -18px rgba(41, 40, 32, .4); }
.lcard:has(.lcard-name a:focus-visible) { box-shadow: 0 0 0 3px var(--color-forest); }

.lcard-media { position: relative; flex: none; aspect-ratio: 4 / 3; border-radius: 18px 18px 0 0; overflow: hidden; background: var(--color-sand-deep); }
.lcard-img, .lcard-wait { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 0; }
.lcard-img { object-fit: cover; }
img.lcard-img { transition: transform .5s var(--ease-out); }
.lcard-tag {
  position: absolute; left: 12px; top: 12px; display: inline-flex; align-items: center; gap: 6px;
  min-height: 28px; padding: 0 11px; border-radius: 999px; background: rgba(255, 255, 255, .94); color: var(--color-ink);
  font-size: 12.5px; font-weight: 600;
}
.lcard-dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--kc); }

.lcard-body { flex: 1; display: flex; flex-direction: column; min-width: 0; padding: 16px 18px 14px; }
.lcard-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.lcard-price { font-family: var(--font-display); font-weight: 700; font-size: 25px; line-height: 1.15; letter-spacing: -.02em; color: var(--color-ink); white-space: nowrap; }
.lcard-price small { font-size: 14px; font-weight: 500; letter-spacing: 0; color: var(--color-muted); }
.lcard-verified { display: inline-flex; align-items: center; gap: 4px; font-size: 13px; font-weight: 600; color: var(--color-forest); white-space: nowrap; }
.lcard-name { margin: 7px 0 4px; font-family: var(--font-display); font-weight: 600; font-size: 16.5px; line-height: 1.3; color: var(--color-ink); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.lcard-name a { color: inherit; text-decoration: none; }
/* The link covers the whole card; buttons inside it sit above. */
.lcard-name a::after { content: ''; position: absolute; inset: 0; border-radius: 18px; }
.lcard-name a:focus-visible { box-shadow: none; }
.lcard-loc { display: flex; align-items: center; gap: 5px; margin: 0; font-size: 14px; color: var(--color-muted); }
.lcard-loc svg { flex: none; }
.lcard-facts { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 12px 0 0; padding: 0; list-style: none; font-size: 14px; color: var(--color-ink-mid); }
.lcard-facts li { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.lcard-facts svg { color: var(--color-forest); }
.lcard-warn { display: flex; align-items: center; gap: 5px; margin: 10px 0 0; font-size: 13px; font-weight: 500; color: var(--color-coffee); }

.lcard-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: auto; padding-top: 10px; }
.lcard-go { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 600; color: var(--color-forest); }
.lcard-go svg { transition: transform .2s var(--ease-out); }
.lcard-round {
  position: relative; z-index: 1; display: grid; place-items: center; flex: none; width: 44px; height: 44px; padding: 0;
  border: 0; border-radius: 50%; background: var(--color-sand); color: var(--color-forest); cursor: pointer;
  transition: background-color .15s ease, color .15s ease, transform .15s var(--ease-out);
}
.lcard-round:active, .lcard-close:active { transform: scale(.94); }
.lcard-round:focus-visible, .lcard-close:focus-visible { border-radius: 50%; }
.lcard-map { margin-right: -4px; }
.lcard-map[aria-pressed='true'] { background: var(--color-forest); color: var(--color-white); }
.lcard-fav { position: absolute; top: 10px; right: 10px; z-index: 1; }
.lcard-cta {
  position: relative; z-index: 1; flex: 1; display: grid; place-items: center; min-height: 44px; padding: 0 14px; border-radius: 14px;
  background: var(--color-forest); color: var(--color-white); font-size: 14px; font-weight: 600; text-decoration: none; white-space: nowrap;
  transition: background-color .15s ease, transform .15s var(--ease-out);
}
.lcard-cta:active { transform: scale(.98); }
.lcard-cta:focus-visible { border-radius: 14px; }
.lcard-close {
  position: absolute; z-index: 1; display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%;
  background: rgba(255, 255, 255, .94); color: var(--color-ink); cursor: pointer; transition: transform .15s var(--ease-out);
}

/* --- Beside its marker --- */
.lcard--popup { box-shadow: var(--shadow-lg); }
.lcard--popup .lcard-media { aspect-ratio: auto; height: 142px; }
.lcard--popup .lcard-body { padding: 13px 14px 14px; }
.lcard--popup .lcard-price { font-size: 20px; }
.lcard--popup .lcard-name { font-size: 15px; -webkit-line-clamp: 1; margin: 4px 0 2px; }
.lcard--popup .lcard-facts { margin-top: 8px; gap: 4px 11px; font-size: 13px; }
.lcard--popup .lcard-fav { right: 60px; }
.lcard--popup .lcard-close { top: 10px; right: 10px; }

/* --- Phone panel --- */
.lcard--panel { flex-direction: row; box-shadow: none; }
.lcard--panel .lcard-media { width: 34%; aspect-ratio: auto; border-radius: 14px; }
.lcard--panel .lcard-body { padding: 2px 0 0 14px; }
.lcard--panel .lcard-top { padding-right: 46px; justify-content: flex-start; }
.lcard--panel .lcard-price { font-size: 21px; }
.lcard--panel .lcard-name { font-size: 15.5px; }
.lcard--panel .lcard-facts { margin-top: 8px; gap: 3px 12px; font-size: 13.5px; }
.lcard--panel .lcard-fav { top: 6px; right: auto; left: 6px; }
.lcard--panel .lcard-close { top: -8px; right: -6px; background: var(--color-sand); }

@media (hover: hover) and (pointer: fine) {
  .lcard--list:not(.is-active):hover, .lcard--list.is-lit:not(.is-active) { transform: translateY(-3px); box-shadow: 0 20px 36px -22px rgba(41, 40, 32, .42), 0 0 0 1px var(--color-border); }
  .lcard--list:hover img.lcard-img { transform: scale(1.025); }
  .lcard--list:hover .lcard-go svg { transform: translateX(3px); }
  .lcard-round:not([aria-pressed='true']):hover { background: var(--color-sage); }
  .lcard-cta:hover { background: var(--color-forest-dark); }
}
@media (prefers-reduced-motion: reduce) {
  .lcard, img.lcard-img, .lcard-round, .lcard-cta, .lcard-close, .lcard-go svg { transition: none; }
  .lcard--list:hover, .lcard--list.is-lit { transform: none !important; }
}
</style>
