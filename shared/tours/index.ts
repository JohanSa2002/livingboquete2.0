import type { TourData } from '#shared/types/tour'
import { DEMO_TOUR } from './demo'

// Every 360° tour on the site, keyed by listing id. Add a tour by putting the
// panoramas in /public/pano/<listing-id>/ and an entry here; the listing page
// shows the "Tour virtual 360°" section as soon as its id appears.
export const TOURS: Record<string, TourData> = {}

export { DEMO_TOUR }

export function getTour(listingId: string | undefined | null): TourData | null {
  return (listingId && TOURS[listingId]) || null
}

// Catches typos in hand-written tours: hotspots pointing at a scene that does
// not exist, or a room you can enter but never leave.
export function validateTour(tour: TourData): string[] {
  const ids = new Set(tour.scenes.map(s => s.id))
  const errors: string[] = []
  if (!ids.has(tour.config.initialScene)) errors.push(`initialScene "${tour.config.initialScene}" no existe`)
  for (const [from, spots] of Object.entries(tour.hotspots)) {
    if (!ids.has(from)) errors.push(`hotspots en escena inexistente "${from}"`)
    for (const h of spots) {
      if (!ids.has(h.sceneId)) errors.push(`${from} → "${h.sceneId}": escena destino inexistente`)
      else if (!(tour.hotspots[h.sceneId] ?? []).some(b => b.sceneId === from))
        errors.push(`${from} → ${h.sceneId}: falta el punto de regreso`)
    }
  }
  return errors
}
