interface Env { DB: D1Database }
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
export const onRequestGet: PagesFunction<Env> = async ({env}) => {
  try {
    const result=await env.DB.prepare(`
      SELECT p.id,p.code,p.name,p.unit,p.sale_price_fils,p.cost_price_fils,
             p.stock_milli_units,p.low_stock_milli_units,p.barcode,
             COALESCE((SELECT SUM(im.quantity_delta_milli_units) FROM inventory_movements im WHERE im.product_id=p.id),0) AS movement_balance
      FROM products p WHERE p.is_active=1 ORDER BY p.name COLLATE NOCASE
    `).all()
    const rows=(result.results as Record<string,unknown>[]).map(r=>({
      id:r.id,code:r.code,name:r.name,unit:r.unit,
      salePrice:Number(r.sale_price_fils)/1000,costPrice:Number(r.cost_price_fils)/1000,
      stock:Number(r.stock_milli_units)/1000,lowStock:Number(r.low_stock_milli_units)/1000,
      movementBalance:Number(r.movement_balance)/1000,barcode:r.barcode,
      low:Number(r.stock_milli_units)<=Number(r.low_stock_milli_units)
    }))
    return json({ok:true,items:rows})
  } catch { return json({ok:false,error:'تعذر تحميل أرصدة المخزون'},503) }
}
