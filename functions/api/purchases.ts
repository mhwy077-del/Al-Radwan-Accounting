interface Env { DB: D1Database }
interface PurchaseLineInput { productId?: unknown; quantity?: unknown; unitCost?: unknown }
interface PurchaseInput { items?: unknown; supplierName?: unknown; paid?: unknown; paymentMethod?: unknown; notes?: unknown }
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
const methods = ['cash','bank','card']
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const result = await env.DB.prepare(`
      SELECT p.id,p.invoice_no,p.subtotal_fils,p.discount_fils,p.total_fils,p.paid_fils,
             p.payment_method,p.status,p.notes,p.created_at,pt.name AS supplier_name
      FROM purchases p LEFT JOIN parties pt ON pt.id=p.supplier_id
      ORDER BY p.created_at DESC LIMIT 200
    `).all()
    const purchases = []
    for (const raw of result.results as Record<string, unknown>[]) {
      const items = await env.DB.prepare(
        'SELECT product_id,product_name,quantity_milli_units,unit_cost_fils,line_total_fils FROM purchase_items WHERE purchase_id=?'
      ).bind(raw.id).all()
      purchases.push({
        id:raw.id, invoiceNo:raw.invoice_no, supplierName:raw.supplier_name || '',
        subtotal:Number(raw.subtotal_fils)/1000, discount:Number(raw.discount_fils)/1000,
        total:Number(raw.total_fils)/1000, paid:Number(raw.paid_fils)/1000,
        due:(Number(raw.total_fils)-Number(raw.paid_fils))/1000,
        paymentMethod:raw.payment_method || 'cash', status:raw.status, notes:raw.notes,
        createdAt:raw.created_at,
        items:items.results.map((x: Record<string,unknown>)=>({
          productId:x.product_id,name:x.product_name,quantity:Number(x.quantity_milli_units)/1000,
          unitCost:Number(x.unit_cost_fils)/1000,lineTotal:Number(x.line_total_fils)/1000
        }))
      })
    }
    return json({ok:true,purchases})
  } catch { return json({ok:false,error:'تعذر تحميل فواتير المشتريات'},503) }
}
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: PurchaseInput
  try { body=await request.json() as PurchaseInput } catch { return json({ok:false,error:'صيغة البيانات غير صحيحة'},400) }
  if (!Array.isArray(body.items) || body.items.length===0 || body.items.length>100) return json({ok:false,error:'أضف صنفاً واحداً على الأقل إلى فاتورة الشراء'},400)
  const paymentMethod=methods.includes(String(body.paymentMethod))?String(body.paymentMethod):'cash'
  const paid=Number(body.paid ?? 0)
  if (!Number.isFinite(paid)||paid<0) return json({ok:false,error:'المبلغ المدفوع غير صحيح'},400)
  const quantities=new Map<string,{quantity:number;unitCost:number}>()
  for(const raw of body.items as PurchaseLineInput[]){
    const productId=typeof raw.productId==='string'?raw.productId:''
    const quantity=Number(raw.quantity), unitCost=Number(raw.unitCost)
    if(!productId||!Number.isFinite(quantity)||quantity<=0||quantity>100000||!Number.isFinite(unitCost)||unitCost<0||unitCost>1000000)
      return json({ok:false,error:'تحقق من الأصناف والكميات وتكلفة الشراء'},400)
    const old=quantities.get(productId)
    quantities.set(productId,{quantity:(old?.quantity||0)+quantity,unitCost})
  }
  try {
    const lines=[]
    for(const [productId,v] of quantities){
      const product=await env.DB.prepare('SELECT id,name FROM products WHERE id=? AND is_active=1').bind(productId).first<Record<string,unknown>>()
      if(!product) return json({ok:false,error:'أحد الأصناف غير موجود أو غير فعال'},404)
      const quantity=Math.round(v.quantity*1000), unitCost=Math.round(v.unitCost*1000)
      if(!Number.isSafeInteger(quantity)||quantity<=0) return json({ok:false,error:'كمية الصنف أكبر من الحد المسموح'},400)
      lines.push({productId,name:String(product.name),quantity,unitCost,lineTotal:Math.round(quantity*unitCost/1000)})
    }
    const subtotal=lines.reduce((n,x)=>n+x.lineTotal,0), paidFils=Math.round(paid*1000)
    if(paidFils>subtotal) return json({ok:false,error:'المبلغ المدفوع لا يمكن أن يتجاوز إجمالي الفاتورة'},400)
    const supplierName=typeof body.supplierName==='string'?body.supplierName.trim().slice(0,120):''
    let supplierId:string|null=null
    if(supplierName){
      const existing=await env.DB.prepare("SELECT id FROM parties WHERE type IN ('supplier','both') AND name=? ORDER BY created_at LIMIT 1").bind(supplierName).first<{id:string}>()
      supplierId=existing?.id || crypto.randomUUID()
    }
    const id=crypto.randomUUID()
    const invoiceNo='PUR-'+new Date().toISOString().replace(/[-:TZ.]/g,'').slice(0,14)+'-'+crypto.randomUUID().slice(0,4).toUpperCase()
    const statements=[]
    if(supplierName&&!await env.DB.prepare("SELECT id FROM parties WHERE type IN ('supplier','both') AND name=? LIMIT 1").bind(supplierName).first())
      statements.push(env.DB.prepare("INSERT INTO parties (id,type,name) VALUES (?,'supplier',?)").bind(supplierId,supplierName))
    statements.push(env.DB.prepare(
      'INSERT INTO purchases (id,invoice_no,supplier_id,subtotal_fils,discount_fils,total_fils,paid_fils,payment_method,status,notes) VALUES (?,?,?,?,0,?,?,?,\'posted\',?)'
    ).bind(id,invoiceNo,supplierId,subtotal,subtotal,paidFils,paymentMethod,typeof body.notes==='string'?body.notes.slice(0,500):null))
    for(const line of lines){
      statements.push(env.DB.prepare('INSERT INTO purchase_items (id,purchase_id,product_id,product_name,quantity_milli_units,unit_cost_fils,line_total_fils) VALUES (?,?,?,?,?,?,?)')
        .bind(crypto.randomUUID(),id,line.productId,line.name,line.quantity,line.unitCost,line.lineTotal))
      statements.push(env.DB.prepare('UPDATE products SET stock_milli_units=stock_milli_units+?,cost_price_fils=?,updated_at=CURRENT_TIMESTAMP WHERE id=?')
        .bind(line.quantity,line.unitCost,line.productId))
      statements.push(env.DB.prepare('INSERT INTO inventory_movements (id,product_id,movement_type,quantity_delta_milli_units,reference_type,reference_id,notes) VALUES (?,?,?,?,?,?,?)')
        .bind(crypto.randomUUID(),line.productId,'purchase',line.quantity,'purchase',id,invoiceNo))
    }
    await env.DB.batch(statements)
    return json({ok:true,purchase:{id,invoiceNo,supplierName,subtotal:subtotal/1000,total:subtotal/1000,paid:paidFils/1000,due:(subtotal-paidFils)/1000,paymentMethod,createdAt:new Date().toISOString(),items:lines.map(x=>({...x,quantity:x.quantity/1000,unitCost:x.unitCost/1000,lineTotal:x.lineTotal/1000}))}},201)
  } catch { return json({ok:false,error:'تعذر حفظ فاتورة الشراء؛ لم يتم اعتمادها'},500) }
}
