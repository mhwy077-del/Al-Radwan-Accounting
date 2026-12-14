interface Env {
  DB: D1Database
}

interface ProductInput {
  code?: unknown
  name?: unknown
  unit?: unknown
  price?: unknown
}

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const result = await env.DB.prepare(
      `SELECT id, code, name, unit, sale_price_fils, cost_price_fils,
              stock_milli_units, low_stock_milli_units, barcode, is_active, created_at
       FROM products WHERE is_active = 1 ORDER BY name COLLATE NOCASE`
    ).all()
    return json({ ok: true, products: result.results.map((row: Record<string, unknown>) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      unit: row.unit,
      price: Number(row.sale_price_fils) / 1000,
      costPrice: Number(row.cost_price_fils) / 1000,
      stock: Number(row.stock_milli_units) / 1000,
      lowStock: Number(row.low_stock_milli_units) / 1000,
      barcode: row.barcode,
      createdAt: row.created_at
    })) })
  } catch {
    return json({ ok: false, error: 'تعذر تحميل الأصناف من قاعدة البيانات' }, 503)
  }
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: ProductInput
  try {
    body = await request.json() as ProductInput
  } catch {
    return json({ ok: false, error: 'صيغة البيانات غير صحيحة' }, 400)
  }

  const code = typeof body.code === 'string' ? body.code.trim() : ''
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const unit = typeof body.unit === 'string' && body.unit.trim() ? body.unit.trim() : 'كيلو'
  const price = Number(body.price)

  if (!code || !name || !Number.isFinite(price) || price < 0 || price > 1000000) {
    return json({ ok: false, error: 'يرجى إدخال كود واسم وسعر صحيح للصنف' }, 400)
  }

  try {
    const id = crypto.randomUUID()
    await env.DB.prepare(
      `INSERT INTO products (id, code, name, unit, sale_price_fils)
       VALUES (?, ?, ?, ?, ?)`
    ).bind(id, code, name, unit, Math.round(price * 1000)).run()

    return json({ ok: true, product: { id, code, name, unit, price } }, 201)
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message.includes('UNIQUE')) {
      return json({ ok: false, error: 'كود الصنف مستخدم مسبقاً' }, 409)
    }
    return json({ ok: false, error: 'تعذر حفظ الصنف في قاعدة البيانات' }, 500)
  }
}


export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  let body: ProductInput & { id?: unknown }
  try { body = await request.json() as typeof body }
  catch { return json({ ok: false, error: 'صيغة البيانات غير صحيحة' }, 400) }

  const id = typeof body.id === 'string' ? body.id.trim() : ''
  const code = typeof body.code === 'string' ? body.code.trim() : ''
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const unit = typeof body.unit === 'string' && body.unit.trim() ? body.unit.trim() : 'كيلو'
  const price = Number(body.price)
  if (!id || !code || !name || !Number.isFinite(price) || price < 0 || price > 1000000) {
    return json({ ok: false, error: 'تحقق من بيانات الصنف قبل التعديل' }, 400)
  }

  try {
    const result = await env.DB.prepare(
      'UPDATE products SET code = ?, name = ?, unit = ?, sale_price_fils = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND is_active = 1'
    ).bind(code, name, unit, Math.round(price * 1000), id).run()
    if (!Number(result.meta?.changes || 0)) return json({ ok: false, error: 'الصنف غير موجود أو غير فعال' }, 404)
    return json({ ok: true, product: { id, code, name, unit, price } })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    if (message.includes('UNIQUE')) return json({ ok: false, error: 'كود الصنف مستخدم لصنف آخر' }, 409)
    return json({ ok: false, error: 'تعذر تعديل الصنف في قاعدة البيانات' }, 500)
  }
}
