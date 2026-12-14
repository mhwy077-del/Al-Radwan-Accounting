interface Env { DB: D1Database }
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
const allowedKeys = ['storeName', 'phone', 'address', 'branchName'] as const
type SettingKey = typeof allowedKeys[number]

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const result = await env.DB.prepare('SELECT key, value FROM app_settings').all<{key:string;value:string}>()
    const settings: Record<string,string> = { storeName: 'حلويات الرضوان الشامية', phone: '', address: '', branchName: 'الفرع الرئيسي' }
    for (const row of result.results || []) if (allowedKeys.includes(row.key as SettingKey)) settings[row.key] = row.value
    return json({ ok: true, settings })
  } catch {
    return json({ ok: false, error: 'تعذر تحميل إعدادات المنشأة' }, 503)
  }
}

export const onRequestPut: PagesFunction<Env> = async ({ request, env }) => {
  let body: Record<string, unknown>
  try { body = await request.json() as Record<string, unknown> }
  catch { return json({ ok: false, error: 'صيغة البيانات غير صحيحة' }, 400) }
  const updates = allowedKeys.flatMap(key => {
    if (typeof body[key] !== 'string') return []
    const value = String(body[key]).trim().slice(0, key === 'address' ? 300 : 120)
    if (key === 'storeName' && !value) return []
    return [{ key, value }]
  })
  if (!updates.length) return json({ ok: false, error: 'لا توجد إعدادات صالحة للحفظ' }, 400)
  try {
    await env.DB.batch(updates.map(item => env.DB.prepare(
      'INSERT INTO app_settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = CURRENT_TIMESTAMP'
    ).bind(item.key, item.value)))
    const result = await env.DB.prepare('SELECT key, value FROM app_settings').all<{key:string;value:string}>()
    const settings: Record<string,string> = { storeName: 'حلويات الرضوان الشامية', phone: '', address: '', branchName: 'الفرع الرئيسي' }
    for (const row of result.results || []) if (allowedKeys.includes(row.key as SettingKey)) settings[row.key] = row.value
    return json({ ok: true, settings })
  } catch {
    return json({ ok: false, error: 'تعذر حفظ الإعدادات في قاعدة البيانات' }, 500)
  }
}
