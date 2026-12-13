interface Env { DB: D1Database }
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
const validPeriod = (value: unknown) => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url)
  const employeeId = url.searchParams.get('employeeId')
  const period = url.searchParams.get('period')
  if (!employeeId) return json({ ok: false, error: 'حدد الموظف لعرض كشف حسابه' }, 400)
  try {
    const result = await env.DB.prepare(`
      SELECT id, period, transaction_type, amount_fils, payment_method, notes, created_at
      FROM employee_payroll_transactions WHERE employee_id = ?
      ${validPeriod(period) ? 'AND period = ?' : ''}
      ORDER BY created_at DESC LIMIT 500
    `).bind(...(validPeriod(period) ? [employeeId, period] : [employeeId])).all()
    return json({ ok: true, transactions: result.results.map((r: Record<string, unknown>) => ({
      id: r.id, period: r.period, type: r.transaction_type, amount: Number(r.amount_fils) / 1000,
      paymentMethod: r.payment_method, notes: r.notes, createdAt: r.created_at
    })) })
  } catch {
    return json({ ok: false, error: 'تعذر تحميل كشف حساب الموظف' }, 503)
  }
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: { employeeId?: unknown; type?: unknown; amount?: unknown; period?: unknown; paymentMethod?: unknown; notes?: unknown }
  try { body = await request.json() as typeof body } catch { return json({ ok: false, error: 'صيغة البيانات غير صحيحة' }, 400) }
  const employeeId = typeof body.employeeId === 'string' ? body.employeeId : ''
  const type = body.type === 'withdrawal' || body.type === 'salary_payment' ? body.type : ''
  const amount = Number(body.amount)
  const period = validPeriod(body.period) ? body.period : ''
  const paymentMethod = body.paymentMethod === 'bank' ? 'bank' : 'cash'
  const notes = typeof body.notes === 'string' ? body.notes.trim() : ''
  if (!employeeId || !type || !period || !Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
    return json({ ok: false, error: 'تحقق من الموظف ونوع الحركة والشهر والمبلغ' }, 400)
  }
  try {
    const employee = await env.DB.prepare('SELECT monthly_salary_fils FROM employees WHERE id = ? AND is_active = 1').bind(employeeId).first() as { monthly_salary_fils: number } | null
    if (!employee) return json({ ok: false, error: 'الموظف غير موجود أو غير نشط' }, 404)
    const totals = await env.DB.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN transaction_type = 'withdrawal' THEN amount_fils ELSE 0 END), 0) AS withdrawals,
        COALESCE(SUM(CASE WHEN transaction_type = 'salary_payment' THEN amount_fils ELSE 0 END), 0) AS paid
      FROM employee_payroll_transactions WHERE employee_id = ? AND period = ?
    `).bind(employeeId, period).first() as { withdrawals: number; paid: number }
    const remaining = Number(employee.monthly_salary_fils) - Number(totals?.withdrawals || 0) - Number(totals?.paid || 0)
    const amountFils = Math.round(amount * 1000)
    if (amountFils <= 0 || amountFils > remaining) {
      return json({ ok: false, error: 'المبلغ أكبر من المتبقي من راتب هذا الشهر' }, 400)
    }
    if (type === 'salary_payment' && amountFils !== remaining) {
      return json({ ok: false, error: 'صرف الراتب يجب أن يكون بقيمة المتبقي كاملاً حسب الإعداد المعتمد' }, 400)
    }
    const id = crypto.randomUUID()
    await env.DB.prepare(`
      INSERT INTO employee_payroll_transactions (id, employee_id, period, transaction_type, amount_fils, payment_method, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).bind(id, employeeId, period, type, amountFils, paymentMethod, notes || null).run()
    return json({ ok: true, transaction: { id, employeeId, period, type, amount: amountFils / 1000, paymentMethod, notes, createdAt: new Date().toISOString() }, remaining: (remaining - amountFils) / 1000 }, 201)
  } catch {
    return json({ ok: false, error: 'تعذر تسجيل حركة الموظف في قاعدة البيانات' }, 500)
  }
}
