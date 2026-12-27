import { createHash } from 'node:crypto'
import type { ContentTable } from '#shared/types/content'

interface ReadOpts {
  id?: string
  exclude?: string
  limit?: number
  /** Listings only: this many, featured and verified ones first (home page). */
  top?: number
  /** Listings only: the few most like this one (a listing's own page). */
  similar?: string
}

// Every Supabase round-trip costs 200–700ms and each client-side navigation
// re-requests its tables, so public reads are memoised here for the same 60s
// window the edge already serves (s-maxage in routeRules). Admin writes drop
// the table's entries so an edit shows on the next request from this instance;
// other warm instances on Vercel keep their copy until it expires.
const CACHE_NAME = 'public-content'
const MAX_AGE = 60

// What a row may show the public. Every public read goes through here, single
// items included.
function toPublic(table: ContentTable, data: any) {
  if (table === 'listings') return toPublicListing(data)
  // Superseded by `listings` and no longer rendered; its rows predate
  // `approxLocation`, so the coordinates are left out altogether.
  if (table === 'rentals') {
    const { lat: _lat, lng: _lng, ...rest } = data
    return rest
  }
  return data
}

async function readFromSupabase(table: ContentTable, { id, exclude, limit, top, similar }: ReadOpts): Promise<any> {
  // Both are picked from the (cached) full list, so they cost no extra query.
  if (table === 'listings' && (top || similar)) {
    const all = await readPublicContent('listings', {})
    return similar ? similarListings(all, similar) : topListings(all, top!)
  }

  if (id) {
    const { data: row, error } = await getSupabase()
      .from(table)
      .select('data')
      .eq('id', id)
      .maybeSingle()

    if (error) throw createError({ statusCode: 500, statusMessage: error.message, data: { error: error.message } })
    return row ? toPublic(table, row.data) : null
  }

  // posts read newest-first; every other section keeps its insertion order so
  // the admin controls the running order of the catalogue and the homepage.
  let query = getSupabase()
    .from(table)
    .select('data')
    .order('created_at', { ascending: table !== 'posts' })

  // `exclude` + `limit` keep the "related posts" strip on an article from
  // growing linearly with the whole blog — it only ever needs three rows.
  if (exclude) query = query.neq('id', exclude)
  if (limit) query = query.limit(limit)

  const { data: rows, error } = await query
  if (error) throw createError({ statusCode: 500, statusMessage: error.message, data: { error: error.message } })

  const list = (rows ?? []).map((r: any) => toPublic(table, r.data))

  // Listings only ever render the card fields; the article body is the bulk
  // of a post and it's fetched on its own (by id) when the article opens.
  if (table === 'posts') {
    return list.map(({ body, ...summary }: any) => ({
      ...summary,
      minutes: { es: readingMinutes(body?.es ?? []), en: readingMinutes(body?.en ?? []) },
    }))
  }
  if (table === 'listings') {
    return list.map(({ desc: _desc, reviewsList: _reviews, images: _images, ...summary }: any) => summary)
  }
  return list
}

export const readPublicContent = defineCachedFunction(readFromSupabase, {
  name: CACHE_NAME,
  maxAge: MAX_AGE,
  swr: true,
  // The options come from the query string, so they're hashed as a structure:
  // joined as text, a value like ?id=- could land on the full list's entry.
  getKey: (table: ContentTable, { id, exclude, limit, top, similar }: ReadOpts) =>
    `${table}:${createHash('sha1').update(JSON.stringify([id ?? null, exclude ?? null, limit ?? null, top ?? null, similar ?? null])).digest('hex')}`,
})

export async function invalidatePublicContent(table: ContentTable) {
  // Key by key: storage.clear() only empties whole mounts, and this prefix
  // isn't one, so it would silently remove nothing.
  const cache = useStorage('cache')
  const keys = await cache.getKeys(`nitro:functions:${CACHE_NAME}:${table}`)
  await Promise.all(keys.map(key => cache.removeItem(key)))
}
