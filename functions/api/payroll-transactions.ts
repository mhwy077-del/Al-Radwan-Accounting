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
  const amountFils = Math.round(amount * 1000)
  if (amountFils <= 0) return json({ ok: false, error: 'المبلغ أقل من أصغر وحدة نقدية مسموحة' }, 400)
  try {
    const id = crypto.randomUUID()
    const insert = await env.DB.prepare(`
      INSERT INTO employee_payroll_transactions
        (id, employee_id, period, transaction_type, amount_fils, payment_method, notes)
      SELECT ?, e.id, ?, ?, ?, ?, ?
      FROM employees e
      WHERE e.id = ? AND e.is_active = 1
        AND ? <= (
          e.monthly_salary_fils
          - COALESCE((SELECT SUM(amount_fils) FROM employee_payroll_transactions WHERE employee_id = e.id AND period = ? AND transaction_type = 'withdrawal'), 0)
          - COALESCE((SELECT SUM(amount_fils) FROM employee_payroll_transactions WHERE employee_id = e.id AND period = ? AND transaction_type = 'salary_payment'), 0)
        )
        AND (? <> 'salary_payment' OR ? = (
          e.monthly_salary_fils
          - COALESCE((SELECT SUM(amount_fils) FROM employee_payroll_transactions WHERE employee_id = e.id AND period = ? AND transaction_type = 'withdrawal'), 0)
          - COALESCE((SELECT SUM(amount_fils) FROM employee_payroll_transactions WHERE employee_id = e.id AND period = ? AND transaction_type = 'salary_payment'), 0)
        ))
    `).bind(id, period, type, amountFils, paymentMethod, notes || null,
      employeeId, amountFils, period, period, type, amountFils, period, period).run()
    if (Number(insert.meta?.changes || 0) !== 1) {
      return json({ ok: false, error: 'تعذر تسجيل الحركة: تحقق من الموظف أو أن المبلغ لا يتجاوز الراتب المتبقي، وصرف الراتب يجب أن يكون للمتبقي كاملاً' }, 400)
    }
    const totals = await env.DB.prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN transaction_type = 'withdrawal' THEN amount_fils ELSE 0 END), 0) AS withdrawals,
        COALESCE(SUM(CASE WHEN transaction_type = 'salary_payment' THEN amount_fils ELSE 0 END), 0) AS paid
      FROM employee_payroll_transactions WHERE employee_id = ? AND period = ?
    `).bind(employeeId, period).first() as { withdrawals: number; paid: number }
    const salary = await env.DB.prepare('SELECT monthly_salary_fils FROM employees WHERE id = ?').bind(employeeId).first() as { monthly_salary_fils: number }
    const remainingAfter = Math.max(0, Number(salary.monthly_salary_fils) - Number(totals?.withdrawals || 0) - Number(totals?.paid || 0))
    return json({ ok: true, transaction: { id, employeeId, period, type, amount: amountFils / 1000, paymentMethod, notes, createdAt: new Date().toISOString() }, remaining: remainingAfter / 1000 }, 201)
  } catch {
    return json({ ok: false, error: 'تعذر تسجيل حركة الموظف في قاعدة البيانات' }, 500)
  }
}
