interface Env { DB: D1Database }
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const requestedMonth = new URL(request.url).searchParams.get('month') || ''
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth) ? requestedMonth : new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 7)
  try {
    const result = await env.DB.prepare(`
      SELECT e.id, e.name, e.phone, e.monthly_salary_fils, e.is_active, e.notes, e.created_at,
        COALESCE(SUM(CASE WHEN t.transaction_type = 'withdrawal' THEN t.amount_fils ELSE 0 END), 0) AS withdrawals_fils,
        COALESCE(SUM(CASE WHEN t.transaction_type = 'salary_payment' THEN t.amount_fils ELSE 0 END), 0) AS paid_fils
      FROM employees e
      LEFT JOIN employee_payroll_transactions t ON t.employee_id = e.id
        AND t.period = ?
      WHERE e.is_active = 1
      GROUP BY e.id
      ORDER BY e.is_active DESC, e.name COLLATE NOCASE
    `).bind(month).all()
    return json({ ok: true, employees: result.results.map((r: Record<string, unknown>) => ({
      id: r.id, name: r.name, phone: r.phone, monthlySalary: Number(r.monthly_salary_fils) / 1000,
      isActive: Number(r.is_active) === 1, notes: r.notes,
      withdrawals: Number(r.withdrawals_fils) / 1000, paid: Number(r.paid_fils) / 1000,
      remaining: Math.max(0, Number(r.monthly_salary_fils) - Number(r.withdrawals_fils) - Number(r.paid_fils)) / 1000
    })) })
  } catch {
    return json({ ok: false, error: 'تعذر تحميل الموظفين. تأكد من تطبيق ترحيل قاعدة البيانات.' }, 503)
  }
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: { name?: unknown; phone?: unknown; monthlySalary?: unknown; notes?: unknown }
  try { body = await request.json() as typeof body } catch { return json({ ok: false, error: 'صيغة البيانات غير صحيحة' }, 400) }
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const phone = typeof body.phone === 'string' ? body.phone.trim() : ''
  const notes = typeof body.notes === 'string' ? body.notes.trim() : ''
  const salary = Number(body.monthlySalary)
  if (!name || name.length > 120 || !Number.isFinite(salary) || salary <= 0 || salary > 1000000) {
    return json({ ok: false, error: 'أدخل اسم الموظف وراتباً شهرياً صحيحاً' }, 400)
  }
  const id = crypto.randomUUID()
  try {
    await env.DB.prepare('INSERT INTO employees (id, name, phone, monthly_salary_fils, notes) VALUES (?, ?, ?, ?, ?)')
      .bind(id, name, phone || null, Math.round(salary * 1000), notes || null).run()
    return json({ ok: true, employee: { id, name, phone, monthlySalary: Math.round(salary * 1000) / 1000, isActive: true, withdrawals: 0, paid: 0, remaining: Math.round(salary * 1000) / 1000 } }, 201)
  } catch {
    return json({ ok: false, error: 'تعذر حفظ الموظف في قاعدة البيانات' }, 500)
  }
}
