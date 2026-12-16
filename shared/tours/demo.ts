import type { TourData } from '#shared/types/tour'

// Sample tour from the spec (docs: tour-virtual-360.md). The panoramas under
// /pano/demo are generated placeholders (scripts/generate-demo-panoramas.ts);
// swap them for the photographer's files and adjust yaw/pitch per door.
export const DEMO_TOUR: TourData = {
  config: {
    initialScene: 'living',
    initialView: { yaw: 0, pitch: 0 },
    minFov: 60,
    maxFov: 100,
    transition: 'fade',
  },
  scenes: [
    { id: 'living', name: 'Sala de estar', image: '/pano/demo/living.jpg', preview: '/pano/demo/living-preview.jpg' },
    { id: 'bedroom', name: 'Dormitorio principal', image: '/pano/demo/bedroom.jpg', preview: '/pano/demo/bedroom-preview.jpg' },
    { id: 'kitchen', name: 'Cocina', image: '/pano/demo/kitchen.jpg', preview: '/pano/demo/kitchen-preview.jpg' },
    { id: 'bath', name: 'Baño', image: '/pano/demo/bath.jpg', preview: '/pano/demo/bath-preview.jpg' },
  ],
  hotspots: {
    living: [
      { yaw: 20, pitch: 0, sceneId: 'bedroom', label: 'Dormitorio' },
      { yaw: -90, pitch: 0, sceneId: 'kitchen', label: 'Cocina' },
    ],
    bedroom: [
      { yaw: 180, pitch: 0, sceneId: 'living', label: 'Sala de estar' },
      { yaw: 45, pitch: 0, sceneId: 'bath', label: 'Baño' },
    ],
    kitchen: [
      { yaw: 90, pitch: 0, sceneId: 'living', label: 'Sala de estar' },
      { yaw: 0, pitch: 0, sceneId: 'bath', label: 'Baño' },
    ],
    bath: [
      { yaw: -45, pitch: 0, sceneId: 'bedroom', label: 'Dormitorio' },
      { yaw: 180, pitch: 0, sceneId: 'kitchen', label: 'Cocina' },
    ],
  },
}
