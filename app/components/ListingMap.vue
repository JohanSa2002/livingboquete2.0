<script setup lang="ts">
import { h, render } from 'vue'
import type { ListingSummary as Listing } from '#shared/types/content'
import type { MainMapData, MapLegendEntry } from '#shared/types/mainMap'
import type { Bbox, MapView } from '~/composables/useListingFilters'
import type { BaseView } from '~/utils/addBaseLayer'
import Icon from '~/components/Icon.vue'
import type { PointGroup } from '~/utils/groupByDistance'
import { BOQUETE_CENTER, formatListingPrice, kindMeta } from '#shared/utils/listings'

// Explorer map: every listing is a dot on its place with its price floating
// above, over a nearly colourless street map (with a switch to satellite; see
// addBaseLayer), plus icon pins for 360° views and developments. Leaflet is
// loaded client-side only. Prices that would overlap at the current zoom become
// one ("desde $600" over a circle with how many there are) that opens on click,
// which is what keeps the denser zones readable. Approximate-location listings
// also get a ~300 m area.
const props = defineProps<{
  listings: Listing[]
  selectedId: string | null
  hoveredId: string | null
  // 360° views and developments drawn on top of the listings.
  extras: MainMapData
  residentialId: string | null
  // Bumped by the parent whenever filters change: re-fit the view to results.
  fitKey: number
  // Pixels at the bottom covered by something on top of the map (the mobile
  // results sheet), so fitting and panning keep pins out from under it.
  bottomInset?: number
  // Where to open instead of fitting the results (coming back from a listing).
  initialView?: MapView | null
}>()
const emit = defineEmits<{ select: [id: string | null]; moved: [bbox: Bbox]; panorama: [id: string]; residential: [id: string] }>()

const { lang, t } = useLocale()
const mapEl = ref<HTMLElement | null>(null)
const ready = ref(false)
const view = ref<BaseView>('map')
const legend = computed(() => [
  ...(props.extras.panoramicPoints.length ? [{ key: 'pano', ...props.extras.legend.panoramic }] : []),
  ...(props.extras.residentials.length ? [{ key: 'res', ...props.extras.legend.residential }] : []),
])

let L: typeof import('leaflet') | null = null
let map: import('leaflet').Map | null = null
// Moves the map makes by itself must not offer "search this area". By time and
// not by counting events: one animated fit can fire moveend more than once.
let quietUntil = 0
const quiet = () => { quietUntil = performance.now() + 800 }
defineExpose({
  getView: (): MapView | null => {
    if (!map) return null
    const { lat, lng } = map.getCenter()
    return { lat, lng, zoom: map.getZoom() }
  },
})
let ro: ResizeObserver | null = null
// Same breakpoint as the explorer: there the sheet covers the map's bottom.
let compact = false
let zoomControl: import('leaflet').Control.Zoom | null = null
let mq: MediaQueryList | null = null
function syncCompact() {
  compact = !!mq?.matches
  zoomControl?.setPosition(compact ? 'topright' : 'bottomleft')
}
const layers = new Map<string, { marker: import('leaflet').Marker; circle?: import('leaflet').Circle; el: HTMLElement }>()
// On phones the legend would cover pins, so it starts folded there.
const legendOpen = ref(false)

// Just the amount: the period and the lot size are on the card.
function pinPrice(l: Listing) {
  return formatListingPrice({ ...l, sqmLot: 0 }, lang.value, true).split('/')[0]!
}

function pinHtml(l: Listing) {
  const el = document.createElement('div')
  el.className = 'lpin lpin--price'
  el.style.setProperty('--kc', kindMeta(l.kind).color)
  el.innerHTML = `<span class="lpin-pill">${pinPrice(l)}</span><span class="lpin-dot"></span>`
  return el
}

// Leaflet makes markers focusable buttons but only reacts to the mouse.
function onActivate(marker: import('leaflet').Marker, run: () => void) {
  marker.on('click', (e) => {
    L!.DomEvent.stopPropagation(e)
    run()
  })
  marker.on('keydown', ({ originalEvent: e }: import('leaflet').LeafletKeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    run()
  })
}

