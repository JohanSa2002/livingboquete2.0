import type { TourData } from '#shared/types/tour'

// A lone outdoor panorama as a one-scene tour. `yaw` is where the visitor
// looks first, in degrees from the centre of the photo.
export function panorama(id: string, name: string, image: string, yaw = 0): TourData {
  return {
    config: { initialScene: id, initialView: { yaw, pitch: 0 }, minFov: 40, maxFov: 90, transition: 'fade' },
    scenes: [{ id, name, image }],
    hotspots: {},
  }
}
