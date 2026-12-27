import type { ListingSummary } from '#shared/types/content'

// Which listings a page shows when it only has room for a few. Chosen here so
// the page doesn't receive the whole catalogue to pick from.

export function topListings(all: ListingSummary[], count: number) {
  return [...all]
    .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || Number(b.verified) - Number(a.verified))
    .slice(0, count)
}

// Best effort with the catalogue there is, not a real recommendation engine.
export function similarListings(all: ListingSummary[], id: string) {
  const cur = all.find(l => l.id === id)
  if (!cur) return []
  const others = all.filter(l => l.id !== id)

  // Sales and land: same kind, same zone first, catalogue order otherwise.
  if (cur.kind !== 'rent') {
    return others
      .filter(l => l.kind === cur.kind)
      .sort((a, b) => Number(b.zone === cur.zone) - Number(a.zone === cur.zone))
      .slice(0, 3)
  }

  // Rentals: same place first, then type and shared amenities.
  const score = (l: ListingSummary) => l.kind !== 'rent'
    ? 0
    : (l.loc?.es === cur.loc?.es ? 3 : 0) + (l.type === cur.type ? 1 : 0) + (l.amen ?? []).filter(a => cur.amen?.includes(a)).length
  return others
    .filter(l => l.kind === 'rent')
    .map(l => ({ l, n: score(l) }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 4)
    .map(({ l }) => l)
}
