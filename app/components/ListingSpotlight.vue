<script setup lang="ts">
import type { Listing, ListingSummary } from '#shared/types/content'
import type { IconName } from '~/components/Icon.vue'
import { formatListingPrice, kindMeta, listingFacts, listingTypeLabel } from '#shared/utils/listings'

// The listing picked on the map, in full on top of the results (desktop): its
// photos, facts, price and contact without leaving the map.
const props = defineProps<{ listing: ListingSummary }>()
const emit = defineEmits<{ close: [] }>()
const { lang, localePath, t } = useLocale()
const en = computed(() => lang.value === 'en')
const l = computed(() => props.listing)
const color = computed(() => kindMeta(l.value.kind).color)
const href = computed(() => localePath(`/propiedades/${l.value.id}`))
const waHref = computed(() => listingWhatsApp(l.value, lang.value))
const price = computed(() => formatListingPrice({ ...l.value, sqmLot: 0 }, lang.value).split('/'))

// Homes read faster as icon + figure; land has no such icons.
const homeFacts = computed(() => {
  const x = l.value
  if (x.kind === 'land') return null
  const list: { icon: IconName; value: string; label: string }[] = [
    { icon: 'bed', value: String(x.beds), label: en.value ? 'bedrooms' : 'recámaras' },
    { icon: 'bath', value: String(x.baths), label: en.value ? 'bathrooms' : 'baños' },
  ]
  if (x.parking) list.push({ icon: 'car', value: String(x.parking), label: en.value ? 'parking spaces' : 'estacionamientos' })
  if (x.sqmBuilt) list.push({ icon: 'ruler', value: `${x.sqmBuilt} m²`, label: en.value ? 'built' : 'de construcción' })
  return list
})

// Lists only carry the main photo; the rest arrive once a listing is picked.
// If that fails the main one is still there.
const extra = ref<string[]>([])
const index = ref(0)
const strip = ref<HTMLElement | null>(null)
const photos = computed(() => [...new Set([l.value.img, ...extra.value])].filter(hasPhoto).slice(0, 6))
async function loadPhotos() {
  const id = l.value.id
  extra.value = []
  index.value = 0
  if (strip.value) strip.value.scrollLeft = 0
  try {
    const full = await $fetch<Listing>('/api/public/listings', { query: { id } })
    if (id === l.value.id) extra.value = full?.images ?? []
  }
  catch { /* keep the main photo */ }
}
onMounted(loadPhotos)
watch(() => l.value.id, loadPhotos)
function onScroll() {
  const el = strip.value
  if (el) index.value = Math.round(el.scrollLeft / el.clientWidth)
}
function goTo(i: number) {
  strip.value?.scrollTo({ left: i * strip.value.clientWidth })
}
</script>

<template>
  <article class="spot" :style="`--kc:${color}`" :aria-label="t(l.name)" data-no-reveal>
    <div class="spot-media">
      <div v-if="photos.length" ref="strip" class="spot-strip" @scroll.passive="onScroll">
        <NuxtLink v-for="(src, i) in photos" :key="src" :to="href" class="spot-photo" tabindex="-1">
          <NuxtImg :src="src" :width="480" :height="420" densities="x1 x2" :alt="`${t(l.name)} (${i + 1})`" :loading="i ? 'lazy' : 'eager'" />
        </NuxtLink>
      </div>
      <BlogPostArt v-else :seed="l.id" :color="color" />
      <div v-if="photos.length > 1" class="spot-dots">
        <button
          v-for="(src, i) in photos"
          :key="src"
          type="button"
          :aria-label="en ? `Photo ${i + 1}` : `Foto ${i + 1}`"
          :aria-current="i === index"
          @click="goTo(i)"
        />
      </div>
    </div>

    <div class="spot-body">
      <p class="spot-kind">
        <span class="spot-dot" />{{ listingTypeLabel(l, lang) }}
        <span v-if="l.verified" class="spot-verified"><Icon name="check" :size="14" />{{ en ? 'Verified' : 'Verificada' }}</span>
      </p>
      <h2 class="spot-name"><NuxtLink :to="href">{{ t(l.name) }}</NuxtLink></h2>
      <p class="spot-loc"><Icon name="location" :size="15" />{{ t(l.loc) }}</p>
      <ul v-if="homeFacts" class="spot-facts">
        <li v-for="f in homeFacts" :key="f.icon" :title="`${f.value} ${f.label}`">
          <Icon :name="f.icon" :size="17" aria-hidden="true" />{{ f.value }}<span class="spot-sr">{{ f.label }}</span>
        </li>
      </ul>
      <p v-else class="spot-facts">{{ listingFacts(l, lang).join(' · ') }}</p>
      <p v-if="l.kind !== 'rent' && l.title === 'derechos'" class="spot-warn">
        <Icon name="alert" :size="14" />{{ en ? 'Possession rights (not titled)' : 'Derechos posesorios (sin título)' }}
      </p>
      <p v-if="t(l.short)" class="spot-short">{{ t(l.short) }}</p>
      <p class="spot-price"><strong class="num">{{ price[0] }}</strong><span v-if="price[1]"> /{{ price[1] }}</span></p>
      <div class="spot-actions">
        <NuxtLink :to="href" class="spot-cta">{{ en ? 'View details' : 'Ver detalles' }}<Icon name="arrow-right" :size="16" /></NuxtLink>
        <a v-if="waHref" :href="waHref" target="_blank" rel="noopener" class="spot-wa" :aria-label="`WhatsApp — ${t(l.name)}`"><Icon name="chat" :size="18" /><span>WhatsApp</span></a>
      </div>
    </div>

    <button type="button" class="spot-close" :aria-label="en ? 'Close' : 'Cerrar'" @click="emit('close')"><Icon name="close" :size="18" /></button>
  </article>
