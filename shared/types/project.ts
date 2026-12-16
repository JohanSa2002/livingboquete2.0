import type { TourData } from '#shared/types/tour'

// A development with one or several homes. `multi` projects open on a site
// plan with every home marked by availability; clicking a home opens its
// sheet (preview), and the 360° tour is an option inside that sheet.
// `single` projects skip the plan and open the 360° tour straight away.

export type HouseStatus = 'available' | 'reserved' | 'sold'

export interface StatusStyle {
  color: string
  label: string
  // Whether the marker opens the house sheet. Sold homes never do.
  clickable: boolean
}

export interface HousePreview {
  gallery: string[]
  type: string
  area: string
  beds?: number
  baths?: number
  price?: string
  description: string
}

export interface ProjectHouse {
  id: string
  label: string
  status: HouseStatus
  // Position on the plan, as a percentage (0–100) of its width and height,
  // so markers follow the image at any screen size.
  x: number
  y: number
  preview: HousePreview
  // Enables "Ver en 360°" in the sheet.
  tour: TourData | null
}

export interface ProjectMap {
  image: string
  width: number
  height: number
  // Show the price in the marker tooltip.
  showPrice?: boolean
  statusStyles?: Partial<Record<HouseStatus, Partial<StatusStyle>>>
}

interface ProjectBase {
  id: string
  name: string
}

export interface SingleProject extends ProjectBase {
  type: 'single'
  tour: TourData
}

export interface MultiProject extends ProjectBase {
  type: 'multi'
  map: ProjectMap
  houses: ProjectHouse[]
}

export type ProjectData = SingleProject | MultiProject
