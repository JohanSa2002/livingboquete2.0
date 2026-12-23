// Throwaway listings at random spots around the six Boquete zones, to try the
// map with a realistic number of pins. Local database only.
//   npx tsx scripts/seed-map-test.ts [count]   (default 60; replaces the last batch)
//   npx tsx scripts/seed-map-test.ts --clean   (removes them)
import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'
import type { Listing } from '../shared/types/content'
import { BOQUETE_ZONES } from '../shared/utils/constants'
import { withPublicPoint } from '../server/utils/publicLocation'

const PREFIX = 'prueba-mapa-'
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in the environment (.env).')
  process.exit(1)
}
if (!['localhost', '127.0.0.1'].includes(new URL(SUPABASE_URL).hostname)) {
  console.error('Solo se puede usar contra el Supabase local.')
  process.exit(1)
}

const arg = process.argv[2]
const count = arg && arg !== '--clean' ? Number(arg) : 60
if (!Number.isInteger(count) || count < 1 || count > 1000) {
  console.error('La cantidad debe ser un entero entre 1 y 1000.')
  process.exit(1)
}

const pick = <T>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)]!
const int = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1))

function listing(i: number): Listing {
  const zone = BOQUETE_ZONES[i % BOQUETE_ZONES.length]!
  const kind = (['rent', 'sale', 'land'] as const)[Math.floor(i / BOQUETE_ZONES.length) % 3]!
  // Up to ~1.2 km from the zone's centre, evenly over the area.
  const r = Math.sqrt(Math.random()) * 0.011
  const angle = Math.random() * 2 * Math.PI
  const n = String(i + 1).padStart(3, '0')
  const base = {
    id: PREFIX + n,
    name: { es: `Prueba ${n} · ${zone.name}`, en: `Test ${n} · ${zone.name}` },
    short: { es: 'Propiedad ficticia para probar el mapa.', en: 'Made-up listing to test the map.' },
    desc: { es: 'Propiedad ficticia para probar el mapa.', en: 'Made-up listing to test the map.' },
    zone: zone.id,
    loc: { es: `${zone.name}, Boquete`, en: `${zone.name}, Boquete` },
    lat: Math.round((zone.lat + r * Math.cos(angle)) * 1e5) / 1e5,
    lng: Math.round((zone.lng + r * Math.sin(angle)) * 1e5) / 1e5,
    approxLocation: Math.random() < 0.4,
    img: '',
    verified: Math.random() < 0.5,
    amen: ['view'],
    contact: { name: 'Prueba', line: { es: 'Contacto ficticio', en: 'Made-up contact' }, phone: '' },
    demo: true,
  }
  const home = { beds: int(1, 5), baths: int(1, 4), parking: int(0, 3), sqmBuilt: int(5, 30) * 10 }
  if (kind === 'rent') {
    return { ...base, ...home, kind, type: pick(['casa', 'apto', 'habitacion']), price: int(8, 50) * 50, sqmLot: 0, guests: int(1, 8), minMonths: int(1, 12), availableFrom: '', rating: 0, reviews: 0, reviewsList: [] }
  }
  if (kind === 'sale') {
    return { ...base, ...home, kind, type: pick(['casa', 'apto']), price: int(24, 160) * 5000, sqmLot: int(3, 40) * 100, title: pick(['titulo', 'derechos']) }
  }
  return { ...base, kind, price: int(5, 60) * 5000, sqmLot: int(6, 200) * 100, title: pick(['titulo', 'derechos']), topography: pick(['plano', 'inclinado', 'mixto']), water: true, power: Math.random() < 0.7, road: pick(['asfalto', 'tierra']) }
}

async function main() {
  const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!)
  const { error: cleanError } = await supabase.from('listings').delete().like('id', `${PREFIX}%`)
  if (cleanError) throw new Error(cleanError.message)
  if (arg === '--clean') return console.log('✓ Propiedades de prueba eliminadas')

  const rows = Array.from({ length: count }, (_, i) => listing(i)).map(l => ({ id: l.id, data: withPublicPoint(l) }))
  const { error } = await supabase.from('listings').insert(rows)
  if (error) throw new Error(error.message)
  console.log(`✓ ${count} propiedades de prueba en el mapa`)
}

main().catch((err) => {
  console.error('Seed failed:', err.message)
  process.exit(1)
})
