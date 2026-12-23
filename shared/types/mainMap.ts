import type { Bilingual } from '#shared/types/content'
import type { TourData } from '#shared/types/tour'

// What the properties map shows besides the listings themselves: 360° views
// of the town and landscape (not for sale) and residential developments.
// Positions are lat/lng, like every listing, so they stay put at any zoom.

export interface PanoramicPoint {
  id: string
  label: Bilingual
  lat: number
  lng: number
  tour: TourData
}

export interface Residential {
  id: string
  label: Bilingual
  lat: number
  lng: number
  // single: one home, its card offers the 360° tour. multi: several homes.
  type: 'single' | 'multi'
  preview: { gallery: string[]; description: Bilingual }
  tour?: TourData
  // Adds "Ver propiedad" to the card, linking to that listing's page.
  listingId?: string
}

export interface MapLegendEntry { color: string; icon: 'camera' | 'home'; label: Bilingual }

export interface MainMapData {
  legend: { panoramic: MapLegendEntry; residential: MapLegendEntry }
  panoramicPoints: PanoramicPoint[]
  residentials: Residential[]
}