// 360° views and developments: bigger pins with an icon, so they differ from
// the listing dots by shape and not only by colour.
const residentialEls = new Map<string, HTMLElement>()
function addExtra(kind: 'pano' | 'res', style: MapLegendEntry, p: { id: string; lat: number; lng: number }, label: string, onOpen: () => void) {
  const el = document.createElement('div')
  el.className = `lpin lpin--icon is-${kind}`
  el.style.setProperty('--kc', style.color)
  const icon = document.createElement('span')
  icon.className = 'lpin-icon'
  render(h(Icon, { name: style.icon, size: 18 }), icon)
  const text = document.createElement('span')
  text.className = 'lpin-label'
  text.textContent = label
  el.append(text, icon)
  const marker = L!.marker([p.lat, p.lng], {
    icon: L!.divIcon({ html: el, className: 'lpin-wrap', iconSize: [0, 0], iconAnchor: [0, 0] }),
    keyboard: true,
    riseOnHover: true,
    zIndexOffset: 200,
  }).addTo(map!)
  marker.getElement()?.setAttribute('aria-label', `${t(style.label)}: ${label}`)
  onActivate(marker, onOpen)
  return el
}

function addExtras() {
  const { legend: styles, panoramicPoints, residentials } = props.extras
  for (const p of panoramicPoints) addExtra('pano', styles.panoramic, p, t(p.label), () => emit('panorama', p.id))
  for (const r of residentials) residentialEls.set(r.id, addExtra('res', styles.residential, r, t(r.label), () => emit('residential', r.id)))
  applyResidential()
}

function applyResidential() {
  for (const [id, el] of residentialEls) el.classList.toggle('is-active', id === props.residentialId)
}

// Swaps the base layer. The old one stays until the new one is ready to be
// added; if the visitor switches again meanwhile, the late layer is discarded.
let baseLayer: import('leaflet').Layer | null = null
let baseRequest = 0
async function setBase() {
  if (!L || !map) return
  const request = ++baseRequest
  const layer = await addBaseLayer(L, map, {}, view.value === 'map' ? 'muted' : 'satellite')
  if (request !== baseRequest || !map) {
    layer.remove()
    return
  }
  baseLayer?.remove()
  baseLayer = layer
}

function syncMarkers() {
  if (!L || !map) return
  const want = new Set(props.listings.map(l => l.id))
  for (const [id, layer] of layers) {
    if (want.has(id)) continue
    toggleLayer(layer, false)
    layers.delete(id)
  }
  for (const l of props.listings) {
    if (layers.has(l.id)) continue
    const el = pinHtml(l)
    const marker = L.marker([l.lat, l.lng], {
      icon: L.divIcon({ html: el, className: 'lpin-wrap', iconSize: [0, 0], iconAnchor: [0, 0] }),
      keyboard: true,
      title: formatListingPrice(l, lang.value),
      riseOnHover: true,
    })
    onActivate(marker, () => emit('select', l.id))
    const circle = l.approxLocation
      ? L.circle([l.lat, l.lng], { radius: 300, color: kindMeta(l.kind).color, weight: 1.5, fillOpacity: 0.1, interactive: false })
      : undefined
    layers.set(l.id, { marker, circle, el })
  }
  syncGroups()
}

function toggleLayer({ marker, circle }: { marker: import('leaflet').Marker; circle?: import('leaflet').Circle }, on: boolean) {
  if (!map) return
  for (const layer of [marker, circle]) {
    if (!layer || map.hasLayer(layer) === on) continue
    if (on) layer.addTo(map)
    else layer.remove()
  }
}

