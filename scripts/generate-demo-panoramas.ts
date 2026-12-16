// Draws placeholder equirectangular panoramas for the demo tour, so the viewer
// can be built and tested before the photographer delivers the real ones.
// Each room gets its own colour, its name on the wall ahead, and a door drawn
// exactly where its hotspots are, which makes yaw/pitch mistakes obvious.
//
//   npx tsx scripts/generate-demo-panoramas.ts
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import sharp from 'sharp'
import { DEMO_TOUR } from '../shared/tours/demo'

const W = 4096
const H = 2048
const OUT = resolve(import.meta.dirname, '../public/pano/demo')

const COLORS: Record<string, [string, string]> = {
  living: ['#e9dcc4', '#8a6a44'],
  bedroom: ['#d9e3ea', '#4f6b80'],
  kitchen: ['#e6ecd6', '#62753b'],
  bath: ['#dcecec', '#3f7a7a'],
}

// Equirectangular mapping: yaw -180..180 → x 0..W, pitch 90..-90 → y 0..H.
const x = (yaw: number) => ((yaw + 180) / 360) * W
const y = (pitch: number) => ((90 - pitch) / 180) * H
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

function svg(sceneId: string, name: string) {
  const [wall, accent] = COLORS[sceneId] ?? ['#e5e5e5', '#555']
  const doors = (DEMO_TOUR.hotspots[sceneId] ?? []).map((h) => {
    const cx = x(h.yaw)
    const dw = 180
    return `
      <rect x="${cx - dw / 2}" y="${y(18)}" width="${dw}" height="${y(-22) - y(18)}" fill="${accent}" rx="6"/>
      <rect x="${cx - dw / 2 + 14}" y="${y(18) + 14}" width="${dw - 28}" height="${y(-22) - y(18) - 14}" fill="#2b2117" opacity=".55"/>
      <text x="${cx}" y="${y(24)}" font-size="44" text-anchor="middle" fill="${accent}" font-family="Arial">→ ${esc(h.label)}</text>`
  }).join('')

  // Wall marks every 30° give a sense of rotation while dragging.
  const marks = Array.from({ length: 12 }, (_, i) => {
    const yaw = -180 + i * 30
    return `<line x1="${x(yaw)}" y1="${y(30)}" x2="${x(yaw)}" y2="${y(-25)}" stroke="${accent}" stroke-opacity=".18" stroke-width="4"/>
      <text x="${x(yaw) + 10}" y="${y(-27)}" font-size="28" fill="${accent}" fill-opacity=".6" font-family="Arial">${yaw}°</text>`
  }).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <linearGradient id="ceil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="${wall}"/></linearGradient>
      <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${accent}"/><stop offset="1" stop-color="#2b2117"/></linearGradient>
    </defs>
    <rect width="${W}" height="${y(30)}" fill="url(#ceil)"/>
    <rect y="${y(30)}" width="${W}" height="${y(-25) - y(30)}" fill="${wall}"/>
    <rect y="${y(-25)}" width="${W}" height="${H - y(-25)}" fill="url(#floor)"/>
    ${marks}
    <text x="${x(0)}" y="${y(4)}" font-size="120" font-weight="bold" text-anchor="middle" fill="${accent}" font-family="Arial">${esc(name)}</text>
    <text x="${x(0)}" y="${y(-6)}" font-size="40" text-anchor="middle" fill="${accent}" fill-opacity=".7" font-family="Arial">Panorámica de prueba · reemplazar por la foto real</text>
    ${doors}
  </svg>`
}

await mkdir(OUT, { recursive: true })
for (const scene of DEMO_TOUR.scenes) {
  const img = sharp(Buffer.from(svg(scene.id, scene.name)))
  await img.clone().jpeg({ quality: 82, mozjpeg: true }).toFile(resolve(OUT, `${scene.id}.jpg`))
  await img.clone().resize(1024, 512).jpeg({ quality: 60 }).toFile(resolve(OUT, `${scene.id}-preview.jpg`))
  console.log(`✓ ${scene.id}`)
}
