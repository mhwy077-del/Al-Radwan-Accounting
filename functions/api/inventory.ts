interface Env { DB:D1Database }
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
export const onRequestGet:PagesFunction<Env>=async({env})=>{
  try{
    const [products,materials]=await Promise.all([
      env.DB.prepare("SELECT id,code,name,unit,sale_price_fils,cost_price_fils,stock_milli_units,low_stock_milli_units FROM products WHERE is_active=1 ORDER BY name COLLATE NOCASE").all(),
      env.DB.prepare("SELECT id,name,unit,cost_price_fils,stock_milli_units,low_stock_milli_units FROM inventory_materials WHERE is_active=1 ORDER BY name COLLATE NOCASE").all()
    ])
    const productRows=(products.results as Record<string,unknown>[]).map(r=>({id:r.id,kind:'product',code:r.code,name:r.name,unit:r.unit,salePrice:Number(r.sale_price_fils)/1000,costPrice:Number(r.cost_price_fils)/1000,stock:Number(r.stock_milli_units)/1000,lowStock:Number(r.low_stock_milli_units)/1000,low:Number(r.stock_milli_units)<=Number(r.low_stock_milli_units)}))
    const materialRows=[]
    for(const r of materials.results as Record<string,unknown>[]){
      const usage=await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN movement_type='purchase' THEN quantity_delta_milli_units ELSE 0 END),0) AS purchased,COALESCE(SUM(CASE WHEN movement_type='consumption' THEN -quantity_delta_milli_units ELSE 0 END),0) AS consumed FROM material_movements WHERE material_id=?").bind(r.id).first<Record<string,unknown>>()
      materialRows.push({id:r.id,kind:'material',code:'—',name:r.name,unit:r.unit,salePrice:0,costPrice:Number(r.cost_price_fils)/1000,stock:Number(r.stock_milli_units)/1000,purchased:Number(usage?.purchased||0)/1000,consumed:Number(usage?.consumed||0)/1000,lowStock:Number(r.low_stock_milli_units)/1000,low:Number(r.stock_milli_units)<=Number(r.low_stock_milli_units)})
    }
    return json({ok:true,items:[...materialRows,...productRows]})
  }catch{return json({ok:false,error:'تعذر تحميل أرصدة المخزون'},503)}
}
export const onRequestPost:PagesFunction<Env>=async({request,env})=>{
  let body:{materialId?:unknown;actualQuantity?:unknown}
  try{body=await request.json() as typeof body}catch{return json({ok:false,error:'صيغة البيانات غير صحيحة'},400)}
  const materialId=typeof body.materialId==='string'?body.materialId:'',actual=Number(body.actualQuantity)
  if(!materialId||!Number.isFinite(actual)||actual<0||actual>1000000)return json({ok:false,error:'أدخل المادة والكمية الفعلية بشكل صحيح'},400)
  try{
    const current=await env.DB.prepare('SELECT stock_milli_units,name FROM inventory_materials WHERE id=? AND is_active=1').bind(materialId).first<{stock_milli_units:number;name:string}>()
    if(!current)return json({ok:false,error:'المادة غير موجودة'},404)
    const actualMilli=Math.round(actual*1000),delta=actualMilli-current.stock_milli_units
    if(delta===0)return json({ok:true,delta:0,message:'الجرد مطابق لرصيد النظام'})
    const type=delta<0?'consumption':'adjustment',id=crypto.randomUUID()
    await env.DB.batch([
      env.DB.prepare('UPDATE inventory_materials SET stock_milli_units=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').bind(actualMilli,materialId),
      env.DB.prepare('INSERT INTO material_movements(id,material_id,movement_type,quantity_delta_milli_units,reference_type,reference_id,notes) VALUES(?,?,?,? ,\'stocktake\',?,?)').bind(id,materialId,type,delta,id,'تسوية بعد الجرد الفعلي')
    ])
    return json({ok:true,delta:delta/1000,stock:actual,message:delta<0?'تم تسجيل الفرق كاستهلاك/عجز':'تمت زيادة الرصيد حسب الجرد الفعلي'})
  }catch{return json({ok:false,error:'تعذر حفظ نتيجة الجرد'},500)}
}