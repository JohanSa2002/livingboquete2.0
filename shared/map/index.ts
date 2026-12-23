import type { MainMapData } from '#shared/types/mainMap'
import { DEMO_PANORAMIC_POINTS, DEMO_RESIDENTIALS } from './demo'

export { panorama } from './panorama'

// Everything the properties map adds on top of the listings. To publish a 360°
// view, put its panorama (2:1 equirectangular) in /public/pano/ and add:
//   { id: 'mirador', label: { es: '…', en: '…' }, lat: 8.79, lng: -82.42,
//     tour: panorama('mirador', 'Mirador', '/pano/mirador.jpg') }
// The demo points only exist in development, never on the published site.
export const mainMapData: MainMapData = {
  legend: {
    panoramic: { color: '#e74c3c', icon: 'camera', label: { es: 'Vista 360°', en: '360° view' } },
    residential: { color: '#2c3e50', icon: 'home', label: { es: 'Residencial', en: 'Development' } },
  },
  panoramicPoints: [
    ...(import.meta.dev ? DEMO_PANORAMIC_POINTS : []),
  ],
  residentials: [
    ...(import.meta.dev ? DEMO_RESIDENTIALS : []),
  ],
}
