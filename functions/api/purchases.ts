interface Env { DB: D1Database }
interface PurchaseLineInput { materialName?: unknown; unit?: unknown; quantity?: unknown; lineTotal?: unknown }
interface PurchaseInput { items?: unknown; supplierId?: unknown; supplierName?: unknown; paid?: unknown; paymentMethod?: unknown; notes?: unknown }
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
const methods=['cash','bank','card']
export const onRequestGet:PagesFunction<Env>=async({env})=>{
  try{
    const result=await env.DB.prepare(`SELECT p.id,p.invoice_no,p.supplier_id,p.subtotal_fils,p.discount_fils,p.total_fils,p.paid_fils,p.payment_method,p.status,p.notes,p.created_at,pt.name AS supplier_name,pt.opening_balance_fils AS supplier_opening_balance_fils FROM purchases p LEFT JOIN parties pt ON pt.id=p.supplier_id WHERE p.status='posted' ORDER BY p.created_at ASC,p.id ASC`).all()
    const paymentRows=await env.DB.prepare("SELECT supplier_id,COALESCE(SUM(amount_fils),0) AS amount_fils FROM supplier_payments GROUP BY supplier_id").all<{supplier_id:string;amount_fils:number}>()
    const paymentPools=new Map<string,number>((paymentRows.results||[]).map(row=>[String(row.supplier_id),Number(row.amount_fils||0)] as [string,number]))
    const allocations=new Map<string,number>()
    const allRows=result.results as Record<string,unknown>[]
    const openingBalances=new Map<string,number>()
    for(const row of allRows){
      const supplierId=String(row.supplier_id||'')
      if(supplierId&&!openingBalances.has(supplierId))openingBalances.set(supplierId,Number(row.supplier_opening_balance_fils||0))
    }
    for(const [supplierId,openingBalance] of openingBalances)paymentPools.set(supplierId,Math.max(0,(paymentPools.get(supplierId)||0)-openingBalance))
    for(const row of allRows){
      const supplierId=String(row.supplier_id||'')
      const available=paymentPools.get(supplierId)||0
      const invoiceDue=Math.max(0,Number(row.total_fils)-Number(row.paid_fils))
      const allocated=Math.min(available,invoiceDue)
      if(supplierId){allocations.set(String(row.id),allocated);paymentPools.set(supplierId,available-allocated)}
    }
    const purchases=[]
    for(const raw of allRows.slice(-200).reverse()){
      const [oldItems,materialItems]=await Promise.all([
        env.DB.prepare('SELECT product_id,product_name,quantity_milli_units,unit_cost_fils,line_total_fils FROM purchase_items WHERE purchase_id=?').bind(raw.id).all(),
        env.DB.prepare('SELECT material_id,material_name,quantity_milli_units,unit_cost_fils,line_total_fils FROM material_purchase_items WHERE purchase_id=?').bind(raw.id).all()
      ])
      const items=[
        ...(oldItems.results as Record<string,unknown>[]).map(x=>({id:x.product_id,kind:'product',name:x.product_name,unit:'',quantity:Number(x.quantity_milli_units)/1000,unitCost:Number(x.unit_cost_fils)/1000,lineTotal:Number(x.line_total_fils)/1000})),
        ...(materialItems.results as Record<string,unknown>[]).map(x=>({id:x.material_id,kind:'material',name:x.material_name,unit:'',quantity:Number(x.quantity_milli_units)/1000,unitCost:Number(x.unit_cost_fils)/1000,lineTotal:Number(x.line_total_fils)/1000}))
      ]
      const totalFils=Number(raw.total_fils),paidFils=Math.min(totalFils,Number(raw.paid_fils)+Number(allocations.get(String(raw.id))||0)),dueFils=Math.max(0,totalFils-paidFils)
      purchases.push({id:raw.id,invoiceNo:raw.invoice_no,supplierName:raw.supplier_name||'',subtotal:Number(raw.subtotal_fils)/1000,total:totalFils/1000,paid:paidFils/1000,due:dueFils/1000,paymentMethod:raw.payment_method||'cash',status:dueFils===0?'paid':paidFils>0?'partial':'unpaid',notes:raw.notes,createdAt:raw.created_at,items})
    }
    return json({ok:true,purchases})
  }catch{return json({ok:false,error:'تعذر تحميل فواتير المشتريات'},503)}
}
export const onRequestPost:PagesFunction<Env>=async({request,env})=>{
  let body:PurchaseInput
  try{body=await request.json() as PurchaseInput}catch{return json({ok:false,error:'صيغة البيانات غير صحيحة'},400)}
  if(!Array.isArray(body.items)||body.items.length===0||body.items.length>100)return json({ok:false,error:'أضف مادة واحدة على الأقل إلى الفاتورة'},400)
  const paymentMethod=methods.includes(String(body.paymentMethod))?String(body.paymentMethod):'cash'
  const lines:{name:string;unit:string;quantity:number;lineTotal:number;unitCost:number;materialId:string}[]=[]
  for(const raw of body.items as PurchaseLineInput[]){
    const name=typeof raw.materialName==='string'?raw.materialName.trim().slice(0,120):''
    const unit=typeof raw.unit==='string'&&raw.unit.trim()?raw.unit.trim().slice(0,30):'وحدة'
    const quantity=Number(raw.quantity),lineTotal=Number(raw.lineTotal)
    if(!name||!Number.isFinite(quantity)||quantity<=0||quantity>1000000||!Number.isFinite(lineTotal)||lineTotal<0||lineTotal>1000000000)return json({ok:false,error:'تحقق من اسم المادة والكمية والتكلفة الإجمالية'},400)
    const qty=Math.round(quantity*1000),total=Math.round(lineTotal*1000)
    if(!Number.isSafeInteger(qty)||qty<=0)return json({ok:false,error:'الكمية أكبر من الحد المسموح'},400)
    lines.push({name,unit,quantity:qty,lineTotal:total,unitCost:Math.round(total/qty*1000),materialId:''})
  }
  const subtotal=lines.reduce((s,x)=>s+x.lineTotal,0),paid=Number(body.paid??0),paidFils=Math.round(paid*1000)
  if(!Number.isFinite(paid)||paid<0||paidFils>subtotal)return json({ok:false,error:'تحقق من المبلغ المدفوع وإجمالي الفاتورة'},400)
  const supplierName=typeof body.supplierName==='string'?body.supplierName.trim().slice(0,120):''
  const requestedSupplierId=typeof body.supplierId==='string'?body.supplierId.trim():''
  try{
    const id=crypto.randomUUID(),invoiceNo='PUR-'+new Date().toISOString().replace(/[-:TZ.]/g,'').slice(0,14)+'-'+crypto.randomUUID().slice(0,4).toUpperCase()
    let supplierId:string|null=null
    const statements=[]
    if(requestedSupplierId){
      const supplier=await env.DB.prepare("SELECT id FROM parties WHERE id=? AND type IN ('supplier','both')").bind(requestedSupplierId).first<{id:string}>()
      if(!supplier)return json({ok:false,error:'المورد المختار غير موجود؛ اختر مورداً من القائمة'},404)
      supplierId=supplier.id
    }else if(supplierName){
      const existing=await env.DB.prepare("SELECT id FROM parties WHERE type IN ('supplier','both') AND name=? LIMIT 1").bind(supplierName).first<{id:string}>()
      supplierId=existing?.id||crypto.randomUUID()
      if(!existing)statements.push(env.DB.prepare("INSERT INTO parties(id,type,name) VALUES(?,'supplier',?)").bind(supplierId,supplierName))
    }
    statements.push(env.DB.prepare("INSERT INTO purchases(id,invoice_no,supplier_id,subtotal_fils,discount_fils,total_fils,paid_fils,payment_method,status,notes) VALUES(?,?,?,?,0,?,?,?,'posted',?)").bind(id,invoiceNo,supplierId,subtotal,subtotal,paidFils,paymentMethod,typeof body.notes==='string'?body.notes.slice(0,500):null))
    for(const line of lines){
      const found=await env.DB.prepare('SELECT id FROM inventory_materials WHERE name=? COLLATE NOCASE').bind(line.name).first<{id:string}>()
      line.materialId=found?.id||crypto.randomUUID()
      if(!found)statements.push(env.DB.prepare('INSERT INTO inventory_materials(id,name,unit) VALUES(?,?,?)').bind(line.materialId,line.name,line.unit))
      else statements.push(env.DB.prepare('UPDATE inventory_materials SET unit=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(line.unit,line.materialId))
      statements.push(env.DB.prepare('INSERT INTO material_purchase_items(id,purchase_id,material_id,material_name,quantity_milli_units,unit_cost_fils,line_total_fils) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),id,line.materialId,line.name,line.quantity,line.unitCost,line.lineTotal))
      statements.push(env.DB.prepare('UPDATE inventory_materials SET stock_milli_units=stock_milli_units+?,cost_price_fils=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(line.quantity,line.unitCost,line.materialId))
      statements.push(env.DB.prepare("INSERT INTO material_movements(id,material_id,movement_type,quantity_delta_milli_units,reference_type,reference_id,notes) VALUES(?,?,'purchase',?,'purchase',?,?)").bind(crypto.randomUUID(),line.materialId,line.quantity,id,invoiceNo))
    }
    await env.DB.batch(statements)
    return json({ok:true,purchase:{id,invoiceNo,supplierName,subtotal:subtotal/1000,total:subtotal/1000,paid:paidFils/1000,due:(subtotal-paidFils)/1000,paymentMethod,createdAt:new Date().toISOString(),items:lines.map(x=>({id:x.materialId,kind:'material',name:x.name,unit:x.unit,quantity:x.quantity/1000,unitCost:x.unitCost/1000,lineTotal:x.lineTotal/1000}))}},201)
  }catch{return json({ok:false,error:'تعذر حفظ فاتورة الشراء؛ لم يتم اعتمادها'},500)}
}