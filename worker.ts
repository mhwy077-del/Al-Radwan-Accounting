import { onRequestGet as getHealth } from './functions/api/health'
import { onRequestGet as getProducts, onRequestPost as createProduct } from './functions/api/products'
import { onRequestGet as getSales, onRequestPost as createSale } from './functions/api/sales'
import { onRequestGet as getIncome, onRequestPost as createIncome } from './functions/api/income'
import { onRequestGet as getExpenses, onRequestPost as createExpense } from './functions/api/expenses'
import { onRequestGet as getEmployees, onRequestPost as createEmployee } from './functions/api/employees'
import { onRequestGet as getPayrollTransactions, onRequestPost as createPayrollTransaction } from './functions/api/payroll-transactions'

interface Env {
  DB: D1Database
  ASSETS: { fetch(request: Request): Promise<Response> }
}

type Handler = (context: { request: Request; env: Env }) => Response | Promise<Response>

const routes: Record<string, { GET?: Handler; POST?: Handler }> = {
  '/api/health': { GET: getHealth as Handler },
  '/api/products': { GET: getProducts as Handler, POST: createProduct as Handler },
  '/api/sales': { GET: getSales as Handler, POST: createSale as Handler },
  '/api/income': { GET: getIncome as Handler, POST: createIncome as Handler },
  '/api/expenses': { GET: getExpenses as Handler, POST: createExpense as Handler },
  '/api/employees': { GET: getEmployees as Handler, POST: createEmployee as Handler },
  '/api/payroll-transactions': { GET: getPayrollTransactions as Handler, POST: createPayrollTransaction as Handler },
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/')) {
      const route = routes[url.pathname]
      const handler = route?.[request.method as 'GET' | 'POST']
      if (!handler) {
        return Response.json(
          { ok: false, error: route ? 'طريقة الطلب غير مدعومة' : 'المسار غير موجود' },
          { status: route ? 405 : 404, headers: { 'Cache-Control': 'no-store' } },
        )
      }
      try {
        return await handler({ request, env })
      } catch {
        return Response.json(
          { ok: false, error: 'حدث خطأ غير متوقع في الخادم' },
          { status: 500, headers: { 'Cache-Control': 'no-store' } },
        )
      }
    }
    return env.ASSETS.fetch(request)
  },
}
