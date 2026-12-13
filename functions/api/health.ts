interface Env {
  DB: D1Database
}

const requiredTables = [
  'products',
  'parties',
  'sales',
  'sale_items',
  'purchases',
  'purchase_items',
  'expenses',
  'income_entries',
  'inventory_movements',
  'accounts',
  'journal_entries',
  'journal_lines',
  'employees',
  'employee_payroll_transactions',
  'branch_daily_sales',
]

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    await env.DB.prepare('SELECT 1').first()
    const result = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table'"
    ).all()
    const existing = new Set(result.results.map((row: Record<string, unknown>) => String(row.name)))
    const missingTables = requiredTables.filter((table) => !existing.has(table))

    return Response.json({
      ok: missingTables.length === 0,
      service: 'al-radwan-accounting',
      database: 'connected',
      schema: missingTables.length === 0 ? 'ready' : 'incomplete',
      missingTables,
    }, {
      status: missingTables.length === 0 ? 200 : 503,
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch {
    return Response.json({
      ok: false,
      service: 'al-radwan-accounting',
      database: 'unavailable',
      schema: 'unknown',
    }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
