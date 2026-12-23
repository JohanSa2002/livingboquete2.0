import { randomInt } from 'node:crypto'
import { BOQUETE_ZONES } from '../../shared/utils/constants'
import { BOQUETE_CENTER } from '../../shared/utils/listings'

// Listings marked `approxLocation` are published at a random point near the
// real one. That point is drawn once and stored as `publicPoint`: a fresh one
// per visit could be averaged back to the real address.
export interface GeoPoint { lat: number; lng: number }

// The public maps draw a 300 m circle; the real spot has to fall inside it,
// but never close enough to the centre for the centre to give it away.
const CIRCLE_M = 300
const MIN_OFFSET_M = 120
const MAX_OFFSET_M = 280
const M_PER_DEG = 111_320

function isPoint(p: any): p is GeoPoint {
  return Number.isFinite(p?.lat) && Number.isFinite(p?.lng)
}

const lngScale = (lat: number) => M_PER_DEG * Math.cos(lat * Math.PI / 180)

function distanceM(a: GeoPoint, b: GeoPoint) {
  return Math.hypot((a.lat - b.lat) * M_PER_DEG, (a.lng - b.lng) * lngScale(a.lat))
}

// The point to store for an exact location. The current one is kept while the
// real spot is still inside its circle, so small corrections don't publish a
// trail of circles that narrows down the address.
export function publicPointFor(exact: GeoPoint, current?: unknown): GeoPoint {
  if (isPoint(current) && distanceM(exact, current) < CIRCLE_M) return { lat: current.lat, lng: current.lng }

  const random = () => randomInt(1_000_000) / 1_000_000
  const angle = random() * 2 * Math.PI
  // Square root: evenly spread over the area, not bunched near the centre.
  const r = Math.sqrt(MIN_OFFSET_M ** 2 + random() * (MAX_OFFSET_M ** 2 - MIN_OFFSET_M ** 2))
  const round = (n: number) => Math.round(n * 1e5) / 1e5
  return {
    lat: round(exact.lat + r * Math.cos(angle) / M_PER_DEG),
    lng: round(exact.lng + r * Math.sin(angle) / lngScale(exact.lat)),
  }
}

// Sets `publicPoint` on a listing about to be saved. `stored` is the value in
// the database; whatever the request carried is ignored.
export function withPublicPoint(listing: Record<string, any>, stored?: unknown) {
  const { publicPoint: _ignored, ...rest } = listing
  if (rest.approxLocation && isPoint(rest)) return { ...rest, publicPoint: publicPointFor(rest, stored) }
  return isPoint(stored) ? { ...rest, publicPoint: stored } : rest
}

// A listing as the public may see it: the exact point never leaves the server
// when the location is approximate. A row without a stored point (written by
// hand, or before migration 0005) falls back to the centre of its zone.
export function toPublicListing(listing: Record<string, any>) {
  const { publicPoint, ...rest } = listing
  if (!rest.approxLocation) return rest
  const zone = BOQUETE_ZONES.find(z => z.id === rest.zone)
  const { lat, lng } = isPoint(publicPoint)
    ? publicPoint
    : zone ?? { lat: BOQUETE_CENTER[0], lng: BOQUETE_CENTER[1] }
  return { ...rest, lat, lng }
}
