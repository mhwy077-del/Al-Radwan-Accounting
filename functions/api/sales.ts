interface Env { DB: D1Database }
interface SaleLineInput { productId?: unknown; quantity?: unknown }
interface SaleInput { items?: unknown; discount?: unknown; paid?: unknown; paymentMethod?: unknown; notes?: unknown }
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const result = await env.DB.prepare(
      'SELECT id, invoice_no, subtotal_fils, discount_fils, total_fils, paid_fils, payment_method, status, created_at FROM sales ORDER BY created_at DESC LIMIT 200'
    ).all()
    return json({ ok: true, sales: result.results.map((r: Record<string, unknown>) => ({
      id:r.id, invoiceNo:r.invoice_no, subtotal:Number(r.subtotal_fils)/1000,
      discount:Number(r.discount_fils)/1000, total:Number(r.total_fils)/1000,
      paid:Number(r.paid_fils)/1000, due:(Number(r.total_fils)-Number(r.paid_fils))/1000,
      paymentMethod:r.payment_method, status:r.status, createdAt:r.created_at
    })) })
  } catch { return json({ ok:false, error:'تعذر تحميل فواتير المبيعات' },503) }
}
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: SaleInput
  try { body = await request.json() as SaleInput } catch { return json({ok:false,error:'صيغة البيانات غير صحيحة'},400) }
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 100) return json({ok:false,error:'أضف صنفاً واحداً على الأقل للفاتورة'},400)
  const paymentMethod = ['cash','bank','card','credit'].includes(String(body.paymentMethod)) ? String(body.paymentMethod) : 'cash'
  const discount = Number(body.discount ?? 0)
  const paid = Number(body.paid ?? 0)
  if (!Number.isFinite(discount) || discount < 0 || !Number.isFinite(paid) || paid < 0) return json({ok:false,error:'قيمة الخصم أو المقبوض غير صحيحة'},400)

  const quantities = new Map<string, number>()
  for (const raw of body.items as SaleLineInput[]) {
    const productId = typeof raw.productId === 'string' ? raw.productId : ''
    const quantity = Number(raw.quantity)
    if (!productId || !Number.isFinite(quantity) || quantity <= 0 || quantity > 100000) return json({ok:false,error:'تحقق من الأصناف والكميات في الفاتورة'},400)
    quantities.set(productId, (quantities.get(productId) || 0) + quantity)
  }

  const lines: {productId:string;name:string;quantity:number;unitPrice:number;lineTotal:number}[] = []
  try {
    for (const [productId, quantity] of quantities) {
      const row = await env.DB.prepare(
        'SELECT id, name, sale_price_fils, stock_milli_units FROM products WHERE id = ? AND is_active = 1'
      ).bind(productId).first<Record<string, unknown>>()
      if (!row) return json({ok:false,error:'أحد الأصناف غير موجود أو غير فعال'},404)
      const unitPrice = Number(row.sale_price_fils)
      const quantityMilli = Math.round(quantity * 1000)
      if (!Number.isSafeInteger(quantityMilli) || quantityMilli <= 0) return json({ok:false,error:'كمية الصنف أكبر من الحد المسموح'},400)
      if (Number(row.stock_milli_units) < quantityMilli) return json({ok:false,error:'المخزون غير كافٍ للصنف: '+String(row.name)},409)
      lines.push({productId,name:String(row.name),quantity:quantityMilli,unitPrice,lineTotal:Math.round(quantityMilli * unitPrice / 1000)})
    }
    const subtotal = lines.reduce((sum,line)=>sum+line.lineTotal,0)
    const discountFils = Math.round(discount*1000)
    const total = subtotal-discountFils
    const paidFils = Math.round(paid*1000)
    if (discountFils > subtotal) return json({ok:false,error:'الخصم لا يمكن أن يتجاوز إجمالي الفاتورة'},400)
    if (paidFils > total) return json({ok:false,error:'المبلغ المقبوض لا يمكن أن يتجاوز صافي الفاتورة'},400)
    if (paymentMethod === 'credit' && paidFils > 0) return json({ok:false,error:'اختر نقداً أو بطاقة أو تحويل عند تسجيل دفعة جزئية'},400)
    const id = crypto.randomUUID()
    const invoiceNo = 'SAL-' + new Date().toISOString().replace(/[-:TZ.]/g,'').slice(0,14) + '-' + crypto.randomUUID().slice(0,4).toUpperCase()
    const statements = [env.DB.prepare(
      'INSERT INTO sales (id, invoice_no, subtotal_fils, discount_fils, total_fils, paid_fils, payment_method, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).bind(id,invoiceNo,subtotal,discountFils,total,paidFils,paymentMethod,'posted',typeof body.notes==='string'?body.notes.slice(0,500):null)]
    for (const line of lines) {
      const itemId = crypto.randomUUID()
      statements.push(env.DB.prepare(
        'INSERT INTO sale_items (id, sale_id, product_id, product_name, quantity_milli_units, unit_price_fils, line_total_fils) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).bind(itemId,id,line.productId,line.name,line.quantity,line.unitPrice,line.lineTotal))
      statements.push(env.DB.prepare(
        'UPDATE products SET stock_milli_units = stock_milli_units - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
      ).bind(line.quantity,line.productId))
      statements.push(env.DB.prepare(
        'INSERT INTO inventory_movements (id, product_id, movement_type, quantity_delta_milli_units, reference_type, reference_id, notes) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).bind(crypto.randomUUID(),line.productId,'sale',-line.quantity,'sale',id,invoiceNo))
    }
    await env.DB.batch(statements)
    return json({ok:true,sale:{id,invoiceNo,subtotal:subtotal/1000,discount:discountFils/1000,total:total/1000,paid:paidFils/1000,due:(total-paidFils)/1000,paymentMethod,createdAt:new Date().toISOString(),items:lines.map(line=>({...line,quantity:line.quantity/1000,unitPrice:line.unitPrice/1000,lineTotal:line.lineTotal/1000}))}},201)
  } catch {
    return json({ok:false,error:'تعذر حفظ الفاتورة. لم يتم اعتمادها؛ تحقق من اتصال قاعدة البيانات.'},500)
  }
}
