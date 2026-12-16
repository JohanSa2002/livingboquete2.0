import type { HouseStatus, MultiProject, ProjectData, StatusStyle } from '#shared/types/project'
import { DEMO_PROJECT, DEMO_SINGLE_PROJECT } from './demo'

// Every development with a site plan, keyed by listing id. A listing with an
// entry here shows the availability plan (or, for `single`, its 360° tour)
// instead of the plain tour from shared/tours.
export const PROJECTS: Record<string, ProjectData> = {}

export { DEMO_PROJECT, DEMO_SINGLE_PROJECT }

export function getProject(listingId: string | undefined | null): ProjectData | null {
  return (listingId && PROJECTS[listingId]) || null
}

// Defaults the brand can override per project through map.statusStyles.
// Reserved homes open their sheet by default; set clickable: false to block.
export const DEFAULT_STATUS_STYLES: Record<HouseStatus, StatusStyle> = {
  available: { color: '#2e9e5b', label: 'Disponible', clickable: true },
  reserved: { color: '#e09a1f', label: 'Reservada', clickable: true },
  sold: { color: '#8f9a9c', label: 'Vendida', clickable: false },
}

export function statusStyles(project: MultiProject): Record<HouseStatus, StatusStyle> {
  const custom = project.map.statusStyles ?? {}
  return {
    available: { ...DEFAULT_STATUS_STYLES.available, ...custom.available },
    reserved: { ...DEFAULT_STATUS_STYLES.reserved, ...custom.reserved },
    // A sold home is never clickable, whatever the config says.
    sold: { ...DEFAULT_STATUS_STYLES.sold, ...custom.sold, clickable: false },
  }
}
