import type * as Leaflet from 'leaflet'
import { MAP_TILES } from '#shared/utils/listings'

export const GOOGLE_TILE_ORIGIN = 'https://tile.googleapis.com'

// Base map for every Leaflet map on the site. OSM by default; when
// NUXT_PUBLIC_GOOGLE_MAPS_KEY is set it switches to Google's official Map Tiles
// API (2D roadmap) so markers, popups and the rest of the Leaflet code stay the
// same. A tile session is created once per page load and language, and shared
// by all maps; if it can't be created the map falls back to OSM.
const sessions = new Map<string, Promise<string | null>>()

// The page language decides the language of the map labels. Read from <html
// lang> (set by usePageSeo) because maps mount after an await, outside the
// component's setup context.
function tileLanguage() {
  return document.documentElement.lang === 'en' ? 'en-US' : 'es-419'
}

function googleSession(key: string, language: string) {
  let session = sessions.get(language)
  if (!session) {
    session = fetch(`${GOOGLE_TILE_ORIGIN}/v1/createSession?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mapType: 'roadmap', language, region: 'PA' }),
    })
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(`createSession ${r.status}`))))
      .then((d: { session: string }) => d.session)
      .catch((err) => {
        console.error('Google Map Tiles no disponible, usando OSM:', err)
        sessions.delete(language)
        return null
      })
    sessions.set(language, session)
  }
  return session
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' })[c]!)
}

// Google's policy for its tiles in another renderer: the Google Maps logo on
// the map (the outlined version, for busy backgrounds, 16–19 px tall with clear
// space around it and nothing over it), plus the data copyright below.
function addGoogleLogo(L: typeof Leaflet, map: Leaflet.Map) {
  const Logo = L.Control.extend({
    onAdd() {
      const img = L.DomUtil.create('img', 'gmaps-logo')
      img.src = '/google-maps-logo.svg'
      img.alt = 'Google Maps'
      img.width = 86
      img.height = 18
      return img
    },
  })
  new Logo({ position: 'bottomleft' }).addTo(map)
}

// The data copyright, shown in full as the viewport endpoint returns it for
// what is on screen — it changes with the area and zoom, so it is fetched
// again after every pan or zoom.
function keepGoogleAttribution(map: Leaflet.Map, layer: Leaflet.TileLayer, session: string, key: string) {
  let current = layer.options.attribution ?? ''
  let timer: ReturnType<typeof setTimeout> | undefined
  let controller: AbortController | null = null

  const update = async () => {
    controller?.abort()
    controller = new AbortController()
    const b = map.getBounds()
    const params = new URLSearchParams({
      session,
      key,
      zoom: String(Math.round(map.getZoom())),
      north: String(Math.min(b.getNorth(), 89.9)),
      south: String(Math.max(b.getSouth(), -89.9)),
      east: String(Math.min(b.getEast(), 179.9)),
      west: String(Math.max(b.getWest(), -179.9)),
    })
    try {
      const r = await fetch(`${GOOGLE_TILE_ORIGIN}/tile/v1/viewport?${params}`, { signal: controller.signal })
      if (!r.ok) return
      const { copyright } = await r.json() as { copyright?: string }
      if (!copyright) return
      const next = escapeHtml(copyright)
      if (next === current || !map.hasLayer(layer)) return
      map.attributionControl?.removeAttribution(current).addAttribution(next)
      layer.options.attribution = next
      current = next
    }
    catch { /* aborted by a newer move, or offline: keep the last attribution */ }
  }

  // One request per gesture, not one per frame of a drag.
  const schedule = () => {
    clearTimeout(timer)
    timer = setTimeout(update, 300)
  }
  map.on('moveend', schedule)
  map.on('unload', () => {
    clearTimeout(timer)
    controller?.abort()
    map.off('moveend', schedule)
  })
  schedule()
}

export async function addBaseLayer(L: typeof Leaflet, map: Leaflet.Map, opts: Leaflet.TileLayerOptions = {}) {
  const key = useRuntimeConfig().public.googleMapsKey as string
  const session = key ? await googleSession(key, tileLanguage()) : null
  if (session) {
    const layer = L.tileLayer(`${GOOGLE_TILE_ORIGIN}/v1/2dtiles/{z}/{x}/{y}?session=${session}&key=${key}`, {
      attribution: `Map data ©${new Date().getFullYear()} Google`,
      maxZoom: 22,
      ...opts,
    }).addTo(map)
    addGoogleLogo(L, map)
    keepGoogleAttribution(map, layer, session, key)
    return layer
  }
  return L.tileLayer(MAP_TILES.url, { attribution: MAP_TILES.attribution, maxZoom: MAP_TILES.maxZoom, ...opts }).addTo(map)
}
