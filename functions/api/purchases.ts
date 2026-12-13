interface Env { DB: D1Database }
interface PurchaseLineInput { productId?: unknown; quantity?: unknown; unitCost?: unknown }
interface PurchaseInput { supplierId?: unknown; items?: unknown; discount?: unknown; paid?: unknown; notes?: unknown }
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const result = await env.DB.prepare(
      `SELECT p.id, p.invoice_no, p.supplier_id, COALESCE(pa.name, '') AS supplier_name,
              p.subtotal_fils, p.discount_fils, p.total_fils, p.paid_fils, p.status, p.notes, p.created_at
       FROM purchases p LEFT JOIN parties pa ON pa.id = p.supplier_id
       ORDER BY p.created_at DESC LIMIT 200`
    ).all()
    return json({ ok: true, purchases: result.results.map((r: Record<string, unknown>) => ({
      id:r.id, invoiceNo:r.invoice_no, supplierId:r.supplier_id, supplierName:r.supplier_name,
      subtotal:Number(r.subtotal_fils)/1000, discount:Number(r.discount_fils)/1000,
      total:Number(r.total_fils)/1000, paid:Number(r.paid_fils)/1000,
      due:(Number(r.total_fils)-Number(r.paid_fils))/1000, status:r.status, notes:r.notes, createdAt:r.created_at
    })) })
  } catch { return json({ ok:false, error:'تعذر تحميل فواتير المشتريات' },503) }
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: PurchaseInput
  try { body = await request.json() as PurchaseInput } catch { return json({ok:false,error:'صيغة البيانات غير صحيحة'},400) }
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 100) return json({ok:false,error:'أضف صنفاً واحداً على الأقل لفاتورة الشراء'},400)
  const supplierId = typeof body.supplierId === 'string' && body.supplierId.trim() ? body.supplierId.trim() : null
  const discount = Number(body.discount ?? 0), paid = Number(body.paid ?? 0)
  if (!Number.isFinite(discount) || discount < 0 || !Number.isFinite(paid) || paid < 0) return json({ok:false,error:'قيمة الخصم أو المدفوع غير صحيحة'},400)

  const quantities = new Map<string, {quantity:number;unitCost:number}>()
  for (const raw of body.items as PurchaseLineInput[]) {
    const productId = typeof raw.productId === 'string' ? raw.productId : ''
    const quantity = Number(raw.quantity), unitCost = Number(raw.unitCost)
    if (!productId || !Number.isFinite(quantity) || quantity <= 0 || quantity > 100000 || !Number.isFinite(unitCost) || unitCost < 0 || unitCost > 1000000)
      return json({ok:false,error:'تحقق من الأصناف والكميات وتكلفة الوحدة'},400)
    const existing = quantities.get(productId)
    if (existing && existing.unitCost !== Math.round(unitCost * 1000)) return json({ok:false,error:'لا تكرر الصنف نفسه بتكلفتين مختلفتين في الفاتورة'},400)
    quantities.set(productId,{quantity:(existing?.quantity || 0)+quantity,unitCost:Math.round(unitCost*1000)})
  }

  try {
    if (supplierId) {
      const supplier = await env.DB.prepare("SELECT id FROM parties WHERE id = ? AND type IN ('supplier','both')").bind(supplierId).first()
      if (!supplier) return json({ok:false,error:'المورد المحدد غير موجود أو ليس مورداً'},404)
    }
    const lines: {productId:string;name:string;quantity:number;unitCost:number;lineTotal:number;oldStock:number;oldCost:number}[]=[]
    for (const [productId, item] of quantities) {
      const row = await env.DB.prepare('SELECT id,name,stock_milli_units,cost_price_fils FROM products WHERE id=? AND is_active=1').bind(productId).first<Record<string,unknown>>()
      if (!row) return json({ok:false,error:'أحد الأصناف غير موجود أو غير فعال'},404)
      const quantity = Math.round(item.quantity*1000)
      if (!Number.isSafeInteger(quantity) || quantity<=0) return json({ok:false,error:'كمية الصنف أكبر من الحد المسموح'},400)
      lines.push({productId,name:String(row.name),quantity,unitCost:item.unitCost,lineTotal:Math.round(quantity*item.unitCost/1000),oldStock:Number(row.stock_milli_units),oldCost:Number(row.cost_price_fils)})
    }
    const subtotal=lines.reduce((sum,line)=>sum+line.lineTotal,0), discountFils=Math.round(discount*1000), total=subtotal-discountFils, paidFils=Math.round(paid*1000)
    if (discountFils>subtotal) return json({ok:false,error:'الخصم لا يمكن أن يتجاوز إجمالي الفاتورة'},400)
    if (paidFils>total) return json({ok:false,error:'المبلغ المدفوع لا يمكن أن يتجاوز صافي الفاتورة'},400)
    const id=crypto.randomUUID()
    const invoiceNo='PUR-'+new Date().toISOString().replace(/[-:TZ.]/g,'').slice(0,14)+'-'+crypto.randomUUID().slice(0,4).toUpperCase()
    const statements=[env.DB.prepare('INSERT INTO purchases (id,invoice_no,supplier_id,subtotal_fils,discount_fils,total_fils,paid_fils,status,notes) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(id,invoiceNo,supplierId,subtotal,discountFils,total,paidFils,'posted',typeof body.notes==='string'?body.notes.slice(0,500):null)]
    for(const line of lines){
      statements.push(env.DB.prepare('INSERT INTO purchase_items (id,purchase_id,product_id,product_name,quantity_milli_units,unit_cost_fils,line_total_fils) VALUES (?,?,?,?,?,?,?)')
        .bind(crypto.randomUUID(),id,line.productId,line.name,line.quantity,line.unitCost,line.lineTotal))
      const newStock=line.oldStock+line.quantity
      const averageCost=newStock>0?Math.round((line.oldStock*line.oldCost+line.quantity*line.unitCost)/newStock):line.unitCost
      statements.push(env.DB.prepare('UPDATE products SET stock_milli_units=stock_milli_units+?, cost_price_fils=?, updated_at=CURRENT_TIMESTAMP WHERE id=?')
        .bind(line.quantity,averageCost,line.productId))
      statements.push(env.DB.prepare('INSERT INTO inventory_movements (id,product_id,movement_type,quantity_delta_milli_units,reference_type,reference_id,notes) VALUES (?,?,?,?,?,?,?)')
        .bind(crypto.randomUUID(),line.productId,'purchase',line.quantity,'purchase',id,invoiceNo))
    }
    await env.DB.batch(statements)
    return json({ok:true,purchase:{id,invoiceNo,supplierId,subtotal:subtotal/1000,discount:discountFils/1000,total:total/1000,paid:paidFils/1000,due:(total-paidFils)/1000,createdAt:new Date().toISOString(),items:lines.map(line=>({productId:line.productId,name:line.name,quantity:line.quantity/1000,unitCost:line.unitCost/1000,lineTotal:line.lineTotal/1000}))}},201)
  } catch { return json({ok:false,error:'تعذر حفظ فاتورة الشراء. لم يتم اعتمادها؛ تحقق من اتصال قاعدة البيانات.'},500) }
}
