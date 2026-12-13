interface Env { DB: D1Database }
interface PartyInput { id?: unknown; type?: unknown; name?: unknown; phone?: unknown; address?: unknown; notes?: unknown }
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
const clean=(value:unknown,max:number)=>typeof value==='string'?value.trim().slice(0,max):''
const shape=(r:Record<string,unknown>)=>({id:String(r.id),type:String(r.type),name:String(r.name),phone:r.phone?String(r.phone):'',address:r.address?String(r.address):'',notes:r.notes?String(r.notes):'',createdAt:String(r.created_at||'')})
export const onRequestGet:PagesFunction<Env>=async({request,env})=>{
  const type=new URL(request.url).searchParams.get('type')
  if(type&&!['customer','supplier','both'].includes(type))return json({ok:false,error:'نوع الحساب غير صحيح'},400)
  try{
    const result=await env.DB.prepare(type
      ? "SELECT id,type,name,phone,address,notes,created_at FROM parties WHERE type=? OR type='both' ORDER BY name COLLATE NOCASE"
      : "SELECT id,type,name,phone,address,notes,created_at FROM parties ORDER BY name COLLATE NOCASE"
    ).bind(...(type?[type]:[])).all()
    return json({ok:true,parties:(result.results as Record<string,unknown>[]).map(shape)})
  }catch{return json({ok:false,error:'تعذر تحميل العملاء والموردين'},503)}
}
async function validate(body:PartyInput){
  const type=String(body.type||'')
  const name=clean(body.name,120),phone=clean(body.phone,40),address=clean(body.address,240),notes=clean(body.notes,500)
  if(!['customer','supplier','both'].includes(type))return {error:'اختر نوع الحساب'}
  if(!name)return {error:'اكتب اسم العميل أو المورد'}
  return {type,name,phone:phone||null,address:address||null,notes:notes||null}
}
export const onRequestPost:PagesFunction<Env>=async({request,env})=>{
  let body:PartyInput
  try{body=await request.json() as PartyInput}catch{return json({ok:false,error:'صيغة البيانات غير صحيحة'},400)}
  const value=await validate(body)
  if('error'in value)return json({ok:false,error:value.error},400)
  const id=crypto.randomUUID()
  try{
    await env.DB.prepare('INSERT INTO parties(id,type,name,phone,address,notes) VALUES(?,?,?,?,?,?)')
      .bind(id,value.type,value.name,value.phone,value.address,value.notes).run()
    return json({ok:true,party:{id,...value,createdAt:new Date().toISOString()}},201)
  }catch{return json({ok:false,error:'تعذر حفظ الحساب؛ تحقق من قاعدة البيانات'},500)}
}
export const onRequestPut:PagesFunction<Env>=async({request,env})=>{
  let body:PartyInput
  try{body=await request.json() as PartyInput}catch{return json({ok:false,error:'صيغة البيانات غير صحيحة'},400)}
  const id=clean(body.id,80)
  if(!id)return json({ok:false,error:'معرّف الحساب غير موجود'},400)
  const value=await validate(body)
  if('error'in value)return json({ok:false,error:value.error},400)
  try{
    const result=await env.DB.prepare('UPDATE parties SET type=?,name=?,phone=?,address=?,notes=? WHERE id=?')
      .bind(value.type,value.name,value.phone,value.address,value.notes,id).run()
    if(!(result.meta?.changes))return json({ok:false,error:'الحساب غير موجود'},404)
    return json({ok:true,party:{id,...value}})
  }catch{return json({ok:false,error:'تعذر تعديل الحساب'},500)}
}
