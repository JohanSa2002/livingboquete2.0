import type { InjectionKey } from 'vue'
import type { LocationQuery } from 'vue-router'
import type { ListingSummary as Listing } from '#shared/types/content'
import { AMEN_LABELS, BOQUETE_ZONES, TYPE_LABELS } from '#shared/utils/constants'
import { PRICE_STEPS } from '#shared/utils/listings'

const SORTS = ['relevancia', 'precio-asc', 'precio-desc', 'recientes'] as const
export type SortKey = typeof SORTS[number]
export type Operation = 'all' | 'rent' | 'sale'
// What is offered, as a visitor thinks of it: land is one more type of property
// for sale, although the catalogue stores it as its own kind.
const TYPES = ['casa', 'apto', 'habitacion', 'terreno'] as const
export type PropertyType = typeof TYPES[number]

// A lat/lng box the visitor asked to search ("Buscar en esta zona").
export interface Bbox { south: number; west: number; north: number; east: number }

export interface MapView { lat: number; lng: number; zoom: number }

export interface ListingFilterState {
  operation: Operation
  types: PropertyType[]
  zones: string[]
  minPrice: number
  maxPrice: number
  minBeds: number
  maxBeds: number
  minBaths: number
  minSqm: number
  minParking: number
  verified: boolean
  titled: boolean
  favorites: boolean
  amen: string[]
}

const emptyState = (): ListingFilterState => ({
  operation: 'all', types: [], zones: [], minPrice: 0, maxPrice: 0, minBeds: 0, maxBeds: 0,
  minBaths: 0, minSqm: 0, minParking: 0, verified: false, titled: false, favorites: false, amen: [],
})

const typeOf = (l: Listing): PropertyType => (l.kind === 'land' ? 'terreno' : l.type)
const operationOf = (l: Listing): Operation => (l.kind === 'rent' ? 'rent' : 'sale')

// --- URL ---------------------------------------------------------------------
// Every search is a shareable link. `tipo` (alquiler | venta | terreno) is what
// the links on the rest of the site and older shared searches use: it is read,
// and written back as `operacion` + `propiedad`.
const OWN_KEYS = ['tipo', 'operacion', 'propiedad', 'zona', 'precio_min', 'precio_max', 'recamaras', 'recamaras_max', 'banos', 'm2_min', 'estacionamientos', 'verificadas', 'titulo', 'favoritas', 'extras', 'orden', 'sel']

function parse(q: LocationQuery) {
  const str = (k: string) => (typeof q[k] === 'string' ? q[k] as string : '')
  const num = (k: string) => Math.max(0, Number(str(k)) || 0)
  const list = (k: string) => str(k).split(',').filter(Boolean)
  const s = emptyState()
  s.operation = str('operacion') === 'alquiler' ? 'rent' : str('operacion') === 'venta' ? 'sale' : 'all'
  s.types = list('propiedad').filter((x): x is PropertyType => (TYPES as readonly string[]).includes(x))
  const legacy = str('tipo')
  if (legacy === 'alquiler') s.operation = 'rent'
  if (legacy === 'venta') Object.assign(s, { operation: 'sale', types: ['casa', 'apto'] })
  if (legacy === 'terreno') Object.assign(s, { operation: 'sale', types: ['terreno'] })
  s.zones = list('zona')
  s.minPrice = num('precio_min')
  s.maxPrice = num('precio_max')
  s.minBeds = num('recamaras')
  s.maxBeds = num('recamaras_max')
  s.minBaths = num('banos')
  s.minSqm = num('m2_min')
  s.minParking = num('estacionamientos')
  s.verified = str('verificadas') === '1'
  s.titled = str('titulo') === '1'
  s.favorites = str('favoritas') === '1'
  s.amen = list('extras')
  const sort: SortKey = SORTS.find(x => x === str('orden')) ?? 'relevancia'
  return { state: s, sort, sel: str('sel') || null }
}

function serialize(s: ListingFilterState, sort: SortKey, sel: string | null) {
  const q: Record<string, string> = {}
  if (s.operation !== 'all') q.operacion = s.operation === 'rent' ? 'alquiler' : 'venta'
  if (s.types.length) q.propiedad = s.types.join(',')
  if (s.zones.length) q.zona = s.zones.join(',')
  for (const [key, value] of [['precio_min', s.minPrice], ['precio_max', s.maxPrice], ['recamaras', s.minBeds], ['recamaras_max', s.maxBeds], ['banos', s.minBaths], ['m2_min', s.minSqm], ['estacionamientos', s.minParking]] as const) {
    if (value) q[key] = String(value)
  }
  if (s.verified) q.verificadas = '1'
  if (s.titled) q.titulo = '1'
  if (s.favorites) q.favoritas = '1'
  if (s.amen.length) q.extras = s.amen.join(',')
  if (sort !== 'relevancia') q.orden = sort
  if (sel) q.sel = sel
  return q
}

