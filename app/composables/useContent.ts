import type { ContentTable, GalleryItem, Listing, ListingSummary, Place, Post, PostSummary, Rental, EventItem } from '#shared/types/content'

type TableMap = {
  places: Place
  events: EventItem
  posts: Post
  rentals: Rental
  gallery: GalleryItem
  listings: Listing
}

// Lists of posts come without the article body; lists of listings without
// the description, reviews and extra photos.
type ListMap = Omit<TableMap, 'posts' | 'listings'> & { posts: PostSummary; listings: ListingSummary }

// What was already read stays for the session, so going back to a page shows it
// at once (and at the same scroll) instead of loading again. A retry does fetch.
const keep = (key: string, app: ReturnType<typeof useNuxtApp>, ctx: { cause: string }) =>
  (ctx.cause.startsWith('refresh') ? undefined : app.payload.data[key])

// Public read of a content table. Server-rendered on first load (the result
// travels in the Nuxt payload) and fetched over HTTP on client-side
// navigation — the same rows either way.
export function useContentList<T extends ContentTable>(
  table: T,
  // `lazy`: navigate at once and let the page show its own loading state.
  // `top` and `similar` are for listings (see server/utils/pickListings.ts).
  opts: { exclude?: MaybeRefOrGetter<string>; limit?: number; top?: number; similar?: MaybeRefOrGetter<string>; lazy?: boolean } = {},
) {
  return useFetch<ListMap[T][]>(`/api/public/${table}`, {
    key: () => `content:${table}:${toValue(opts.exclude) ?? ''}:${opts.limit ?? ''}:${opts.top ?? ''}:${toValue(opts.similar) ?? ''}`,
    query: {
      ...(opts.exclude ? { exclude: computed(() => toValue(opts.exclude!)) } : {}),
      ...(opts.limit ? { limit: opts.limit } : {}),
      ...(opts.top ? { top: opts.top } : {}),
      ...(opts.similar ? { similar: computed(() => toValue(opts.similar!)) } : {}),
    },
    default: () => [] as ListMap[T][],
    getCachedData: keep,
    lazy: opts.lazy,
  })
}

export function useContentItem<T extends ContentTable>(table: T, id: MaybeRefOrGetter<string>, opts: { lazy?: boolean } = {}) {
  return useFetch<TableMap[T]>(`/api/public/${table}`, {
    key: () => `content:${table}:${toValue(id)}`,
    query: { id: computed(() => toValue(id)) },
    getCachedData: keep,
    lazy: opts.lazy,
  })
}