// --- Groups --------------------------------------------------------------------
// Distance in pixels under which two pins become a group. A price with its dot
// is wider than tall, so vertical distances count for more (PIN_RATIO).
const GROUP_RADIUS = 104
const PIN_RATIO = 1.65
// Half the room a pin and an icon pin need between them, across and down. The
// pin's middle is above its dot (PIN_RISE), since the price floats over it.
const CLEAR_X = 64
const CLEAR_Y = 48
const PIN_RISE = 18
// From here on nothing is grouped: listings at the same spot (two flats in one
// building) could never be told apart by zooming, so they fan out instead.
const FAN_ZOOM = 18
let groups: { ids: Set<string>; marker: import('leaflet').Marker; el: HTMLElement }[] = []

// Which dots stand alone depends on the zoom, the results and the selection:
// the selected listing always keeps its own dot.
function syncGroups() {
  if (!L || !map) return
  for (const g of groups) g.marker.remove()
  groups = []

  const zoom = map.getZoom()
  const fan = zoom >= FAN_ZOOM
  const points = props.listings
    .filter(l => fan || l.id !== props.selectedId)
    .map((l) => {
      const { x, y } = pixel(l, zoom)
      return { item: l, x, y: y * PIN_RATIO }
    })
    // By id, not list order: re-sorting the list must not reshuffle the map.
    .sort((a, b) => (a.item.id < b.item.id ? -1 : 1))
  const grouped = new Set<string>()

  let found = groupByDistance(points, GROUP_RADIUS)
  // Stepping clear of an icon can land a pill on its neighbour: join those too.
  for (let pass = 0; pass < 3 && !fan; pass++) {
    const moved = found.map((g) => {
      if (g.items.length === 1) return { item: g.items, x: g.x, y: g.y }
      const free = clearOfIcons({ x: g.x, y: g.y / PIN_RATIO }, zoom)
      return { item: g.items, x: free.x, y: free.y * PIN_RATIO }
    })
    found = groupByDistance(moved, GROUP_RADIUS).map(g => ({ ...g, items: g.items.flat() }))
  }

  for (const { items, x, y } of found) {
    const g = { items, x, y: y / PIN_RATIO }
    if (fan) {
      const ring = g.items.length > 1 ? Math.max(28, g.items.length * 11) : 0
      g.items.forEach((l, i) => {
        const angle = (i / g.items.length) * 2 * Math.PI
        layers.get(l.id)?.marker.setLatLng(ring
          ? map!.unproject([g.x + ring * PIN_RATIO * Math.cos(angle), g.y + ring * Math.sin(angle)], zoom)
          : [l.lat, l.lng])
      })
    }
    else if (g.items.length > 1) {
      for (const l of g.items) grouped.add(l.id)
      addGroup({ ...g, ...clearOfIcons(g, zoom) }, zoom)
    }
  }

  for (const l of props.listings) {
    const layer = layers.get(l.id)
    if (!layer) continue
    if (!fan) {
      layer.marker.setLatLng([l.lat, l.lng])
      // The dot marks the place, so it never moves; next to an icon pin the
      // price waits for a closer zoom, a hover or a selection.
      const at = pixel(l, zoom)
      const free = clearOfIcons(at, zoom)
      layer.el.classList.toggle('is-quiet', free.x !== at.x || free.y !== at.y)
    }
    else layer.el.classList.remove('is-quiet')
    toggleLayer(layer, !grouped.has(l.id))
  }
  applyStates()
}

function pixel(l: Listing, zoom: number) {
  const { x, y } = map!.project([l.lat, l.lng], zoom)
  return { x, y }
}

// A group stands for an area, so it can step aside when it would cover a 360°
// or development pin (or be covered by it).
function clearOfIcons({ x, y }: { x: number; y: number }, zoom: number) {
  for (const p of [...props.extras.panoramicPoints, ...props.extras.residentials]) {
    const icon = map!.project([p.lat, p.lng], zoom)
    const [dx, dy] = [(x - icon.x) / CLEAR_X, (y - PIN_RISE - icon.y) / CLEAR_Y]
    const distance = Math.hypot(dx, dy)
    if (distance >= 1) continue
    const [ux, uy] = distance ? [dx / distance, dy / distance] : [0, 1]
    // Just past the edge, or rounding would find it too close again.
    x = icon.x + ux * CLEAR_X * 1.01
    y = icon.y + uy * CLEAR_Y * 1.01 + PIN_RISE
  }
  return { x, y }
}

