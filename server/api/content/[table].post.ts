export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const table = assertContentTable(getRouterParam(event, 'table'))

  const body = await readBody<Record<string, unknown>>(event)
  if (!body?.id) {
    throw createError({ statusCode: 400, statusMessage: 'id required', data: { error: 'id required' } })
  }

  // A new item must never land on top of an existing one: insert (not upsert),
  // so the database itself rejects a repeated id.
  if (getQuery(event).create) {
    const { error } = await getSupabase()
      .from(table)
      .insert({ id: body.id, data: table === 'listings' ? withPublicPoint(body) : body })
    if (error) {
      const duplicate = error.code === '23505'
      const message = duplicate ? `Ya existe un elemento con el ID "${body.id}". Usa otro ID o edita el existente.` : error.message
      throw createError({ statusCode: duplicate ? 409 : 500, statusMessage: duplicate ? 'Duplicate id' : error.message, data: { error: message } })
    }
    await invalidatePublicContent(table)
    return { ok: true }
  }

  // Merge onto the existing row instead of overwriting it outright: the admin
  // form schema doesn't cover every field a row can have (e.g. rentals'
  // reviewsList), so a plain overwrite silently drops anything the form
  // doesn't know about.
  const { data: existing } = await getSupabase()
    .from(table)
    .select('data')
    .eq('id', body.id)
    .maybeSingle()

  const stored = (existing?.data ?? {}) as Record<string, unknown>
  const merged = { ...stored, ...body }
  const mergedData = table === 'listings' ? withPublicPoint(merged, stored.publicPoint) : merged
  const { error } = await getSupabase()
    .from(table)
    .upsert({ id: body.id, data: mergedData, updated_at: new Date().toISOString() })

  if (error) {
    throw createError({ statusCode: 500, statusMessage: error.message, data: { error: error.message } })
  }
  await invalidatePublicContent(table)
  return { ok: true }
})
