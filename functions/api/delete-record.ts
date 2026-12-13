interface Env { DB: D1Database }
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

type DeleteKind = 'income' | 'expense' | 'branch-sale' | 'sale' | 'purchase' |
  'product' | 'material' | 'employee' | 'payroll-transaction' | 'supplier-payment' | 'supplier'

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: { kind?: unknown; id?: unknown }
  try { body = await request.json() as typeof body }
  catch { return json({ ok: false, error: 'صيغة البيانات غير صحيحة' }, 400) }

  const kind = String(body.kind || '') as DeleteKind
  const id = typeof body.id === 'string' ? body.id.trim() : ''
  const allowed: DeleteKind[] = ['income','expense','branch-sale','sale','purchase','product','material','employee','payroll-transaction','supplier-payment','supplier']
  if (!allowed.includes(kind) || !id || id.length > 100) {
    return json({ ok: false, error: 'نوع السجل أو معرّفه غير صحيح' }, 400)
  }

  try {
    if (kind === 'income' || kind === 'expense') {
      const table = kind === 'income' ? 'income_entries' : 'expenses'
      const result = await env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id).run()
      if (!Number(result.meta?.changes || 0)) return json({ ok: false, error: 'السجل غير موجود' }, 404)
    } else if (kind === 'branch-sale') {
      const result = await env.DB.prepare('DELETE FROM branch_daily_sales WHERE id = ?').bind(id).run()
      if (!Number(result.meta?.changes || 0)) return json({ ok: false, error: 'سجل مبيعات الفرع غير موجود' }, 404)
    } else if (kind === 'sale') {
      const result = await env.DB.prepare("UPDATE sales SET status = 'void' WHERE id = ? AND status = 'posted'").bind(id).run()
      if (!Number(result.meta?.changes || 0)) return json({ ok: false, error: 'الفاتورة غير موجودة أو ملغاة مسبقاً' }, 404)
    } else if (kind === 'purchase') {
      const purchase = await env.DB.prepare("SELECT id, invoice_no FROM purchases WHERE id = ? AND status = 'posted'").bind(id).first<{id:string;invoice_no:string}>()
      if (!purchase) return json({ ok: false, error: 'فاتورة الشراء غير موجودة أو ملغاة مسبقاً' }, 404)
      const lines = await env.DB.prepare('SELECT material_id, quantity_milli_units, material_name FROM material_purchase_items WHERE purchase_id = ?').bind(id).all<{material_id:string;quantity_milli_units:number;material_name:string}>()
      const statements = []
      for (const line of lines.results) {
        const stock = await env.DB.prepare('SELECT stock_milli_units FROM inventory_materials WHERE id = ?').bind(line.material_id).first<{stock_milli_units:number}>()
        if (!stock || Number(stock.stock_milli_units) < Number(line.quantity_milli_units)) {
          return json({ ok: false, error: 'لا يمكن إلغاء الفاتورة لأن جزءاً من الكمية تم استهلاكه أو لم يعد متوفراً. صحّح المخزون أولاً أو راجع حركة المادة.' }, 409)
        }
        statements.push(env.DB.prepare('UPDATE inventory_materials SET stock_milli_units = stock_milli_units - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').bind(line.quantity_milli_units, line.material_id))
        statements.push(env.DB.prepare("INSERT INTO material_movements(id, material_id, movement_type, quantity_delta_milli_units, reference_type, reference_id, notes) VALUES(?, ?, 'adjustment', ?, 'purchase_void', ?, ?)").bind(crypto.randomUUID(), line.material_id, -Number(line.quantity_milli_units), id, 'عكس فاتورة شراء ملغاة ' + purchase.invoice_no))
      }
      statements.push(env.DB.prepare("UPDATE purchases SET status = 'void' WHERE id = ? AND status = 'posted'").bind(id))
      await env.DB.batch(statements)
    } else if (kind === 'product') {
      const result = await env.DB.prepare('UPDATE products SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND is_active = 1').bind(id).run()
      if (!Number(result.meta?.changes || 0)) return json({ ok: false, error: 'الصنف غير موجود أو محذوف مسبقاً' }, 404)
    } else if (kind === 'material') {
      const result = await env.DB.prepare('UPDATE inventory_materials SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND is_active = 1').bind(id).run()
      if (!Number(result.meta?.changes || 0)) return json({ ok: false, error: 'المادة غير موجودة أو محذوفة مسبقاً' }, 404)
    } else if (kind === 'employee') {
      const result = await env.DB.prepare('UPDATE employees SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND is_active = 1').bind(id).run()
      if (!Number(result.meta?.changes || 0)) return json({ ok: false, error: 'الموظف غير موجود أو مؤرشف مسبقاً' }, 404)
    } else if (kind === 'payroll-transaction') {
      const result = await env.DB.prepare('DELETE FROM employee_payroll_transactions WHERE id = ?').bind(id).run()
      if (!Number(result.meta?.changes || 0)) return json({ ok: false, error: 'حركة الراتب غير موجودة' }, 404)
    } else if (kind === 'supplier-payment') {
      const result = await env.DB.prepare('DELETE FROM supplier_payments WHERE id = ?').bind(id).run()
      if (!Number(result.meta?.changes || 0)) return json({ ok: false, error: 'دفعة المورد غير موجودة' }, 404)
    } else if (kind === 'supplier') {
      const supplier = await env.DB.prepare("SELECT id, opening_balance_fils FROM parties WHERE id = ? AND type IN ('supplier','both')").bind(id).first<{id:string;opening_balance_fils:number}>()
      if (!supplier) return json({ ok: false, error: 'المورد غير موجود' }, 404)
      const [purchases, payments] = await Promise.all([
        env.DB.prepare('SELECT COUNT(*) AS count FROM purchases WHERE supplier_id = ?').bind(id).first<{count:number}>(),
        env.DB.prepare('SELECT COUNT(*) AS count FROM supplier_payments WHERE supplier_id = ?').bind(id).first<{count:number}>()
      ])
      if (Number(supplier.opening_balance_fils) !== 0 || Number(purchases?.count) || Number(payments?.count)) {
        return json({ ok: false, error: 'لا يمكن حذف المورد لوجود رصيد افتتاحي أو فواتير أو دفعات مرتبطة به. احتفظ بسجل حسابه أو صفّر رصيده أولاً.' }, 409)
      }
      await env.DB.prepare('DELETE FROM parties WHERE id = ?').bind(id).run()
    }
    return json({ ok: true, kind, id })
  } catch {
    return json({ ok: false, error: 'تعذر حذف السجل. لم يتم تأكيد أي تغيير؛ تحقق من ارتباطاته بعمليات أخرى.' }, 500)
  }
}