function addGroup(g: PointGroup<Listing>, zoom: number) {
  const cheapest = g.items.reduce((a, b) => (b.price < a.price ? b : a))
  const el = pinHtml(cheapest)
  el.classList.add('lpin--group')
  // One kind keeps its colour; a mix is neutral.
  if (g.items.some(l => l.kind !== cheapest.kind)) el.style.setProperty('--kc', 'var(--color-ink)')
  el.firstElementChild!.prepend(Object.assign(document.createElement('small'), { textContent: lang.value === 'en' ? 'from ' : 'desde ' }))
  el.lastElementChild!.textContent = String(g.items.length)

  const from = formatListingPrice({ ...cheapest, sqmLot: 0 }, lang.value)
  const label = lang.value === 'en' ? `${g.items.length} properties from ${from}, zoom in` : `${g.items.length} propiedades desde ${from}, acercar`
  const marker = L!.marker(map!.unproject([g.x, g.y], zoom), {
    icon: L!.divIcon({ html: el, className: 'lpin-wrap', iconSize: [0, 0], iconAnchor: [0, 0] }),
    keyboard: true,
    title: label,
    riseOnHover: true,
    zIndexOffset: 100,
  }).addTo(map!)
  // Next to the selected listing, only the circle: its price would be covered.
  const active = props.listings.find(l => l.id === props.selectedId)
  if (active) {
    const at = pixel(active, zoom)
    el.classList.toggle('is-quiet', Math.abs(at.x - g.x) < 100 && Math.abs(at.y - g.y) < 60)
  }
  marker.getElement()?.setAttribute('aria-label', label)
  onActivate(marker, () => openGroup(g.items))
  groups.push({ ids: new Set(g.items.map(l => l.id)), marker, el })
}

// Zooms until the group fits the visible part of the map, always at least one
// level so a click never looks ignored.
function openGroup(items: Listing[]) {
  if (!L || !map) return
  // The bubble is about to go; keep keyboard users on the map.
  if (map.getContainer().contains(document.activeElement)) map.getContainer().focus({ preventScroll: true })
  const inset = props.bottomInset ?? 0
  const bounds = L.latLngBounds(items.map(l => [l.lat, l.lng] as [number, number]))
  const fit = map.getBoundsZoom(bounds, false, L.point(112, 112 + inset))
  const zoom = Math.min(FAN_ZOOM, Math.max(fit, map.getZoom() + 1))
  // Centred on the area above the results sheet, not on the whole map.
  const centre = map.project(bounds.getCenter(), zoom).add([0, inset / 2])
  map.setView(map.unproject(centre, zoom), zoom)
}

function applyStates() {
  for (const [id, { marker, el }] of layers) {
    const active = id === props.selectedId
    const hover = id === props.hoveredId
    el.classList.toggle('is-active', active)
    el.classList.toggle('is-hover', hover && !active)
    marker.setZIndexOffset(active ? 1000 : hover ? 500 : 0)
  }
  // A hovered card whose dot is inside a group lights up the group.
  for (const { ids, el } of groups) el.classList.toggle('is-hover', !!props.hoveredId && ids.has(props.hoveredId))
}

// What covers the map: on desktop the floating filters above and the controls
// below; on phones the results sheet.
function padding() {
  return compact ? { top: 70, bottom: 40 + (props.bottomInset ?? 0) } : { top: 140, bottom: 50 }
}

function fitToResults() {
  if (!L || !map) return
  quiet()
  if (!props.listings.length) {
    map.setView(BOQUETE_CENTER, 13)
    return
  }
  const bounds = L.latLngBounds(props.listings.map(l => [l.lat, l.lng] as [number, number]))
  const pad = padding()
  map.fitBounds(bounds, { paddingTopLeft: [60, pad.top], paddingBottomRight: [70, pad.bottom], maxZoom: 15 })
}

