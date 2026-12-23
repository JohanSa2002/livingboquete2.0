<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import type { ListingSummary } from '#shared/types/content'
import type { Bbox, MapView } from '~/composables/useListingFilters'
import { mainMapData } from '#shared/map'
import { MAP_TILE_ORIGIN } from '#shared/utils/listings'

usePageSeo({
  title: 'Propiedades en Boquete · MIKA Homes',
  titleEn: 'Properties in Boquete · MIKA Homes',
  description: 'Alquileres mensuales, casas en venta y terrenos en Boquete, Chiriquí, en un mapa. Filtra por zona, precio y tipo.',
  descriptionEn: 'Monthly rentals, homes for sale and land in Boquete, Chiriquí, on one map. Filter by zone, price and type.',
})

// The map's first tiles are this page's LCP. Open the tile connection from
// the HTML and start downloading Leaflet while the page hydrates instead of
// after the map mounts. (Not preloading the cards' placeholder art: it isn't
// the LCP and, at high priority, it competed with the critical CSS.)
useHead({ link: [{ rel: 'preconnect', href: useRuntimeConfig().public.googleMapsKey ? GOOGLE_TILE_ORIGIN : MAP_TILE_ORIGIN, crossorigin: 'anonymous' }] })
if (import.meta.client) void loadLeaflet()

const { lang, t } = useLocale()
const en = computed(() => lang.value === 'en')
const { data, status, error, refresh } = await useContentList('listings', { lazy: true })
const listings = computed<ListingSummary[]>(() => data.value ?? [])

const filters = useListingFilters(listings)
provide(LISTING_FILTERS, filters)
const { state, sort, selectedId, bbox, results, reset, applied } = filters
const { ready: favoritesReady } = useFavorites()

// Saved listings are only known in the browser, so that search waits for it.
const loading = computed(() => (!listings.value.length && !error.value && status.value !== 'success') || (state.favorites && !favoritesReady.value))

const hoveredId = ref<string | null>(null)
const hover = (id: string, on: boolean) => {
  if (on) hoveredId.value = id
  else if (hoveredId.value === id) hoveredId.value = null
}
const selected = computed(() => results.value.find(l => l.id === selectedId.value) ?? null)

// A selection that the filters have since hidden is dropped, not kept as a
// ghost card pointing at a marker that is no longer on the map.
watch(results, () => {
  if (selectedId.value && !loading.value && !selected.value) selectedId.value = null
})

// Re-fit the map whenever a filter changes, but not when the visitor searched
// the visible area.
const fitKey = ref(0)
watch(state, () => {
  bbox.value = null
  pendingBbox.value = null
  fitKey.value++
})
watch(bbox, (b) => { if (!b) fitKey.value++ })
watch(() => listings.value.length, () => { fitKey.value++ })

// "Search this area": offered after the visitor pans or zooms the map.
const pendingBbox = ref<Bbox | null>(null)
function searchArea() {
  bbox.value = pendingBbox.value
  pendingBbox.value = null
}
function backToResults() {
  bbox.value = null
  pendingBbox.value = null
  fitKey.value++
}
const areaIsEmpty = computed(() => {
  const b = pendingBbox.value
  return !!b && !listings.value.some(l => l.lat >= b.south && l.lat <= b.north && l.lng >= b.west && l.lng <= b.east)
})

// --- Layout --------------------------------------------------------------------
// Desktop: map and list side by side with a separator to resize them, or either
// one alone. Phones and small tablets: one at a time; the map is a full-screen
// view of its own (?mapa=1), so the phone's back button returns to the list.
const route = useRoute()
const router = useRouter()
const isMobile = ref(false)
const mounted = ref(false)
type Mode = 'split' | 'map' | 'list'
const mode = ref<Mode>('split')
const DEFAULT_SPLIT = 42
const split = ref(DEFAULT_SPLIT)
const LAYOUT_KEY = 'mika:vista-propiedades'