</template>

<style scoped>
.spot {
  position: relative;
  container-type: inline-size;
  display: flex;
  border-radius: 24px;
  background: var(--color-white);
  box-shadow: 0 14px 32px -18px rgba(37, 29, 20, .4), 0 0 0 1px var(--color-border-soft);
}
.spot-media { position: relative; flex: 0 0 44%; min-height: 300px; border-radius: 24px; overflow: hidden; background: var(--color-sand-deep); }
.spot-strip { position: absolute; inset: 0; display: flex; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x mandatory; scrollbar-width: none; }
.spot-strip::-webkit-scrollbar { display: none; }
.spot-photo { flex: 0 0 100%; scroll-snap-align: start; }
.spot-photo img { display: block; width: 100%; height: 100%; object-fit: cover; }
.spot-dots { position: absolute; left: 50%; bottom: 8px; display: flex; transform: translateX(-50%); border-radius: 999px; background: rgba(20, 14, 8, .5); }
.spot-dots button { display: grid; place-items: center; width: 24px; height: 28px; padding: 0; border: 0; background: none; cursor: pointer; }
.spot-dots button::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: #fff; opacity: .6; }
.spot-dots button[aria-current='true']::before { width: 9px; height: 9px; opacity: 1; box-shadow: 0 0 0 2px rgba(255, 255, 255, .45); }
.spot-dots button:focus-visible { outline: 2px solid #fff; outline-offset: -3px; border-radius: 999px; }

.spot-body { flex: 1; min-width: 0; display: flex; flex-direction: column; padding: 20px 22px 20px; }
.spot-body p { margin: 0; }
.spot-kind { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 7px; padding-right: 40px; font-size: 13px; font-weight: 700; color: var(--color-ink-soft); }
.spot-dot { width: 9px; height: 9px; border-radius: 50%; background: var(--kc); }
.spot-verified { display: inline-flex; align-items: center; gap: 3px; margin-left: 4px; color: var(--color-forest); }
.spot-name { margin: 10px 0 6px; font-family: var(--font-display); font-weight: 800; font-size: 23px; line-height: 1.15; letter-spacing: -.02em; text-wrap: balance; }
.spot-name a { color: var(--color-ink); text-decoration: none; }
.spot-loc { display: flex; align-items: center; gap: 5px; font-size: 14px; color: var(--color-ink-soft); }
.spot-facts { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 14px 0 0 !important; padding: 11px 14px; border-radius: 14px; background: var(--color-sand); font-size: 14px; font-weight: 600; color: var(--color-ink); list-style: none; }
.spot-facts li { display: inline-flex; align-items: center; gap: 6px; }
.spot-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.spot-warn { display: flex; align-items: center; gap: 4px; padding-top: 10px; font-size: 13px; font-weight: 600; color: var(--color-terracotta); }
.spot-short { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; margin-top: 12px !important; font-size: 14px; line-height: 1.5; color: var(--color-ink-mid); }
.spot-price { padding-top: 14px; margin-top: auto !important; font-size: 15px; color: var(--color-ink-soft); }
.spot-price strong { font-family: var(--font-display); font-weight: 800; font-size: 28px; letter-spacing: -.02em; color: var(--color-ink); }
.spot-actions { display: flex; gap: 8px; margin-top: 12px; }
.spot-cta, .spot-wa {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  min-height: 48px; padding: 0 16px; border-radius: 14px;
  font-size: 14.5px; font-weight: 700; text-decoration: none; white-space: nowrap;
  transition: transform .15s var(--ease-out);
}
.spot-cta { flex: 1; background: var(--color-forest); color: var(--color-white); }
.spot-wa { background: var(--color-sand); color: var(--color-forest-dark); }
.spot-cta:active, .spot-wa:active { transform: scale(.97); }
.spot-close { position: absolute; top: 10px; right: 10px; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: transparent; color: var(--color-ink); cursor: pointer; }
.spot :is(a, .spot-close):focus-visible { outline: none; box-shadow: var(--shadow-focus); }
@media (hover: hover) and (pointer: fine) {
  .spot-cta:hover { background: var(--color-forest-dark); }
  .spot-close:hover { background: var(--color-sand); }
}
@container (max-width: 520px) {
  .spot-media { flex-basis: 38%; min-height: 270px; }
  .spot-body { padding: 16px; }
  .spot-name { font-size: 19px; }
  .spot-short, .spot-wa span { display: none; }
}
/* Laptops: leave room for the results underneath. */
@media (max-height: 800px) {
  .spot-media { min-height: 250px; }
  .spot-short { display: none; }
}
@media (prefers-reduced-motion: reduce) { .spot-cta, .spot-wa { transition: none; } }
</style>