function revealSelected() {
  if (!map || !props.selectedId) return
  const l = props.listings.find(x => x.id === props.selectedId)
  if (!l) return
  quiet()
  const pad = padding()
  // Also clear of the preview card on phones and of "search this area" on desktop.
  map.panInside([l.lat, l.lng], { paddingTopLeft: [70, compact ? 150 : 170], paddingBottomRight: [90, pad.bottom + (compact ? 280 : 110)] })
}

watch(() => props.listings, syncMarkers)
watch(() => props.hoveredId, applyStates)
watch(() => props.selectedId, () => {
  syncGroups()
  revealSelected()
})
watch(() => props.fitKey, fitToResults)
watch(() => props.residentialId, applyResidential)
watch(view, setBase)

onMounted(async () => {
  if (!mapEl.value) return
  try {
    L = await loadLeaflet()
    map = L.map(mapEl.value, { zoomControl: false, scrollWheelZoom: true, attributionControl: true })
      .setView(props.initialView ?? BOQUETE_CENTER, props.initialView?.zoom ?? 13)
    zoomControl = L.control.zoom().addTo(map)
    mq = window.matchMedia('(max-width: 880px)')
    mq.addEventListener('change', syncCompact)
    syncCompact()
    void setBase()

    map.on('click', () => {
      legendOpen.value = false
      emit('select', null)
    })
    map.on('zoomend', syncGroups)
    map.on('moveend', () => {
      if (performance.now() < quietUntil) return
      const b = map!.getBounds()
      emit('moved', { south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() })
    })

    syncMarkers()
    addExtras()
    if (!props.initialView) {
      fitToResults()
      if (props.selectedId) revealSelected()
    }

    // The map lives in a flex/grid cell (and a resizable sheet on mobile):
    // keep Leaflet's cached size in step with it.
    ro = new ResizeObserver(() => {
      quiet()
      map?.invalidateSize()
    })
    ro.observe(mapEl.value)
    ready.value = true
  }
  catch (err) {
    console.error('No se pudo cargar el mapa:', err)
  }
})

onBeforeUnmount(() => {
  ro?.disconnect()
  mq?.removeEventListener('change', syncCompact)
  map?.remove()
  map = null
  layers.clear()
  groups = []
  residentialEls.clear()
})
</script>

<template>
  <div class="lmap-wrap">
    <div ref="mapEl" class="lmap" :style="{ '--lmap-inset': `${bottomInset ?? 0}px` }" data-lenis-prevent :aria-label="lang === 'en' ? 'Map of listings' : 'Mapa de propiedades'" role="region" />
    <button
      v-if="ready && legend.length"
      type="button"
      class="lmap-legend-toggle"
      :class="{ 'is-open': legendOpen }"
      :aria-expanded="legendOpen"
      aria-controls="lmap-legend"
      @click="legendOpen = !legendOpen"
    >
      {{ lang === 'en' ? 'Legend' : 'Leyenda' }}
      <Icon name="chevron-down" :size="15" />
    </button>
    <ul v-if="ready && legend.length" id="lmap-legend" class="lmap-legend" :class="{ 'is-open': legendOpen }" :aria-label="lang === 'en' ? 'Map legend' : 'Leyenda del mapa'">
      <li v-for="item in legend" :key="item.key">
        <span class="lpin-icon" :class="`is-${item.key}`" :style="`--kc:${item.color}`"><Icon :name="item.icon" :size="13" /></span>
        {{ t(item.label) }}
      </li>
    </ul>
    <button v-if="ready" type="button" class="lmap-view" @click="view = view === 'map' ? 'satellite' : 'map'">
      <Icon name="layers" :size="16" />
      {{ view === 'map' ? (lang === 'en' ? 'Satellite' : 'Satélite') : (lang === 'en' ? 'Map' : 'Mapa') }}
    </button>
    <div v-if="!ready" class="lmap-loading" aria-hidden="true">
      {{ lang === 'en' ? 'Loading map…' : 'Cargando mapa…' }}
    </div>
  </div>