const mapOpen = computed(() => isMobile.value && route.query.mapa === '1')
// Leaflet starts the first time there is a map to look at.
const mapUsed = ref(false)
watch([mounted, isMobile, mapOpen, mode, loading], () => {
  if (mounted.value && !loading.value && (isMobile.value ? mapOpen.value : mode.value !== 'list')) mapUsed.value = true
})

const saveLayout = () => {
  try { localStorage.setItem(LAYOUT_KEY, JSON.stringify({ split: split.value, mode: mode.value })) }
  catch { /* not saved */ }
}
function setMode(m: Mode) {
  mode.value = m
  saveLayout()
}

const bodyEl = ref<HTMLElement | null>(null)
const dragging = ref(false)
const setSplit = (v: number) => { split.value = Math.round(Math.min(70, Math.max(25, v)) * 10) / 10 }
function onSplitDown(e: PointerEvent) {
  dragging.value = true
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function onSplitMove(e: PointerEvent) {
  if (!dragging.value || !bodyEl.value) return
  const box = bodyEl.value.getBoundingClientRect()
  setSplit(((e.clientX - box.left) / box.width) * 100)
}
function onSplitUp() {
  dragging.value = false
  saveLayout()
}
function onSplitKey(e: KeyboardEvent) {
  const step = { ArrowLeft: -4, ArrowRight: 4 }[e.key]
  if (step) setSplit(split.value + step)
  else if (e.key === 'Home') setSplit(25)
  else if (e.key === 'End') setSplit(70)
  else if (e.key === 'Enter') setSplit(DEFAULT_SPLIT)
  else return
  e.preventDefault()
  saveLayout()
}

const { $lenis } = useNuxtApp()
let pushedMap = false
function openMap(sel?: string) {
  pushedMap = true
  void router.push({ query: { ...route.query, ...(sel ? { sel } : {}), mapa: '1' } })
}
function closeMap() {
  if (pushedMap) return router.back()
  const { mapa, ...query } = route.query
  void router.replace({ query })
}
watch(mapOpen, async (open) => {
  if (open) return $lenis?.stop()
  pushedMap = false
  $lenis?.start()
  await nextTick()
  if (selectedId.value) cardEls.get(selectedId.value)?.scrollIntoView({ block: 'center' })
})
const headerHidden = useState('header-hidden', () => false)
const panelHeight = ref(0)

// --- List <-> map ----------------------------------------------------------------
const cardEls = new Map<string, HTMLElement>()
function setCardEl(id: string, el: Element | ComponentPublicInstance | null) {
  const node = (el as ComponentPublicInstance)?.$el ?? el
  if (node instanceof HTMLElement) cardEls.set(id, node)
  else cardEls.delete(id)
}

// "Ver en el mapa" on a card.
function selectFromList(id: string) {
  residentialId.value = null
  mapRef.value?.centreNext()
  if (isMobile.value) return openMap(id)
  if (mode.value === 'list') setMode('split')
  selectedId.value = selectedId.value === id ? null : id
}

function selectFromMap(id: string | null) {
  selectedId.value = id
  residentialId.value = null
  if (id && !isMobile.value) nextTick(() => cardEls.get(id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
}

function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || openTour.value || filtersOpen.value) return
  selectedId.value = null
  residentialId.value = null
}

// --- 360° views and developments ----------------------------------------------
const residentialId = ref<string | null>(null)
const residential = computed(() => mainMapData.residentials.find(r => r.id === residentialId.value) ?? null)

function selectResidential(id: string) {
  selectedId.value = null
  residentialId.value = id
}

// The open viewer lives in the URL (?vista=), so a view can be shared and the
// phone's back button closes it. The map stays mounted underneath, which is
// what keeps its position and zoom.
const openTour = computed(() => {
  const point = [...mainMapData.panoramicPoints, ...mainMapData.residentials].find(p => p.id === route.query.vista)
  return point?.tour ? { tour: point.tour, title: t(point.label) } : null
})
let pushedTour = false
function showTour(id: string) {
  pushedTour = true
  router.push({ query: { ...route.query, vista: id } })
}
function closeTour() {
  if (pushedTour) return router.back()
  const { vista, ...query } = route.query
  router.replace({ query })
}
watch(openTour, (v) => { if (!v) pushedTour = false })

// --- Coming back from a listing -------------------------------------------------
// The filters live in the URL; the rest of what the visitor had in front of them
// (list scroll, map position, searched area) is kept here and put back when they
// return through history.
interface ExplorerView { path: string; scroll: number; bbox: Bbox | null; map: MapView | null }
const lastView = useState<ExplorerView | null>('explorer-view', () => null)
const scrollEl = ref<HTMLElement | null>(null)
const mapRef = ref<{ getView: () => MapView | null; centreNext: () => void } | null>(null)
const withoutSel = (path: string) => path.replace(/([?&])sel=[^&]*&?/, '$1').replace(/[?&]$/, '')
const restored = import.meta.client && router.options.history.state.forward && lastView.value?.path === withoutSel(route.fullPath)
  ? lastView.value
  : null
if (restored) {
  bbox.value = restored.bbox
  // On phones the page itself scrolls: after the site's own jump to the top.
  useNuxtApp().hooks.hookOnce('page:finish', () => {
    requestAnimationFrame(() => {
      if (!isMobile.value) return
      if ($lenis) $lenis.scrollTo(restored.scroll, { immediate: true, force: true })
      else window.scrollTo(0, restored.scroll)
    })
  })
}
onBeforeRouteLeave(() => {
  lastView.value = {
    path: withoutSel(route.fullPath),
    scroll: (isMobile.value ? window.scrollY : scrollEl.value?.scrollTop) ?? 0,
    bbox: bbox.value,
    map: mapRef.value?.getView() ?? null,
  }
})

let mq: MediaQueryList | null = null
const syncMq = () => { isMobile.value = !!mq?.matches }
onMounted(() => {
  mq = window.matchMedia('(max-width: 880px)')
  syncMq()
  mq.addEventListener('change', syncMq)
  window.addEventListener('keydown', onKey)
  try {
    const saved = JSON.parse(localStorage.getItem(LAYOUT_KEY) ?? '{}')
    if (Number.isFinite(saved.split)) setSplit(saved.split)
    if (['split', 'map', 'list'].includes(saved.mode)) mode.value = saved.mode
  }
  catch { /* the defaults */ }
  mounted.value = true
  if (mapOpen.value) $lenis?.stop()
  if (restored && scrollEl.value) scrollEl.value.scrollTop = restored.scroll
})
onBeforeUnmount(() => {
  mq?.removeEventListener('change', syncMq)
  window.removeEventListener('keydown', onKey)
  $lenis?.start()
})

const filtersOpen = ref(false)
const resultsLabel = computed(() => {
  const n = results.value.length
  if (en.value) return `${n} ${n === 1 ? 'property' : 'properties'}`
  return `${n} ${n === 1 ? 'propiedad' : 'propiedades'}`
})
const emptyTitle = computed(() => {
  if (state.favorites && applied.value.length === 1) return en.value ? 'You have no saved properties yet.' : 'Todavía no has guardado propiedades.'
  return en.value ? 'We found no properties with these filters.' : 'No encontramos propiedades con estos filtros.'
})
</script>

<template>
  <div class="explorer" :class="[`is-${mode}`, { 'is-dragging': dragging, 'map-open': mapOpen }]" data-no-reveal>
    <div ref="bodyEl" class="ex-body" :style="`--map:${split}%`">
      <section class="ex-panel" :aria-label="en ? 'Property list' : 'Lista de propiedades'" :inert="mapOpen || undefined">
        <header class="ex-head">
          <div class="ex-title">
            <h1>{{ en ? 'Properties in Boquete' : 'Propiedades en Boquete' }}</h1>
            <p aria-live="polite" class="num">{{ loading ? (en ? 'Loading…' : 'Cargando…') : resultsLabel }}</p>
          </div>
          <div class="ex-tools">
            <label class="ex-sort">
              <span class="sr-only">{{ en ? 'Sort by' : 'Ordenar por' }}</span>
              <select v-model="sort">
                <option value="relevancia">{{ en ? 'Recommended' : 'Recomendadas' }}</option>
                <option value="precio-asc">{{ en ? 'Price: low to high' : 'Precio: menor a mayor' }}</option>
                <option value="precio-desc">{{ en ? 'Price: high to low' : 'Precio: mayor a menor' }}</option>
                <option value="recientes">{{ en ? 'Newest' : 'Más recientes' }}</option>
              </select>
            </label>
            <button v-if="mode === 'split'" type="button" class="ex-toggle" @click="setMode('list')">
              <Icon name="map" :size="17" />{{ en ? 'Hide map' : 'Ocultar mapa' }}
            </button>
            <button v-else type="button" class="ex-toggle" @click="setMode('split')">
              <Icon :name="mode === 'map' ? 'list' : 'map'" :size="17" />{{ mode === 'map' ? (en ? 'Show list' : 'Ver lista') : (en ? 'Show map' : 'Ver mapa') }}
            </button>
          </div>
        </header>

        <div class="ex-filters" :class="{ 'is-raised': headerHidden }">
          <ListingFilterBar class="ex-bar-full" />
          <ListingFilterBar class="ex-bar-compact" compact @all="filtersOpen = true" />
        </div>

        <TransitionGroup v-if="applied.length" tag="div" name="chip" class="ex-applied" role="group" :aria-label="en ? 'Applied filters' : 'Filtros aplicados'">
          <button v-for="c in applied" :key="c.key" type="button" class="ex-chip" :aria-label="`${en ? 'Remove' : 'Quitar'}: ${c.label}`" @click="c.clear()">
            {{ c.label }}<Icon name="close" :size="14" />
          </button>
          <button key="all" type="button" class="ex-clear" @click="reset">{{ en ? 'Clear all' : 'Limpiar todo' }}</button>
        </TransitionGroup>

        <div ref="scrollEl" class="ex-scroll" :data-lenis-prevent="isMobile ? undefined : ''">
          <div v-if="loading" class="ex-cards" :aria-label="en ? 'Loading properties' : 'Cargando propiedades'" aria-busy="true">
            <ListingCardSkeleton v-for="i in 6" :key="i" />
          </div>
          <div v-else-if="error && !listings.length" class="ex-state" role="alert">
            <span class="ex-state-icon"><Icon name="alert" :size="26" /></span>
            <p class="ex-state-title">{{ en ? 'We could not load the properties.' : 'No pudimos cargar las propiedades.' }}</p>
            <p>{{ en ? 'Check your connection and try again.' : 'Revisa tu conexión e inténtalo de nuevo.' }}</p>
            <button type="button" class="ex-solid" @click="refresh()">{{ en ? 'Try again' : 'Reintentar' }}</button>
          </div>
          <TransitionGroup v-else-if="results.length" tag="div" name="card" class="ex-cards">
            <ListingCard
              v-for="l in results"
              :key="l.id"
              :ref="el => setCardEl(l.id, el)"
              :listing="l"
              :active="l.id === selectedId"
              :highlighted="l.id === hoveredId"
              mappable
              @select="selectFromList(l.id)"
              @hover="on => hover(l.id, on)"
            />
          </TransitionGroup>
          <div v-else class="ex-state">
            <span class="ex-state-icon"><Icon :name="state.favorites ? 'heart' : 'search'" :size="26" /></span>
            <p class="ex-state-title">{{ emptyTitle }}</p>
            <p v-if="state.favorites && applied.length === 1">{{ en ? 'Tap the heart on a property to keep it here.' : 'Toca el corazón de una propiedad para tenerla aquí.' }}</p>
            <p v-else>{{ en ? 'Try removing one, or start over.' : 'Prueba a quitar alguno o empieza de nuevo.' }}</p>
            <button type="button" class="ex-solid" @click="reset">{{ state.favorites && applied.length === 1 ? (en ? 'See all properties' : 'Ver todas las propiedades') : (en ? 'Clear filters' : 'Limpiar filtros') }}</button>
          </div>
        </div>

        <div class="ex-float">
          <button type="button" class="ex-switch" @click="openMap()"><Icon name="map" :size="18" />{{ en ? 'Map' : 'Ver mapa' }}</button>
        </div>
      </section>

      <div
        class="ex-split"
        role="separator"
        tabindex="0"
        aria-orientation="vertical"
        :aria-label="en ? 'Resize map and list' : 'Ajustar el tamaño del mapa y la lista'"
        :aria-valuenow="Math.round(split)"
        aria-valuemin="25"
        aria-valuemax="70"
        :title="en ? 'Drag to resize · double click to reset' : 'Arrastra para ajustar · doble clic para restablecer'"
        @pointerdown="onSplitDown"
        @pointermove="onSplitMove"
        @pointerup="onSplitUp"
        @pointercancel="onSplitUp"
        @dblclick="setSplit(DEFAULT_SPLIT); saveLayout()"
        @keydown="onSplitKey"
      />

      <div class="ex-map">
        <ClientOnly>
          <ListingMap
            v-if="mapUsed"
            ref="mapRef"
            :initial-view="restored?.map"
            :listings="results"
            :selected-id="selectedId"
            :hovered-id="hoveredId"
            :extras="mainMapData"
            :residential-id="residentialId"
            :fit-key="fitKey"
            :compact="isMobile"
            :bottom-inset="panelHeight"
            :expanded="mode === 'map'"
            @select="selectFromMap"
            @hover="id => hoveredId = id"
            @moved="b => pendingBbox = b"
            @panorama="showTour"
            @residential="selectResidential"
            @expand="setMode(mode === 'map' ? 'split' : 'map')"
          >
            <template #popup>
              <ListingCard v-if="selected" :key="selected.id" :listing="selected" variant="popup" @close="selectedId = null" />
            </template>
          </ListingMap>
        </ClientOnly>

        <div v-if="mapOpen" class="ex-map-bar"><ListingFilterBar compact @all="filtersOpen = true" /></div>

        <Transition name="ex-rise">
          <div v-if="!loading && !results.length" class="ex-notice" role="status">
            {{ en ? 'No properties to show here' : 'No hay propiedades que mostrar aquí' }}
            <button type="button" @click="reset">{{ en ? 'Clear filters' : 'Limpiar filtros' }}</button>
          </div>
          <div v-else-if="areaIsEmpty" class="ex-notice" role="status">
            {{ en ? 'No properties in this area' : 'No hay propiedades en esta zona' }}
            <button type="button" @click="backToResults">{{ en ? 'Back to results' : 'Volver a los resultados' }}</button>
          </div>
          <button v-else-if="pendingBbox" type="button" class="ex-search-area" @click="searchArea">
            <Icon name="search" :size="16" />{{ en ? 'Search this area' : 'Buscar en esta zona' }}
          </button>
        </Transition>

        <div v-if="residential && !isMobile" class="ex-residential">
          <ResidentialCard :residential="residential" @close="residentialId = null" @tour="showTour(residential.id)" />
        </div>
        <template v-if="mapOpen">
          <button type="button" class="ex-switch ex-switch--list" :style="{ bottom: `calc(${panelHeight ? panelHeight + 14 : 20}px + ${panelHeight ? '0px' : 'env(safe-area-inset-bottom, 0px)'})` }" @click="closeMap">
            <Icon name="list" :size="18" />{{ en ? 'List' : 'Ver lista' }}
          </button>
          <Transition name="ex-panel-up">
            <MapPanel v-if="selected || residential" @close="selectedId = null; residentialId = null" @height="h => panelHeight = h">
              <ListingCard v-if="selected" :key="selected.id" :listing="selected" variant="panel" @close="selectedId = null" />
              <ResidentialCard v-else-if="residential" :residential="residential" @close="residentialId = null" @tour="showTour(residential.id)" />
            </MapPanel>
          </Transition>
        </template>
      </div>
    </div>

    <ListingFilterDialog v-if="filtersOpen" :results-label="resultsLabel" :can-reset="applied.length > 0" @close="filtersOpen = false" @reset="reset" />

    <ClientOnly>
      <PanoramaDialog
        v-if="openTour"
        :key="openTour.title"
        :tour="openTour.tour"
        :title="openTour.title"
        :back-label="en ? 'Back to map' : 'Volver al mapa'"
        @close="closeTour"
      />
    </ClientOnly>
  </div>
</template>

<style scoped>
.explorer { height: calc(100dvh - var(--header-h)); min-height: 560px; background: var(--color-sand); -webkit-tap-highlight-color: transparent; }
.explorer button, .explorer select { touch-action: manipulation; }

/* --- Map | separator | list --- */
.ex-body { display: grid; height: 100%; padding: 0 0 16px 16px; grid-template: 'map split list' 100% / minmax(300px, var(--map)) 20px minmax(400px, 1fr); }
.ex-panel { grid-area: list; display: flex; flex-direction: column; min-width: 0; min-height: 0; container: catalogue / inline-size; }
.ex-split { grid-area: split; position: relative; cursor: col-resize; touch-action: none; }
.ex-split::before { content: ''; position: absolute; top: 50%; left: 50%; width: 5px; height: 52px; margin: -26px 0 0 -2.5px; border-radius: 999px; background: var(--color-sand-muted); transition: background-color .15s ease, transform .2s var(--ease-out); }
.ex-split:focus-visible { box-shadow: none; }
.ex-split:focus-visible::before, .is-dragging .ex-split::before { background: var(--color-forest); transform: scaleY(1.3); }
.ex-map { grid-area: map; position: relative; isolation: isolate; min-width: 0; min-height: 0; overflow: hidden; border-radius: 18px; background: var(--color-sand-deep); }
.is-dragging { user-select: none; cursor: col-resize; }
.is-list .ex-body { padding-left: 0; grid-template: 'list' 100% / minmax(0, 1fr); }
.is-list .ex-split, .is-list .ex-map { display: none; }
.is-map .ex-body { padding-right: 16px; grid-template: 'list' auto 'map' minmax(0, 1fr) / minmax(0, 1fr); }
.is-map .ex-split, .is-map .ex-scroll { display: none; }
.is-map .ex-panel { position: relative; z-index: 2; }
.is-map .ex-head, .is-map .ex-filters, .is-map .ex-applied { padding-left: 0; padding-right: 0; }

/* --- Head and filters --- */
.ex-head, .ex-filters, .ex-applied { flex: none; padding: 0 24px 0 6px; }
.is-list .ex-head, .is-list .ex-filters, .is-list .ex-applied, .is-list .ex-scroll { padding-left: 24px; }
.ex-head { display: flex; align-items: center; justify-content: space-between; gap: 10px 16px; padding-top: 14px; padding-bottom: 14px; }
.ex-title { min-width: 0; }
.ex-title h1 { margin: 0; font-family: var(--font-display); font-weight: 700; font-size: clamp(20px, 3.4cqi, 26px); line-height: 1.2; letter-spacing: -.02em; color: var(--color-ink); }
.ex-title p { margin: 2px 0 0; font-size: 14.5px; color: var(--color-ink-soft); }
.ex-tools { display: flex; flex: none; gap: 8px; }
.ex-sort select, .ex-toggle { min-height: 44px; border: 1px solid var(--color-border); border-radius: 14px; background-color: var(--color-white); color: var(--color-ink); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; }
.ex-sort select {
  appearance: none; max-width: 190px; padding: 0 36px 0 14px; text-overflow: ellipsis;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23292820' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat; background-position: right 13px center;
}
.ex-sort select:focus-visible, .ex-toggle:focus-visible { border-radius: 14px; }
.ex-toggle { display: inline-flex; align-items: center; gap: 8px; padding: 0 14px; white-space: nowrap; }
.ex-filters { position: relative; z-index: 5; padding-bottom: 12px; }
.ex-bar-compact { display: none; }
.ex-applied { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding-bottom: 12px; }
.ex-chip {
  display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 10px 0 13px; border: 0; border-radius: 999px;
  background: var(--color-sage); color: var(--color-forest-dark); font: inherit; font-size: 13.5px; font-weight: 600; cursor: pointer;
  transition: transform .15s var(--ease-out), opacity .15s ease;
}
.ex-chip:active { transform: scale(.96); }
.ex-chip:focus-visible, .ex-clear:focus-visible { border-radius: 999px; }
.chip-enter-from { opacity: 0; transform: scale(.94); }
.ex-clear { min-height: 34px; padding: 0 10px; border: 0; background: none; font: inherit; font-size: 13.5px; font-weight: 600; color: var(--color-coffee); text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }

/* --- Cards --- */
.ex-scroll { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 4px 24px 24px 6px; scrollbar-width: thin; scrollbar-color: var(--color-sand-muted) transparent; }
.ex-cards { display: grid; gap: 20px; }
@container catalogue (min-width: 520px) { .ex-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@container catalogue (min-width: 960px) { .ex-cards { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@container catalogue (min-width: 1300px) { .ex-cards { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.card-enter-active { transition: opacity .2s ease; }
.card-enter-from { opacity: 0; }
/* What no longer matches goes at once: waiting would leave gaps in the grid. */
.card-leave-active, .chip-leave-active { display: none; }

.ex-state { display: grid; justify-items: center; gap: 6px; max-width: 380px; margin: 0 auto; padding: 56px 16px; text-align: center; font-size: 15px; color: var(--color-ink-soft); }
.ex-state p { margin: 0; }
.ex-state-icon { display: grid; place-items: center; width: 64px; height: 64px; margin-bottom: 10px; border-radius: 50%; background: var(--color-sage); color: var(--color-forest); }
.ex-state-title { font-family: var(--font-display); font-weight: 700; font-size: 19px; line-height: 1.3; color: var(--color-ink); text-wrap: balance; }
.ex-solid { min-height: 46px; margin-top: 14px; padding: 0 20px; border: 0; border-radius: 14px; background: var(--color-forest); color: var(--color-white); font: inherit; font-size: 15px; font-weight: 600; cursor: pointer; transition: transform .15s var(--ease-out); }
.ex-solid:active, .ex-search-area:active { transform: scale(.97); }
.ex-solid:focus-visible { border-radius: 14px; }

/* --- Over the map --- */
/* On desktop the search button is at the bottom, clear of the selected card. */
.ex-search-area, .ex-notice {
  position: absolute; top: 14px; left: 0; right: 0; z-index: 500; width: max-content; max-width: calc(100% - 140px); margin: 0 auto;
  border-radius: 14px; font: inherit; font-size: 14px; font-weight: 600; box-shadow: 0 4px 14px -2px rgba(41, 40, 32, .28);
}
.ex-search-area { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 18px; border: 0; background: var(--color-forest); color: var(--color-white); cursor: pointer; }
@media (min-width: 881px) { .ex-search-area { top: auto; bottom: 66px; } }
.ex-search-area:focus-visible { border-radius: 14px; box-shadow: var(--shadow-focus); }
.ex-notice { padding: 11px 18px 4px; background: var(--color-white); color: var(--color-ink); text-align: center; }
.ex-notice button { display: block; min-height: 40px; margin: 0 auto; padding: 0 10px; border: 0; background: none; color: var(--color-forest); font: inherit; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
.ex-residential { position: absolute; left: 14px; right: 14px; bottom: 66px; z-index: 500; max-width: 440px; }
.ex-rise-enter-active { transition: opacity .18s ease, transform .22s var(--ease-out); }
.ex-rise-enter-from { opacity: 0; transform: translateY(-8px); }
.ex-panel-up-enter-active { transition: transform .28s var(--ease-drawer); }
.ex-panel-up-leave-active { transition: transform .18s var(--ease-out); }
.ex-panel-up-enter-from, .ex-panel-up-leave-to { transform: translateY(100%); }
.ex-float { display: none; }
.ex-switch {
  display: inline-flex; align-items: center; gap: 9px; min-height: 50px; padding: 0 22px; border: 0; border-radius: 999px;
  background: var(--color-ink); color: var(--color-white); font: inherit; font-size: 15px; font-weight: 600; white-space: nowrap;
  box-shadow: 0 8px 22px -6px rgba(41, 40, 32, .5); cursor: pointer; transition: transform .15s var(--ease-out);
}
.ex-switch:active { transform: scale(.96); }
.ex-switch:focus-visible { border-radius: 999px; }

@media (hover: hover) and (pointer: fine) {
  .ex-split:hover::before { background: var(--color-forest); }
  .ex-toggle:hover, .ex-sort select:hover { border-color: var(--color-leaf); }
  .ex-chip:hover { background: #cfd9c9; }
  .ex-solid:hover, .ex-search-area:hover { background: var(--color-forest-dark); }
}

/* --- Phones and small tablets: the list, or the map on the whole screen --- */
@media (max-width: 880px) {
  .explorer { height: auto; min-height: calc(100dvh - var(--header-h)); }
  .ex-body, .is-list .ex-body, .is-map .ex-body { display: block; height: auto; padding: 0; }
  .ex-split, .ex-map, .ex-toggle, .ex-bar-full { display: none !important; }
  .map-open .ex-map { display: block !important; position: fixed; inset: 0; z-index: 1100; height: 100dvh; border-radius: 0; }
  .is-map .ex-scroll { display: block; }
  .ex-panel { display: block; }
  .ex-panel .ex-head { padding: 18px 16px 6px; }
  .ex-title h1 { font-size: 22px; }
  .ex-sort select { max-width: min(205px, 42vw); font-size: 16px; }
  .ex-bar-compact { display: flex; }
  .ex-panel .ex-filters { position: sticky; top: var(--header-h); z-index: 20; padding: 8px 16px 10px; background: var(--color-sand); transition: transform .3s var(--ease-out); }
  .ex-panel .ex-filters.is-raised { transform: translateY(calc(var(--header-h) * -1)); }
  .ex-panel .ex-applied { padding: 2px 16px 12px; }
  .ex-chip, .ex-clear { min-height: 40px; }
  .ex-panel .ex-scroll { overflow: visible; padding: 4px 16px 24px; }
  .ex-float { display: flex; justify-content: center; position: sticky; bottom: calc(20px + env(safe-area-inset-bottom, 0px)); z-index: 15; height: 0; margin-top: 40px; align-items: flex-end; pointer-events: none; }
  .ex-float .ex-switch { flex: none; pointer-events: auto; }
  .ex-map-bar { position: absolute; top: calc(12px + env(safe-area-inset-top, 0px)); left: 12px; right: 12px; z-index: 550; padding: 6px; border-radius: 18px; background: rgba(245, 242, 233, .96); box-shadow: 0 4px 16px -4px rgba(41, 40, 32, .3); }
  .ex-search-area, .ex-notice { top: 86px; }
  .ex-switch--list { position: absolute; left: 50%; z-index: 560; translate: -50% 0; }
}
@media (prefers-reduced-motion: reduce) {
  .ex-panel .ex-filters, .ex-chip, .ex-solid, .ex-switch, .ex-split::before, .ex-rise-enter-active, .ex-panel-up-enter-active, .ex-panel-up-leave-active { transition: none; }
}
</style>
