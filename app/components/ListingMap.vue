<script setup lang="ts">
import { h, render } from 'vue'
import type { ListingSummary as Listing } from '#shared/types/content'
import type { MainMapData, MapLegendEntry } from '#shared/types/mainMap'
import type { Bbox, MapView } from '~/composables/useListingFilters'
import type { BaseView } from '~/utils/addBaseLayer'
import Icon from '~/components/Icon.vue'
import type { PointGroup } from '~/utils/groupByDistance'
import { BOQUETE_CENTER, LISTING_KINDS, formatListingPrice, kindMeta } from '#shared/utils/listings'

// Explorer map: every listing is its price, floating above a dot on its place
// and coloured by kind, over a nearly colourless street map (with a switch to
// satellite; see addBaseLayer), plus icon pins for 360° views and developments.
// Leaflet is loaded client-side only. Prices that would overlap at the current
// zoom become one white marker ("desde $600" over how many there are) that opens
// on click. Approximate-location listings also get a ~300 m area. The selected
// listing's card goes in the `popup` slot, beside its marker.
const props = defineProps<{
  listings: Listing[]
  selectedId: string | null
  hoveredId: string | null
  // 360° views and developments drawn on top of the listings.
  extras: MainMapData
  residentialId: string | null
  // Bumped by the parent whenever filters change: re-fit the view to results.
  fitKey: number
  // Phones: the map fills the screen, with the filters over its top and the
  // selected listing in a panel at the bottom instead of beside the marker.
  compact?: boolean
  // Pixels at the bottom covered by that panel.
  bottomInset?: number
  // Whether the map has the page to itself (desktop).
  expanded?: boolean
  // Where to open instead of fitting the results (coming back from a listing).
  initialView?: MapView | null
}>()
const emit = defineEmits<{ select: [id: string | null]; moved: [bbox: Bbox]; panorama: [id: string]; residential: [id: string]; hover: [id: string | null]; expand: [] }>()

const { lang, t } = useLocale()
const mapEl = ref<HTMLElement | null>(null)
const ready = ref(false)
const view = ref<BaseView>('map')
const legend = computed(() => [
  { key: 'rent', label: lang.value === 'en' ? 'Rent' : 'Alquiler', color: LISTING_KINDS[0]!.color },
  { key: 'sale', label: lang.value === 'en' ? 'Homes for sale' : 'Casas en venta', color: LISTING_KINDS[1]!.color },
  { key: 'land', label: lang.value === 'en' ? 'Land' : 'Terrenos', color: LISTING_KINDS[2]!.color },
  ...(props.extras.panoramicPoints.length ? [{ key: 'pano', ...props.extras.legend.panoramic, label: t(props.extras.legend.panoramic.label) }] : []),
  ...(props.extras.residentials.length ? [{ key: 'res', ...props.extras.legend.residential, label: t(props.extras.legend.residential.label) }] : []),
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
  // The next selection comes from the list: bring its marker to the middle.
  centreNext: () => { centreNext = true },
})
let centreNext = false
let ro: ResizeObserver | null = null
const layers = new Map<string, { marker: import('leaflet').Marker; circle?: import('leaflet').Circle; el: HTMLElement }>()
const legendOpen = ref(false)
const zoomBy = (d: number) => map?.setZoom(map.getZoom() + d)

// The lot size that formatListingPrice adds to land is on the card.
const pinPrice = (l: Listing) => formatListingPrice({ ...l, sqmLot: 0 }, lang.value, true)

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
    marker.on('mouseover', () => emit('hover', l.id))
    marker.on('mouseout', () => emit('hover', null))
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
  // Said once, below, for screen readers; here the unit would only add width.
  el.firstElementChild!.textContent = pinPrice(cheapest).split('/')[0]!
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
  // Centred on the area above the panel, not on the whole map.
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

let fitPending = false
function fitToResults() {
  if (!L || !map) return
  // Hidden (the list has the page to itself): wait until it has a size.
  if (!mapEl.value?.offsetWidth) {
    fitPending = true
    return
  }
  fitPending = false
  quiet()
  if (!props.listings.length) {
    map.setView(BOQUETE_CENTER, 13)
    return
  }
  const narrow = mapEl.value.offsetWidth < 520
  const bounds = L.latLngBounds(props.listings.map(l => [l.lat, l.lng] as [number, number]))
  map.fitBounds(bounds, { paddingTopLeft: [narrow ? 30 : 60, props.compact ? 130 : 64], paddingBottomRight: [narrow ? 30 : 84, 48 + (props.bottomInset ?? 0)], maxZoom: 15 })
}