</template>

<style>
/* Unscoped: Leaflet builds the marker DOM outside Vue's tree. */
.lmap-wrap { position: relative; width: 100%; height: 100%; }
.lmap {
  width: 100%;
  height: 100%;
  background: var(--color-sand-deep);
  isolation: isolate;
}
.lmap-loading {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 14px;
  font-weight: 600;
  color: var(--color-ink-soft);
  background: var(--color-sand-deep);
}
/* The bottom controls (attribution, Google logo) sit above the mobile results
   sheet instead of under it. */
.lmap .leaflet-bottom { bottom: var(--lmap-inset, 0px); }
@media (min-width: 881px) { .lmap .leaflet-right { right: 26px; } }
.lmap .leaflet-control-attribution { font-size: 10px; background: rgba(245,240,232,.85); }
.lmap .leaflet-bar { border: none; box-shadow: 0 2px 8px rgba(37,29,20,.2); }
.lmap .leaflet-bar a { background: var(--color-white); color: var(--color-ink); border-color: var(--color-border-soft); }

.lpin-wrap { background: transparent; border: none; }
.lpin {
  position: absolute;
  left: 0;
  top: 0;
  transform: translate(-50%, -50%);
  cursor: pointer;
}
/* Invisible hit area a little bigger than the pin, for fingers. */
.lpin::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 26px;
  height: 26px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
}
/* A price with its dot: the dot sits on the place, the price floats above. */
.lpin--price { display: grid; place-items: center; width: 0; height: 0; transform: none; }
.lpin--price::before { left: 0; top: -18px; width: 84px; height: 56px; border-radius: 16px; }
.lpin-pill {
  position: absolute;
  bottom: 13px;
  height: 30px;
  padding: 0 12px;
  border-radius: 9px;
  background: #fff;
  color: var(--color-ink);
  font-family: var(--font-display);
  font-weight: 800;
  font-size: 14px;
  line-height: 30px;
  white-space: nowrap;
  box-shadow: 0 0 0 1px rgba(37,29,20,.08), 0 4px 12px rgba(37,29,20,.2);
  transform-origin: 50% 100%;
  transition: transform .18s var(--ease-out), opacity .15s ease, background-color .15s ease, color .15s ease;
}
.lpin-pill small { font-size: 12.5px; font-weight: 600; }
.lpin-pill::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -4px;
  width: 9px;
  height: 9px;
  margin-left: -4.5px;
  border-radius: 0 0 2px;
  background: inherit;
  transform: rotate(45deg);
}
.lpin-dot {
  position: absolute;
  display: grid;
  place-items: center;
  width: 13px;
  height: 13px;
  border: 2px solid #fff;
  border-radius: 50%;
  background: var(--kc);
  color: #fff;
  box-shadow: 0 1px 4px rgba(37,29,20,.4);
}
.lpin--group .lpin-dot { width: 28px; height: 28px; font-family: var(--font-display); font-weight: 800; font-size: 13px; line-height: 1; }
.lpin--group .lpin-pill { bottom: 21px; }
.lpin--group::before { top: -18px; width: 100px; height: 70px; }
.lpin--price.is-quiet::before { top: 0; width: 28px; height: 28px; }
.lpin--price.is-quiet:not(.is-active, .is-hover, :hover) .lpin-pill { opacity: 0; pointer-events: none; }
.lpin--price:hover .lpin-pill, .lpin--price.is-hover .lpin-pill, .lpin--price.is-active .lpin-pill { background: var(--kc); color: #fff; }
.lpin--price.is-hover .lpin-pill { transform: scale(1.08); }
.lpin--price.is-active .lpin-pill { transform: scale(1.16); }

/* Name of an icon pin: floats above it on hover/selection. */
.lpin-label {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 10px);
  padding: 5px 9px;
  border-radius: 999px;
  background: var(--kc);
  color: #fff;
  font-family: var(--font-display);
  font-weight: 800;
  font-size: 12.5px;
  line-height: 1;
  white-space: nowrap;
  border: 2px solid #fff;
  box-shadow: 0 2px 6px rgba(37,29,20,.35);
  opacity: 0;
  transform: translate(-50%, 4px);
  pointer-events: none;
  transition: opacity .15s ease, transform .18s var(--ease-out);
}
/* Little pointer under the pill, aimed at the dot. */
.lpin-label::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -6px;
  width: 8px;
  height: 8px;
  background: inherit;
  border-right: 2px solid #fff;
  border-bottom: 2px solid #fff;
  transform: translateX(-50%) rotate(45deg);
}
.lpin:hover .lpin-label,
.lpin.is-hover .lpin-label,
.lpin.is-active .lpin-label { opacity: 1; transform: translate(-50%, 0); }
/* White on the 360° red falls short of 4.5:1. */
.lpin--icon .lpin-label { background: var(--color-ink); }