// Filter state for /propiedades, seeded from the URL so the first render is
// server-side. Every change is written back with router.replace (no history
// spam) and filtering itself is client-side: the whole catalogue is small and
// already loaded.
export function useListingFilters(listings: Ref<Listing[]>) {
  const route = useRoute()
  const router = useRouter()
  const { lang } = useLocale()
  const favorites = useFavorites()

  const initial = parse(route.query)
  const state = reactive<ListingFilterState>(initial.state)
  const sort = ref<SortKey>(initial.sort)
  const selectedId = ref<string | null>(initial.sel)
  const bbox = ref<Bbox | null>(null)

  // --- Matching ---
  function matches(l: Listing, s: ListingFilterState) {
    if (s.operation !== 'all' && operationOf(l) !== s.operation) return false
    if (s.types.length && !s.types.includes(typeOf(l))) return false
    if (s.zones.length && !s.zones.includes(l.zone)) return false
    if (s.minPrice && l.price < s.minPrice) return false
    if (s.maxPrice && l.price > s.maxPrice) return false
    if (s.minBeds || s.maxBeds || s.minBaths || s.minParking) {
      if (l.kind === 'land') return false
      if (l.beds < s.minBeds || (s.maxBeds && l.beds > s.maxBeds)) return false
      if (l.baths < s.minBaths || l.parking < s.minParking) return false
    }
    // Homes are compared by what is built; land, by the plot.
    if (s.minSqm && (l.kind === 'land' ? l.sqmLot : l.sqmBuilt) < s.minSqm) return false
    if (s.verified && !l.verified) return false
    if (s.titled && (l.kind === 'rent' || l.title !== 'titulo')) return false
    if (s.amen.some(a => !l.amen.includes(a))) return false
    if (s.favorites && !favorites.has(l.id)) return false
    const b = bbox.value
    return !b || (l.lat >= b.south && l.lat <= b.north && l.lng >= b.west && l.lng <= b.east)
  }

  const results = computed(() => {
    const score = (l: Listing) => (l.featured ? 2 : 0) + (l.verified ? 1 : 0)
    return listings.value
      .map((l, i) => ({ l, i }))
      .filter(({ l }) => matches(l, state))
      .sort((a, b) => {
        if (sort.value === 'precio-asc') return a.l.price - b.l.price
        if (sort.value === 'precio-desc') return b.l.price - a.l.price
        if (sort.value === 'recientes') return b.i - a.i
        return score(b.l) - score(a.l) || a.i - b.i
      })
      .map(({ l }) => l)
  })

  // How many results a choice would give, with every other filter as it is.
  const countWith = (patch: Partial<ListingFilterState>) => {
    const s = { ...state, ...patch }
    return listings.value.reduce((n, l) => n + Number(matches(l, s)), 0)
  }

  // --- Options that exist in the catalogue ---
  const typeOptions = computed(() => {
    const present = new Set(listings.value.filter(l => state.operation === 'all' || operationOf(l) === state.operation).map(typeOf))
    return TYPES.filter(x => present.has(x) || state.types.includes(x))
  })
  const amenOptions = computed(() => {
    const seen = new Set(listings.value.flatMap(l => l.amen))
    return Object.keys(AMEN_LABELS).filter(a => seen.has(a))
  })

  // --- Changes ---
  // A monthly rent and an asking price can't share a range, so prices only make
  // sense once it is clear which one is meant.
  const priceMode = computed<'rent' | 'sale' | null>(() => {
    if (state.operation !== 'all') return state.operation
    if (!state.types.length) return null
    if (state.types.every(x => x === 'terreno')) return 'sale'
    return state.types.every(x => x === 'habitacion') ? 'rent' : null
  })
  const priceSteps = computed(() => {
    if (!priceMode.value) return []
    const onlyLand = state.types.length > 0 && state.types.every(x => x === 'terreno')
    return PRICE_STEPS[onlyLand ? 'land' : priceMode.value]
  })
  const hasRooms = computed(() => !state.types.length || state.types.some(x => x !== 'terreno'))

  // Drops what the change left without meaning instead of filtering by it.
  function change(run: () => void) {
    const mode = priceMode.value
    run()
    if (priceMode.value !== mode) state.minPrice = state.maxPrice = 0
    if (!hasRooms.value) state.minBeds = state.maxBeds = state.minBaths = state.minParking = 0
    if (state.operation === 'rent') state.titled = false
  }
  function setOperation(op: Operation) {
    change(() => {
      state.operation = op
      const gone = op === 'rent' ? 'terreno' : op === 'sale' ? 'habitacion' : null
      state.types = state.types.filter(x => x !== gone)
    })
  }
  const flip = <T>(list: T[], item: T) => (list.includes(item) ? list.filter(x => x !== item) : [...list, item])
  const toggleType = (x: PropertyType) => change(() => { state.types = flip(state.types, x) })
  const toggleZone = (id: string) => { state.zones = flip(state.zones, id) }
  const toggleAmen = (a: string) => { state.amen = flip(state.amen, a) }
  function reset() {
    Object.assign(state, emptyState())
    bbox.value = null
  }

  // --- Labels ---
  const typeLabel = (x: PropertyType) => (x === 'terreno' ? (lang.value === 'en' ? 'Land' : 'Terreno') : TYPE_LABELS[x]![lang.value])
  const zoneLabel = (id: string) => BOQUETE_ZONES.find(z => z.id === id)?.name ?? id
  const priceLabel = computed(() => {
    const en = lang.value === 'en'
    const usd = (v: number) => `$${v.toLocaleString('en-US')}`
    const unit = priceMode.value === 'rent' ? (en ? '/mo' : '/mes') : ''
    const { minPrice: min, maxPrice: max } = state
    if (min && max) return `${usd(min)} – ${usd(max)}${unit}`
    if (max) return `${en ? 'Up to' : 'Hasta'} ${usd(max)}${unit}`
    return min ? `${en ? 'From' : 'Desde'} ${usd(min)}${unit}` : ''
  })
  const bedsLabel = computed(() => {
    const { minBeds: min, maxBeds: max } = state
    if (!min && !max) return ''
    const range = min && max ? (min === max ? `${min}` : `${min}–${max}`) : min ? `${min}+` : `${lang.value === 'en' ? 'up to' : 'hasta'} ${max}`
    return `${range} ${lang.value === 'en' ? 'beds' : 'rec.'}`
  })

  // What is narrowing the list right now, each removable on its own.
  const applied = computed(() => {
    const en = lang.value === 'en'
    const chips: { key: string; label: string; clear: () => void }[] = []
    const add = (on: unknown, key: string, label: string, clear: () => void) => { if (on) chips.push({ key, label, clear }) }
    add(state.favorites, 'fav', en ? 'Saved' : 'Favoritas', () => { state.favorites = false })
    add(state.operation !== 'all', 'op', state.operation === 'rent' ? (en ? 'Rent' : 'Alquiler') : (en ? 'Sale' : 'Venta'), () => setOperation('all'))
    for (const x of state.types) add(true, `type-${x}`, typeLabel(x), () => toggleType(x))
    for (const z of state.zones) add(true, `zone-${z}`, zoneLabel(z), () => toggleZone(z))
    add(priceLabel.value, 'price', priceLabel.value, () => { state.minPrice = state.maxPrice = 0 })
    add(bedsLabel.value, 'beds', bedsLabel.value, () => { state.minBeds = state.maxBeds = 0 })
    add(state.minBaths, 'baths', `${state.minBaths}+ ${en ? 'baths' : 'baños'}`, () => { state.minBaths = 0 })
    add(state.minSqm, 'sqm', `${en ? 'From' : 'Desde'} ${state.minSqm.toLocaleString('en-US')} m²`, () => { state.minSqm = 0 })
    add(state.minParking, 'parking', `${state.minParking}+ ${en ? 'parking' : 'estac.'}`, () => { state.minParking = 0 })
    add(state.verified, 'verified', en ? 'Verified' : 'Verificadas', () => { state.verified = false })
    add(state.titled, 'titled', en ? 'Titled' : 'Con título', () => { state.titled = false })
    for (const a of state.amen) add(true, `amen-${a}`, AMEN_LABELS[a]?.[lang.value] ?? a, () => toggleAmen(a))
    add(bbox.value, 'area', en ? 'Map area' : 'Zona del mapa', () => { bbox.value = null })
    return chips
  })

  // How many of them live behind "Más filtros".
  const moreCount = computed(() => [state.minBaths, state.minSqm, state.minParking, state.verified, state.titled].filter(Boolean).length + state.amen.length)

  // --- State <-> URL ---
  const own = new Set<string>()
  const key = (q: Record<string, string>) => new URLSearchParams(q).toString()
  function write() {
    const mine = serialize(state, sort.value, selectedId.value)
    const others = Object.fromEntries(Object.entries(route.query).filter(([k]) => !OWN_KEYS.includes(k)))
    const current = Object.fromEntries(Object.entries(route.query).filter(([k]) => OWN_KEYS.includes(k)))
    if (key(current as Record<string, string>) === key(mine)) return
    own.add(key(mine))
    void router.replace({ query: { ...others, ...mine } })
  }
  watch([state, sort, selectedId], write)
  // A change that did not start here: a link to another search, or going back.
  watch(() => route.query, (q, old) => {
    // Leaving the full-screen map on a phone keeps what was filtered in it.
    if (old.mapa && !q.mapa) return write()
    const next = parse(q)
    const nextKey = key(serialize(next.state, next.sort, next.sel))
    if (own.delete(nextKey) || nextKey === key(serialize(state, sort.value, selectedId.value))) return
    Object.assign(state, next.state)
    sort.value = next.sort
    selectedId.value = next.sel
  })

  return {
    state, sort, selectedId, bbox, results, countWith, typeOptions, amenOptions, priceMode, priceSteps, hasRooms,
    setOperation, toggleType, toggleZone, toggleAmen, reset, typeLabel, priceLabel, bedsLabel, applied, moreCount,
  }
}

// Shared with the filter bar, its popovers and the phone dialog.
export const LISTING_FILTERS: InjectionKey<ReturnType<typeof useListingFilters>> = Symbol('listing-filters')
