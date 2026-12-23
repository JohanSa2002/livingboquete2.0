// Example photos for listings that have none, to judge the design as it will
// look with real ones. Crops of the site's own images; local Supabase only.
//   npx tsx scripts/seed-demo-photos.ts
//   npx tsx scripts/seed-demo-photos.ts --clean   (removes them)
import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in the environment (.env).')
  process.exit(1)
}
if (!['localhost', '127.0.0.1'].includes(new URL(SUPABASE_URL).hostname)) {
  console.error('Solo se puede usar contra el Supabase local.')
  process.exit(1)
}

const FOLDER = 'ejemplos'
const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
const bucket = db.storage.from('images')
const isExample = (src: unknown) => typeof src === 'string' && src.includes(`/${FOLDER}/`)

const { data: rows, error } = await db.from('listings').select('id, data').order('id')
if (error) throw error

async function save(id: string, data: Record<string, unknown>) {
  const { error } = await db.from('listings').update({ data }).eq('id', id)
  if (error) throw error
}

if (process.argv[2] === '--clean') {
  let n = 0
  for (const { id, data } of rows) {
    const images = (data.images ?? []).filter((src: string) => !isExample(src))
    if (!isExample(data.img) && images.length === (data.images ?? []).length) continue
    await save(id, { ...data, img: isExample(data.img) ? '' : data.img, images })
    n++
  }
  const { data: files } = await bucket.list(FOLDER, { limit: 1000 })
  if (files?.length) await bucket.remove(files.map(f => `${FOLDER}/${f.name}`))
  console.log(`Fotos de ejemplo quitadas de ${n} propiedades.`)
  process.exit(0)
}

const SOURCES = {
  fachada: 'public/lifestyle/casa-completa.webp',
  terraza: 'public/lifestyle/casa-perro.webp',
  sala: 'public/lifestyle/casa-amueblada.webp',
  volcan: 'public/lifestyle/vista-al-volcan.webp',
  valle: 'public/hero/hero-1920.webp',
}
type Source = keyof typeof SOURCES
const VARIANTS = [
  { flop: false, left: 0, size: 1 },
  { flop: true, left: 0, size: 1 },
  { flop: false, left: 0.3, size: 0.7 },
  { flop: true, left: 0.05, size: 0.7 },
]
const urls = {} as Record<Source, string[]>
for (const [name, file] of Object.entries(SOURCES) as [Source, string][]) {
  const { width, height } = await sharp(file).metadata()
  urls[name] = await Promise.all(VARIANTS.map(async (v, i) => {
    const box = {
      left: Math.round(width! * v.left),
      top: Math.round(height! * (1 - v.size) / 2),
      width: Math.floor(width! * v.size),
      height: Math.floor(height! * v.size),
    }
    const body = await sharp(file).extract(box).flop(v.flop).webp({ quality: 82 }).toBuffer()
    const path = `${FOLDER}/${name}-${i}.webp`
    const { error } = await bucket.upload(path, body, { contentType: 'image/webp', upsert: true })
    if (error) throw error
    return bucket.getPublicUrl(path).data.publicUrl
  }))
}

const COVERS: Record<string, Source[]> = { land: ['volcan', 'valle'], home: ['fachada', 'terraza', 'sala', 'volcan'] }
let n = 0
for (const [i, { id, data }] of rows.entries()) {
  // Leaves alone whatever has its own photo.
  if (data.img && !isExample(data.img) && !data.img.startsWith('/lifestyle/')) continue
  const set = COVERS[data.kind === 'land' ? 'land' : 'home']!
  const cover = set[i % set.length]!
  const variant = Math.floor(i / set.length)
  const pool = data.kind === 'land' ? set : (Object.keys(SOURCES) as Source[])
  const images = [
    ...pool.filter(s => s !== cover).map((s, k) => urls[s][(variant + k) % VARIANTS.length]!),
    urls[cover][(variant + 1) % VARIANTS.length]!,
    urls[cover][(variant + 2) % VARIANTS.length]!,
  ]
  await save(id, { ...data, img: urls[cover][variant % VARIANTS.length], images })
  n++
}
console.log(`Fotos de ejemplo puestas en ${n} propiedades.`)
