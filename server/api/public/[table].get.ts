// Public, read-only view of the content tables. Writes stay behind
// /api/content/[table] (admin token required) — this mirrors v1, where the
// public pages read Supabase directly during SSR and only the admin could
// mutate anything. Reads go through the memoised readPublicContent.
export default defineEventHandler(async (event) => {
  const table = assertContentTable(getRouterParam(event, 'table'))
  const { id, exclude, limit, top, similar } = getQuery(event)

  const result = await readPublicContent(table, {
    id: id ? String(id) : undefined,
    exclude: exclude ? String(exclude) : undefined,
    limit: limit ? Number(limit) : undefined,
    top: top ? Math.min(12, Math.max(1, Math.trunc(Number(top)) || 1)) : undefined,
    similar: similar ? String(similar) : undefined,
  })

  if (id && !result) {
    throw createError({ statusCode: 404, statusMessage: 'Not found', data: { error: 'Not found' } })
  }
  return result
})