// --- Selected listing --------------------------------------------------------
const POPUP = { width: 268, height: 386 }
const popupEl = shallowRef<HTMLElement | null>(null)
let popup: import('leaflet').Popup | null = null
function syncPopup() {
  popup?.remove()
  popup = null
  popupEl.value = null
  const marker = props.selectedId ? layers.get(props.selectedId)?.marker : null
  if (!L || !map || !marker || props.compact) return
  const el = document.createElement('div')
  popup = L.popup({ className: 'lpop', closeButton: false, autoClose: false, closeOnClick: false, closeOnEscapeKey: false, autoPan: false, minWidth: POPUP.width, maxWidth: POPUP.width, offset: [0, -44] })
    .setLatLng(marker.getLatLng())
    .setContent(el)
    .openOn(map)
  popupEl.value = el
}

// Moves the map just enough to see the marker and its card, or to centre them.
let revealPending = false
function revealSelected() {
  const marker = props.selectedId ? layers.get(props.selectedId)?.marker : null
  // Hidden for now: done as soon as it is shown.
  revealPending = !!marker && !mapEl.value?.offsetWidth
  if (!map || !marker || revealPending) return
  const centre = centreNext
  centreNext = false
  const size = map.getSize()
  const p = map.latLngToContainerPoint(marker.getLatLng())
  const room = props.compact
    ? { left: 60, right: 84, top: 180, bottom: 40 + (props.bottomInset ?? 0) }
    : { left: POPUP.width / 2 + 14, right: POPUP.width / 2 + (size.x > 400 ? 66 : 14), top: POPUP.height + 14, bottom: 24 }
  const within = (v: number, from: number, to: number) => (centre || from > to ? (from + to) / 2 : Math.min(to, Math.max(from, v)))
  const to = { x: within(p.x, room.left, size.x - room.right), y: from(p.y) }
  function from(v: number) {
    // A map too short for the card keeps its top, with the price, in view.
    return room.top > size.y - room.bottom ? Math.min(room.top, size.y - 12) : within(v, room.top, size.y - room.bottom)
  }
  if (Math.hypot(p.x - to.x, p.y - to.y) < 2) return
  quiet()
  map.panBy([p.x - to.x, p.y - to.y], { duration: 0.28 })
}

watch(() => props.listings, syncMarkers)
watch(() => props.hoveredId, applyStates)
watch(() => [props.selectedId, props.compact], () => {
  syncGroups()
  syncPopup()
  revealSelected()
})
// The panel says how tall it is once it is on screen.
watch(() => props.bottomInset, (px) => { if (px) revealSelected() })
watch(() => props.fitKey, fitToResults)
watch(() => props.residentialId, applyResidential)
watch(view, setBase)

