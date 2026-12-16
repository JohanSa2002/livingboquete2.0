import type { MultiProject, SingleProject } from '#shared/types/project'
import { DEMO_TOUR } from '#shared/tours/demo'

// Sample development from the spec (docs: mapa-preview-casa.md). The plan is
// a hand-drawn placeholder; every home reuses the demo tour and placeholder
// photos until the real ones exist.
export const DEMO_PROJECT: MultiProject = {
  id: 'proyecto-demo',
  name: 'Residencial Demo',
  type: 'multi',
  map: {
    image: '/maps/proyecto-demo.svg',
    width: 2000,
    height: 1200,
    showPrice: true,
  },
  houses: [
    {
      id: 'casa-1', label: 'Casa 1', status: 'available', x: 22, y: 26,
      preview: {
        gallery: ['/lifestyle/casa-completa.webp', '/lifestyle/casa-amueblada.webp', '/pano/demo/living-preview.jpg'],
        type: '3 hab · 2 baños', beds: 3, baths: 2, area: '120 m²', price: 'USD 150,000',
        description: 'Casa esquinera con jardín, frente a la zona verde del proyecto.',
      },
      tour: DEMO_TOUR,
    },
    {
      id: 'casa-2', label: 'Casa 2', status: 'reserved', x: 45, y: 26,
      preview: {
        gallery: ['/lifestyle/casa-amueblada.webp', '/pano/demo/bedroom-preview.jpg'],
        type: '2 hab · 1 baño', beds: 2, baths: 1, area: '95 m²', price: 'USD 120,000',
        description: 'Casa intermedia, ideal como primera vivienda o para alquilar.',
      },
      tour: DEMO_TOUR,
    },
    {
      id: 'casa-3', label: 'Casa 3', status: 'sold', x: 68, y: 26,
      preview: {
        gallery: ['/lifestyle/vista-al-volcan.webp'],
        type: '4 hab · 3 baños', beds: 4, baths: 3, area: '150 m²', price: 'USD 180,000',
        description: 'Casa de dos plantas con vista al volcán.',
      },
      tour: null,
    },
    {
      id: 'casa-4', label: 'Casa 4', status: 'available', x: 30, y: 72.5,
      preview: {
        gallery: ['/lifestyle/vista-al-volcan.webp', '/lifestyle/casa-perro.webp'],
        type: '3 hab · 2 baños', beds: 3, baths: 2, area: '130 m²', price: 'USD 158,000',
        description: 'Lote más amplio con patio trasero y vista a la montaña. Sin tour 360° todavía.',
      },
      tour: null,
    },
    {
      id: 'casa-5', label: 'Casa 5', status: 'available', x: 58, y: 72.5,
      preview: {
        gallery: ['/lifestyle/casa-perro.webp', '/pano/demo/kitchen-preview.jpg'],
        type: '2 hab · 2 baños', beds: 2, baths: 2, area: '105 m²', price: 'USD 132,000',
        description: 'Casa de una planta junto al área social, a pasos de la piscina.',
      },
      tour: DEMO_TOUR,
    },
  ],
}

export const DEMO_SINGLE_PROJECT: SingleProject = {
  id: 'casa-demo',
  name: 'Casa Demo',
  type: 'single',
  tour: DEMO_TOUR,
}
