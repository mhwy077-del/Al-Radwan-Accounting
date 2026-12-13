interface Env {
  DB: D1Database
}

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    await env.DB.prepare('SELECT 1').first()
    return Response.json({
      ok: true,
      service: 'al-radwan-accounting',
      database: 'connected'
    })
  } catch {
    return Response.json({
      ok: false,
      service: 'al-radwan-accounting',
      database: 'unavailable'
    }, { status: 503 })
  }
}
