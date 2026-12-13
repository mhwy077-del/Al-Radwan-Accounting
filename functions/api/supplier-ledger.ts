interface Env { DB: D1Database }
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
const validDate=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T00:00:00Z'))
export const onRequestGet:PagesFunction<Env>=async({request,env})=>{
  const url=new URL(request.url),supplierId=url.searchParams.get('supplierId')
  try{
    if(!supplierId){
      const rows=await env.DB.prepare(`SELECT p.id,p.name,p.phone,p.address,p.notes,p.opening_balance_fils,
        COALESCE((SELECT SUM(total_fils) FROM purchases WHERE supplier_id=p.id AND status='posted'),0) AS purchased,
        COALESCE((SELECT SUM(paid_fils) FROM purchases WHERE supplier_id=p.id AND status='posted'),0) AS paid_on_invoices,
        COALESCE((SELECT SUM(amount_fils) FROM supplier_payments WHERE supplier_id=p.id),0) AS extra_payments
        FROM parties p WHERE p.type IN ('supplier','both') ORDER BY p.name COLLATE NOCASE`).all()
      return json({ok:true,suppliers:(rows.results as Record<string,unknown>[]).map(x=>({id:String(x.id),name:String(x.name),phone:x.phone||'',address:x.address||'',notes:x.notes||'',purchased:Number(x.purchased)/1000,paid:Number(x.paid_on_invoices)/1000,payments:Number(x.extra_payments)/1000,openingBalance:Number(x.opening_balance_fils||0)/1000,balance:(Number(x.opening_balance_fils)+Number(x.purchased)-Number(x.paid_on_invoices)-Number(x.extra_payments))/1000}))})
    }
    const supplier=await env.DB.prepare("SELECT id,name,phone,address,opening_balance_fils,created_at FROM parties WHERE id=? AND type IN ('supplier','both')").bind(supplierId).first<Record<string,unknown>>()
    if(!supplier)return json({ok:false,error:'المورد غير موجود'},404)
    const [purchases,payments]=await Promise.all([
      env.DB.prepare("SELECT id,invoice_no,total_fils,paid_fils,created_at,notes FROM purchases WHERE supplier_id=? AND status='posted' ORDER BY created_at,id").bind(supplierId).all(),
      env.DB.prepare("SELECT id,amount_fils,payment_method,payment_date,notes,created_at FROM supplier_payments WHERE supplier_id=? ORDER BY payment_date,id").bind(supplierId).all()
    ])
    const transactions:{id:string;date:string;type:string;description:string;debit:number;credit:number;paymentMethod?:string}[]=[]
    const opening=Number(supplier.opening_balance_fils||0)/1000
    if(opening>0)transactions.push({id:'opening-'+String(supplier.id),date:String(supplier.created_at||new Date().toISOString()),type:'opening',description:'التكلفة الإجمالية عند تسجيل المورد',debit:opening,credit:0})
    for(const p of purchases.results as Record<string,unknown>[]){
      transactions.push({id:String(p.id),date:String(p.created_at),type:'purchase',description:'فاتورة مشتريات '+String(p.invoice_no),debit:Number(p.total_fils)/1000,credit:0})
      if(Number(p.paid_fils)>0)transactions.push({id:String(p.id)+'-paid',date:String(p.created_at),type:'payment',description:'دفعة عند تسجيل الفاتورة '+String(p.invoice_no),debit:0,credit:Number(p.paid_fils)/1000})
    }
    for(const p of payments.results as Record<string,unknown>[])transactions.push({id:String(p.id),date:String(p.payment_date),type:'payment',description:String(p.notes||'دفعة للمورد'),debit:0,credit:Number(p.amount_fils)/1000,paymentMethod:String(p.payment_method)})
    transactions.sort((a,b)=>a.date.slice(0,10).localeCompare(b.date.slice(0,10))||(b.debit-a.debit)||a.id.localeCompare(b.id))
    let balance=0
    const ledger=transactions.map(t=>{balance+=t.debit-t.credit;return {...t,balance}})
    return json({ok:true,supplier:{id:String(supplier.id),name:String(supplier.name),openingBalance:opening},transactions:ledger,balance})
  }catch{return json({ok:false,error:'تعذر تحميل كشف حساب المورد'},503)}
}
export const onRequestPost:PagesFunction<Env>=async({request,env})=>{
  let body:Record<string,unknown>
  try{body=await request.json() as Record<string,unknown>}catch{return json({ok:false,error:'صيغة البيانات غير صحيحة'},400)}
  const supplierId=typeof body.supplierId==='string'?body.supplierId:''
  const amount=Number(body.amount),amountFils=Math.round(amount*1000)
  const date=typeof body.date==='string'?body.date:''
  const method=String(body.paymentMethod||'cash')
  const notes=typeof body.notes==='string'?body.notes.trim().slice(0,300):''
  if(!supplierId||!Number.isFinite(amount)||amount<=0||!Number.isSafeInteger(amountFils)||!validDate(date)||!['cash','bank','card'].includes(method))return json({ok:false,error:'تحقق من المورد والمبلغ والتاريخ وطريقة الدفع'},400)
  try{
    const supplier=await env.DB.prepare("SELECT id FROM parties WHERE id=? AND type IN ('supplier','both')").bind(supplierId).first()
    if(!supplier)return json({ok:false,error:'المورد غير موجود'},404)
    const totals=await env.DB.prepare(`SELECT
      COALESCE((SELECT opening_balance_fils FROM parties WHERE id=?),0) + COALESCE((SELECT SUM(total_fils-paid_fils) FROM purchases WHERE supplier_id=? AND status='posted'),0) AS due,
      COALESCE((SELECT SUM(amount_fils) FROM supplier_payments WHERE supplier_id=?),0) AS payments`).bind(supplierId,supplierId,supplierId).first<{due:number;payments:number}>()
    const remaining=Number(totals?.due||0)-Number(totals?.payments||0)
    if(amountFils>remaining)return json({ok:false,error:'قيمة الدفعة أكبر من المبلغ المتبقي على المورد'},400)
    const id=crypto.randomUUID()
    await env.DB.prepare('INSERT INTO supplier_payments(id,supplier_id,amount_fils,payment_method,payment_date,notes) VALUES(?,?,?,?,?,?)').bind(id,supplierId,amountFils,method,date,notes||null).run()
    return json({ok:true,payment:{id,supplierId,amount:amountFils/1000,date,paymentMethod:method,notes}})
  }catch{return json({ok:false,error:'تعذر تسجيل دفعة المورد'},500)}
}