onMounted(async () => {
  if (!mapEl.value) return
  try {
    L = await loadLeaflet()
    map = L.map(mapEl.value, { zoomControl: false, scrollWheelZoom: true, attributionControl: true })
      .setView(props.initialView ?? BOQUETE_CENTER, props.initialView?.zoom ?? 13)
    void setBase()

    map.on('click', () => {
      legendOpen.value = false
      emit('select', null)
    })
    map.on('zoomend', () => {
      syncGroups()
      // Listings at one spot fan out at the closest zoom: follow the marker.
      const marker = props.selectedId ? layers.get(props.selectedId)?.marker : null
      if (marker) popup?.setLatLng(marker.getLatLng())
    })
    map.on('moveend', () => {
      if (performance.now() < quietUntil) return
      const b = map!.getBounds()
      emit('moved', { south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() })
    })

    syncMarkers()
    addExtras()
    if (!props.initialView) {
      fitToResults()
    }
    if (props.selectedId) {
      syncPopup()
      if (!props.initialView) revealSelected()
    }

    // The map's column is resizable, and it can be hidden: keep Leaflet's cached
    // size in step with it.
    ro = new ResizeObserver(() => {
      if (!mapEl.value?.offsetWidth) return
      quiet()
      map?.invalidateSize({ animate: false })
      if (fitPending) fitToResults()
      if (revealPending) revealSelected()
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
  popupEl.value = null
  map?.remove()
  map = null
  layers.clear()
  groups = []
  residentialEls.clear()
})
</script>

<template>
  <div class="lmap-wrap" :class="{ 'is-compact': compact }">
    <div ref="mapEl" class="lmap" :style="{ '--lmap-inset': `${bottomInset ?? 0}px` }" data-lenis-prevent :aria-label="lang === 'en' ? 'Map of listings' : 'Mapa de propiedades'" role="region" />
    <Teleport v-if="popupEl" :to="popupEl"><slot name="popup" /></Teleport>

    <div v-if="ready" class="lmap-tools">
      <button v-if="!compact" type="button" class="lmap-tool" :aria-label="expanded ? (lang === 'en' ? 'Shrink map' : 'Contraer mapa') : (lang === 'en' ? 'Expand map' : 'Expandir mapa')" :title="expanded ? (lang === 'en' ? 'Shrink map' : 'Contraer mapa') : (lang === 'en' ? 'Expand map' : 'Expandir mapa')" @click="emit('expand')">
        <Icon :name="expanded ? 'collapse' : 'expand'" :size="18" />
      </button>
      <div class="lmap-pair">
        <button type="button" class="lmap-tool" :aria-label="lang === 'en' ? 'Zoom in' : 'Acercar'" @click="zoomBy(1)"><Icon name="plus" :size="19" /></button>
        <button type="button" class="lmap-tool" :aria-label="lang === 'en' ? 'Zoom out' : 'Alejar'" @click="zoomBy(-1)"><Icon name="minus" :size="19" /></button>
      </div>
      <button type="button" class="lmap-tool" :aria-label="lang === 'en' ? 'Centre on the results' : 'Centrar en los resultados'" :title="lang === 'en' ? 'Centre on the results' : 'Centrar en los resultados'" @click="fitToResults"><Icon name="locate" :size="19" /></button>
      <button type="button" class="lmap-tool" :aria-pressed="view === 'satellite'" :aria-label="lang === 'en' ? 'Satellite view' : 'Vista satélite'" :title="lang === 'en' ? 'Satellite view' : 'Vista satélite'" @click="view = view === 'map' ? 'satellite' : 'map'"><Icon name="layers" :size="19" /></button>
    </div>

    <div v-if="ready" class="lmap-key">
      <ul v-if="legendOpen" id="lmap-legend" :aria-label="lang === 'en' ? 'Map legend' : 'Leyenda del mapa'">
        <li v-for="item in legend" :key="item.key">
          <span v-if="'icon' in item" class="lpin-icon" :class="`is-${item.key}`" :style="`--kc:${item.color}`"><Icon :name="item.icon" :size="12" /></span>
          <span v-else class="lmap-swatch" :style="`background:${item.color}`" />
          {{ item.label }}
        </li>
      </ul>
      <button type="button" :aria-expanded="legendOpen" aria-controls="lmap-legend" @click="legendOpen = !legendOpen">
        <span class="lmap-dots" aria-hidden="true"><i v-for="k in legend.slice(0, 3)" :key="k.key" :style="`background:${k.color}`" /></span>
        {{ lang === 'en' ? 'Legend' : 'Leyenda' }}
      </button>
    </div>
    <div v-if="!ready" class="lmap-loading skeleton" aria-hidden="true" />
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
.lmap-loading { position: absolute; inset: 0; border-radius: 0; }
/* The bottom controls (attribution, Google logo) sit above the phone
   panel instead of under it. */
.lmap .leaflet-bottom { bottom: var(--lmap-inset, 0px); }
.lmap .leaflet-control-attribution { font-size: 10px; background: rgba(245, 242, 233,.85); }
.lpop { margin: 0; font-family: var(--font-body); }
.lpop .leaflet-popup-content-wrapper { padding: 0; border-radius: 18px; background: none; box-shadow: none; }
.lpop .leaflet-popup-content { margin: 0; font: inherit; line-height: inherit; }
.lpop .leaflet-popup-content p { margin: 0; }
.lpop .leaflet-popup-tip-container { display: none; }
.lpop .leaflet-popup-content a { color: inherit; }
.lpop .leaflet-popup-content .lcard-cta { color: #fff; }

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
  padding: 0 11px;
  border-radius: 10px;
  background: var(--kc);
  color: #fff;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 13.5px;
  line-height: 30px;
  white-space: nowrap;
  box-shadow: 0 0 0 1.5px #fff, 0 4px 10px rgba(41, 40, 32, .22);
  transform-origin: 50% 100%;
  transition: transform .18s var(--ease-out), opacity .15s ease, background-color .15s ease, color .15s ease;
}
.lpin--group .lpin-pill { background: #fff; color: var(--color-ink); box-shadow: 0 0 0 1px var(--color-border), 0 4px 10px rgba(41, 40, 32, .16); }
.lpin-pill small { font-size: 12.5px; font-weight: 500; }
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
  box-shadow: 0 1px 4px rgba(41, 40, 32,.4);
}
.lpin--group .lpin-dot { width: 28px; height: 28px; font-family: var(--font-display); font-weight: 800; font-size: 13px; line-height: 1; }
.lpin--group .lpin-pill { bottom: 21px; }
.lpin--group::before { top: -18px; width: 100px; height: 70px; }
.lpin--price.is-quiet::before { top: 0; width: 28px; height: 28px; }
.lpin--price.is-quiet:not(.is-active, .is-hover, :hover) .lpin-pill { opacity: 0; pointer-events: none; }
.lpin--price:hover .lpin-pill, .lpin--price.is-hover .lpin-pill, .lpin--price.is-active .lpin-pill { background: var(--color-ink); color: #fff; }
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
  box-shadow: 0 2px 6px rgba(41, 40, 32,.35);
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
  box-shadow: 0 2px 6px rgba(41, 40, 32,.5);
  transition: transform .18s var(--ease-out);
}
.lpin-icon.is-res, .is-res .lpin-icon { border-radius: 9px; }
.lpin--icon::before { width: 44px; height: 44px; }
.lpin--icon:hover .lpin-icon, .lpin--icon.is-active .lpin-icon { transform: scale(1.15); }
.lpin-wrap:focus-visible { outline: none; }
.lpin-wrap:focus-visible .lpin-icon, .lpin-wrap:focus-visible .lpin-pill { box-shadow: 0 0 0 4px var(--color-ink), 0 0 0 6px #fff; }
.lpin-wrap:focus-visible .lpin-label { opacity: 1; transform: translate(-50%, 0); }

/* --- Controls --- */
.lmap-tools { position: absolute; top: 14px; right: 14px; z-index: 450; display: grid; gap: 8px; }
.is-compact .lmap-tools { top: 84px; }
.lmap-pair { display: grid; border-radius: 14px; background: var(--color-white); box-shadow: 0 3px 12px -2px rgba(41, 40, 32, .22); }
.lmap-tool {
  display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 14px;
  background: var(--color-white); color: var(--color-ink); box-shadow: 0 3px 12px -2px rgba(41, 40, 32, .22); cursor: pointer; touch-action: manipulation;
  transition: background-color .15s ease, color .15s ease;
}
.lmap-pair .lmap-tool { box-shadow: none; }
.lmap-pair .lmap-tool + .lmap-tool { border-top: 1px solid var(--color-border-soft); border-radius: 0 0 14px 14px; }
.lmap-tool[aria-pressed='true'] { background: var(--color-forest); color: var(--color-white); }
.lmap-tool:focus-visible, .lmap-key button:focus-visible { border-radius: 14px; box-shadow: var(--shadow-focus); }
.lmap-key { position: absolute; left: 14px; bottom: calc(14px + var(--lmap-inset, 0px)); z-index: 450; display: grid; justify-items: start; gap: 8px; font-size: 13px; font-weight: 600; color: var(--color-ink); }
.lmap-key ul { display: grid; gap: 9px; margin: 0; padding: 13px 16px 13px 13px; border-radius: 14px; background: var(--color-white); box-shadow: 0 3px 12px -2px rgba(41, 40, 32, .22); list-style: none; }
.lmap-key li { display: flex; align-items: center; gap: 9px; }
.lmap-key .lpin-icon { width: 22px; height: 22px; border-width: 0; box-shadow: none; }
.lmap-key .lpin-icon.is-res { border-radius: 7px; }
.lmap-swatch { width: 22px; height: 14px; border-radius: 5px; }
.lmap-key button { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 13px; border: 0; border-radius: 14px; background: var(--color-white); color: inherit; box-shadow: 0 3px 12px -2px rgba(41, 40, 32, .22); font: inherit; cursor: pointer; }
.lmap-dots { display: flex; gap: 3px; }
.lmap-dots i { width: 8px; height: 8px; border-radius: 50%; }
@media (pointer: coarse) { .lmap-key button { min-height: 44px; } }
@media (hover: hover) and (pointer: fine) { .lmap-tool:not([aria-pressed='true']):hover, .lmap-key button:hover { color: var(--color-forest); background: var(--color-cream); } }

@media (prefers-reduced-motion: reduce) {
  .lpin-label, .lpin-pill, .lpin-icon { transition: none; }
}
</style>
