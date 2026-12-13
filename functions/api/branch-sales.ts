interface Env { DB: D1Database }
interface BranchSaleInput {
  branch?: unknown
  date?: unknown
  cash?: unknown
  card?: unknown
  bank?: unknown
}
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
const branches = ['أبو علندا', 'العبدلي']
const mapRow = (row: Record<string, unknown>) => ({
  id: row.id,
  branch: row.branch_name,
  date: row.sale_date,
  cash: Number(row.cash_fils) / 1000,
  card: Number(row.card_fils) / 1000,
  bank: Number(row.bank_fils) / 1000,
  total: (Number(row.cash_fils) + Number(row.card_fils) + Number(row.bank_fils)) / 1000,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const result = await env.DB.prepare(
      'SELECT id, branch_name, sale_date, cash_fils, card_fils, bank_fils, created_at, updated_at FROM branch_daily_sales ORDER BY sale_date DESC, branch_name LIMIT 120'
    ).all()
    return json({ ok: true, records: result.results.map((row: Record<string, unknown>) => mapRow(row)) })
  } catch {
    return json({ ok: false, error: 'تعذر تحميل سجل مبيعات الفروع. تأكد من تطبيق ترحيل مبيعات الفروع.' }, 503)
  }
}
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: BranchSaleInput
  try { body = await request.json() as BranchSaleInput } catch {
    return json({ ok: false, error: 'صيغة البيانات غير صحيحة' }, 400)
  }
  const branch = typeof body.branch === 'string' ? body.branch : ''
  const date = typeof body.date === 'string' ? body.date : ''
  const cash = Number(body.cash ?? 0)
  const card = Number(body.card ?? 0)
  const bank = Number(body.bank ?? 0)
  if (!branches.includes(branch)) return json({ ok: false, error: 'اختر فرع أبو علندا أو العبدلي' }, 400)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date + 'T00:00:00Z'))) {
    return json({ ok: false, error: 'اختر تاريخاً صحيحاً' }, 400)
  }
  if ([cash, card, bank].some(value => !Number.isFinite(value) || value < 0 || value > 1000000)) {
    return json({ ok: false, error: 'تحقق من مبالغ طرق الدفع؛ يجب ألا تكون سالبة' }, 400)
  }
  if (cash + card + bank <= 0) return json({ ok: false, error: 'أدخل مبلغاً واحداً على الأقل من طرق الدفع' }, 400)
  const cashFils = Math.round(cash * 1000)
  const cardFils = Math.round(card * 1000)
  const bankFils = Math.round(bank * 1000)
  const id = crypto.randomUUID()
  try {
    await env.DB.prepare(
      `INSERT INTO branch_daily_sales (id, branch_name, sale_date, cash_fils, card_fils, bank_fils)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(branch_name, sale_date) DO UPDATE SET
         cash_fils = excluded.cash_fils,
         card_fils = excluded.card_fils,
         bank_fils = excluded.bank_fils,
         updated_at = CURRENT_TIMESTAMP`
    ).bind(id, branch, date, cashFils, cardFils, bankFils).run()
    const row = await env.DB.prepare(
      'SELECT id, branch_name, sale_date, cash_fils, card_fils, bank_fils, created_at, updated_at FROM branch_daily_sales WHERE branch_name = ? AND sale_date = ?'
    ).bind(branch, date).first<Record<string, unknown>>()
    if (!row) throw new Error('Saved row could not be read')
    return json({ ok: true, record: mapRow(row) }, 201)
  } catch {
    return json({ ok: false, error: 'تعذر حفظ مبيعات الفرع في قاعدة البيانات' }, 500)
  }
}
