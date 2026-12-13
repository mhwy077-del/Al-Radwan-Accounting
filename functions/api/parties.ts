interface Env { DB: D1Database }
interface PartyInput { id?: unknown; type?: unknown; name?: unknown; phone?: unknown; notes?: unknown; totalCost?: unknown }
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
const clean=(value:unknown,max:number)=>typeof value==='string'?value.trim().slice(0,max):''
const shape=(r:Record<string,unknown>)=>({id:String(r.id),type:String(r.type),name:String(r.name),phone:r.phone?String(r.phone):'',notes:r.notes?String(r.notes):'',openingBalance:Number(r.opening_balance_fils||0)/1000,createdAt:String(r.created_at||'')})
export const onRequestGet:PagesFunction<Env>=async({request,env})=>{
  const type=new URL(request.url).searchParams.get('type')
  if(type&&!['customer','supplier','both'].includes(type))return json({ok:false,error:'نوع الحساب غير صحيح'},400)
  try{
    const result=await env.DB.prepare(type
      ? "SELECT id,type,name,phone,notes,opening_balance_fils,created_at FROM parties WHERE type=? OR type='both' ORDER BY name COLLATE NOCASE"
      : "SELECT id,type,name,phone,notes,opening_balance_fils,created_at FROM parties ORDER BY name COLLATE NOCASE"
    ).bind(...(type?[type]:[])).all()
    return json({ok:true,parties:(result.results as Record<string,unknown>[]).map(shape)})
  }catch{return json({ok:false,error:'تعذر تحميل العملاء والموردين'},503)}
}
async function validate(body:PartyInput){
  const type=String(body.type||'')
  const name=clean(body.name,120),phone=clean(body.phone,40),notes=clean(body.notes,500)
  if(!['customer','supplier','both'].includes(type))return {error:'اختر نوع الحساب'}
  if(!name)return {error:'اكتب اسم العميل أو المورد'}
  return {type,name,phone:phone||null,notes:notes||null}
}
export const onRequestPost:PagesFunction<Env>=async({request,env})=>{
  let body:PartyInput
  try{body=await request.json() as PartyInput}catch{return json({ok:false,error:'صيغة البيانات غير صحيحة'},400)}
  const value=await validate(body)
  if('error'in value)return json({ok:false,error:value.error},400)
  const totalCost=Number(body.totalCost??0),totalCostFils=Math.round(totalCost*1000)
  if(!Number.isFinite(totalCost)||totalCost<0||!Number.isSafeInteger(totalCostFils))return json({ok:false,error:'أدخل تكلفة إجمالية صحيحة'},400)
  const id=crypto.randomUUID()
  try{
    await env.DB.prepare('INSERT INTO parties(id,type,name,phone,notes,opening_balance_fils) VALUES(?,?,?,?,?,?)')
       .bind(id,value.type,value.name,value.phone,value.notes,totalCostFils).run()
    return json({ok:true,party:{id,...value,openingBalance:totalCostFils/1000,createdAt:new Date().toISOString()}},201)
  }catch{return json({ok:false,error:'تعذر حفظ الحساب؛ تحقق من قاعدة البيانات'},500)}
}
export const onRequestPut:PagesFunction<Env>=async({request,env})=>{
  let body:PartyInput
  try{body=await request.json() as PartyInput}catch{return json({ok:false,error:'صيغة البيانات غير صحيحة'},400)}
  const id=clean(body.id,80)
  if(!id)return json({ok:false,error:'معرّف الحساب غير موجود'},400)
  const value=await validate(body)
  if('error'in value)return json({ok:false,error:value.error},400)
  const totalCost=Number(body.totalCost??0),totalCostFils=Math.round(totalCost*1000)
  if(!Number.isFinite(totalCost)||totalCost<0||totalCost>1000000000||!Number.isSafeInteger(totalCostFils))return json({ok:false,error:'أدخل تكلفة إجمالية صحيحة'},400)
  try{
    const result=await env.DB.prepare('UPDATE parties SET type=?,name=?,phone=?,notes=?,opening_balance_fils=? WHERE id=?')
       .bind(value.type,value.name,value.phone,value.notes,totalCostFils,id).run()
    if(!(result.meta?.changes))return json({ok:false,error:'الحساب غير موجود'},404)
    return json({ok:true,party:{id,...value,openingBalance:totalCostFils/1000}})
  }catch{return json({ok:false,error:'تعذر تعديل الحساب'},500)}
}