/* Icon pins: round for 360° views, square for developments. */
.lpin-icon {
  position: relative;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 2.5px solid #fff;
  border-radius: 50%;
  background: var(--kc);
  color: #fff;
  box-shadow: 0 2px 6px rgba(37,29,20,.5);
  transition: transform .18s var(--ease-out);
}
.lpin-icon.is-res, .is-res .lpin-icon { border-radius: 9px; }
.lpin--icon::before { width: 44px; height: 44px; }
.lpin--icon:hover .lpin-icon, .lpin--icon.is-active .lpin-icon { transform: scale(1.15); }
.lpin-wrap:focus-visible { outline: none; }
.lpin-wrap:focus-visible .lpin-icon, .lpin-wrap:focus-visible .lpin-pill { box-shadow: 0 0 0 4px var(--color-ink), 0 0 0 6px #fff; }
.lpin-wrap:focus-visible .lpin-label { opacity: 1; transform: translate(-50%, 0); }

.lmap-legend, .lmap-legend-toggle, .lmap-view {
  position: absolute;
  z-index: 450;
  border-radius: 12px;
  background: var(--color-white);
  color: var(--color-ink);
  font-size: 13px;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(37,29,20,.25);
}
.lmap-legend { display: grid; gap: 6px; margin: 0; padding: 9px 13px 9px 9px; list-style: none; }
.lmap-legend li { display: flex; align-items: center; gap: 8px; }
.lmap-legend .lpin-icon { width: 24px; height: 24px; border-width: 0; box-shadow: none; }
.lmap-legend .lpin-icon.is-res { border-radius: 7px; }
/* Bottom row on desktop, clear of the filters floating above; the results
   panel rounds over the map's right edge. */
.lmap-legend { top: auto; left: auto; right: 38px; bottom: 34px; }
.lmap-view { left: 54px; bottom: 10px; }
.lmap-view, .lmap-legend-toggle { align-items: center; gap: 6px; min-height: 40px; padding: 0 12px; border: 0; font-family: inherit; cursor: pointer; }
.lmap-view { display: inline-flex; }
.lmap-legend-toggle { display: none; }
.lmap-view:focus-visible, .lmap-legend-toggle:focus-visible { outline: none; box-shadow: var(--shadow-focus); }
/* Leaves the top row to "search this area". */
@media (max-width: 880px) {
  .lmap-legend-toggle { display: inline-flex; top: 66px; left: 12px; }
  .lmap-legend-toggle svg { transition: transform .18s var(--ease-out); }
  .lmap-legend-toggle.is-open svg { transform: rotate(180deg); }
  .lmap-legend { display: none; inset: 112px auto auto 12px; }
  /* Right under the zoom buttons. */
  .lmap-view { inset: 84px 10px auto auto; }
  .lmap-legend.is-open { display: grid; }
}

@media (prefers-reduced-motion: reduce) {
  .lpin-label, .lpin-pill, .lpin-icon, .lmap-legend-toggle svg { transition: none; }
}
</style>
