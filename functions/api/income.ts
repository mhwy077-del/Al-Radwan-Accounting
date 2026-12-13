interface Env { DB: D1Database }
interface IncomeInput { category?: unknown; description?: unknown; amount?: unknown; paymentMethod?: unknown }
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
const mapIncome = (row: Record<string, unknown>) => ({
  id: row.id, incomeNo: row.income_no, category: row.category, description: row.description,
  amount: Number(row.amount_fils) / 1000, paymentMethod: row.payment_method, createdAt: row.created_at
})
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const result = await env.DB.prepare(
      'SELECT id, income_no, category, description, amount_fils, payment_method, created_at FROM income_entries ORDER BY created_at DESC LIMIT 500'
    ).all()
    return json({ ok: true, income: result.results.map((row: Record<string, unknown>) => mapIncome(row)) })
  } catch {
    return json({ ok: false, error: 'تعذر تحميل الإيرادات من قاعدة البيانات' }, 503)
  }
}
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: IncomeInput
  try { body = await request.json() as IncomeInput } catch { return json({ ok: false, error: 'صيغة البيانات غير صحيحة' }, 400) }
  const category = typeof body.category === 'string' ? body.category.trim() : ''
  const description = typeof body.description === 'string' ? body.description.trim() : ''
  const amount = Number(body.amount)
  const paymentMethod = ['cash', 'bank', 'card'].includes(String(body.paymentMethod)) ? String(body.paymentMethod) : 'cash'
  if (!category || !description || description.length > 500 || !Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
    return json({ ok: false, error: 'يرجى إدخال تصنيف ووصف ومبلغ صحيح للإيراد' }, 400)
  }
  const id = crypto.randomUUID()
  const incomeNo = 'INC-' + new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14) + '-' + crypto.randomUUID().slice(0, 4).toUpperCase()
  const amountFils = Math.round(amount * 1000)
  try {
    await env.DB.prepare(
      'INSERT INTO income_entries (id, income_no, category, description, amount_fils, payment_method) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(id, incomeNo, category, description, amountFils, paymentMethod).run()
    return json({ ok: true, income: { id, incomeNo, category, description, amount: amountFils / 1000, paymentMethod, createdAt: new Date().toISOString() } }, 201)
  } catch {
    return json({ ok: false, error: 'تعذر حفظ الإيراد في قاعدة البيانات' }, 500)
  }
}
