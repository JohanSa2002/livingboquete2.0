// Virtual 360° tour: one equirectangular panorama per room, linked by hotspots
// placed on the doors. Angles are in degrees, as the photographer and the
// admin think about them; the viewer converts them.
//   yaw:   horizontal, 0 = centre of the photo, positive = to the right
//   pitch: vertical, 0 = horizon, positive = up

export interface TourAngle {
  yaw: number
  pitch: number
}

export interface TourScene {
  id: string
  name: string
  // Full-resolution panorama (2:1, > 3000×1500 px).
  image: string
  // Optional small version shown while the full one loads.
  preview?: string
  // Where the user looks on entering this scene (overrides config.initialView).
  initialView?: TourAngle
}

export interface TourHotspot extends TourAngle {
  sceneId: string
  label: string
}

export interface TourConfig {
  initialScene: string
  initialView: TourAngle
  minFov: number
  maxFov: number
  transition: 'fade' | 'slide'
}

export interface TourData {
  config: TourConfig
  scenes: TourScene[]
  // Keyed by the scene the hotspots sit in.
  hotspots: Record<string, TourHotspot[]>
}
