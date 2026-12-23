import type { PanoramicPoint, Residential } from '#shared/types/mainMap'
import { DEMO_TOUR } from '#shared/tours/demo'
import { panorama } from './panorama'

// Placeholder points to try the map with. Positions are approximate and the
// panoramas are drawn by scripts/generate-demo-panoramas.ts.
export const DEMO_PANORAMIC_POINTS: PanoramicPoint[] = [
  {
    id: 'pano-centro',
    label: { es: 'Centro de Boquete (demo)', en: 'Boquete town centre (demo)' },
    lat: 8.7772, lng: -82.4318,
    tour: panorama('pano-centro', 'Centro de Boquete', '/pano/demo/centro.jpg'),
  },
  {
    id: 'pano-mirador',
    label: { es: 'Mirador del Valle (demo)', en: 'Valley lookout (demo)' },
    lat: 8.7925, lng: -82.4215,
    tour: panorama('pano-mirador', 'Mirador del Valle', '/pano/demo/mirador.jpg'),
  },
]

export const DEMO_RESIDENTIALS: Residential[] = [
  {
    id: 'res-demo',
    label: { es: 'Residencial Demo', en: 'Demo Residences' },
    lat: 8.7655, lng: -82.4395,
    type: 'multi',
    preview: {
      gallery: ['/lifestyle/casa-completa.webp'],
      description: { es: 'Residencial de prueba con varias casas en venta.', en: 'Sample development with several homes for sale.' },
    },
  },
  {
    id: 'casa-demo',
    label: { es: 'Casa Demo', en: 'Demo Home' },
    lat: 8.7725, lng: -82.4215,
    type: 'single',
    preview: {
      gallery: ['/lifestyle/vista-al-volcan.webp'],
      description: { es: 'Casa única de prueba con vista al valle.', en: 'Sample single home with a valley view.' },
    },
    tour: DEMO_TOUR,
  },
]
