export interface PointGroup<T> { items: T[]; x: number; y: number }

// Merges points closer than `radius` into groups centred on their average, and
// keeps merging until no two groups are that close, so whatever is drawn at
// each centre never overlaps. O(n²) per pass: fine for a few hundred points.
export function groupByDistance<T>(points: { item: T; x: number; y: number }[], radius: number): PointGroup<T>[] {
  let groups: PointGroup<T>[] = points.map(p => ({ items: [p.item], x: p.x, y: p.y }))
  for (let merged = true; merged;) {
    merged = false
    const next: PointGroup<T>[] = []
    for (const g of groups) {
      const near = next.find(o => Math.hypot(o.x - g.x, o.y - g.y) < radius)
      if (!near) {
        next.push(g)
        continue
      }
      const total = near.items.length + g.items.length
      near.x = (near.x * near.items.length + g.x * g.items.length) / total
      near.y = (near.y * near.items.length + g.y * g.items.length) / total
      near.items.push(...g.items)
      merged = true
    }
    groups = next
  }
  return groups
}
