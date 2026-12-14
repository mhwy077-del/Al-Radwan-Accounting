import { onRequestGet as getHealth } from './functions/api/health'
import { onRequestGet as getProducts, onRequestPost as createProduct, onRequestPut as updateProduct } from './functions/api/products'
import { onRequestGet as getSales, onRequestPost as createSale } from './functions/api/sales'
import { onRequestGet as getIncome, onRequestPost as createIncome } from './functions/api/income'
import { onRequestGet as getExpenses, onRequestPost as createExpense } from './functions/api/expenses'
import { onRequestGet as getEmployees, onRequestPost as createEmployee } from './functions/api/employees'
import { onRequestGet as getPayrollTransactions, onRequestPost as createPayrollTransaction } from './functions/api/payroll-transactions'
import { onRequestGet as getBranchSales, onRequestPost as createBranchSale } from './functions/api/branch-sales'
import { onRequestGet as getPurchases, onRequestPost as createPurchase } from './functions/api/purchases'
import { onRequestGet as getInventory, onRequestPost as saveInventoryCount } from './functions/api/inventory'
import { onRequestGet as getParties, onRequestPost as createParty, onRequestPut as updateParty } from './functions/api/parties'
import { onRequestGet as getSupplierLedger, onRequestPost as createSupplierPayment } from './functions/api/supplier-ledger'
import { onRequestPost as deleteRecord } from './functions/api/delete-record'
import { onRequestGet as getSettings, onRequestPut as updateSettings } from './functions/api/settings'

interface Env {
  DB: D1Database
  ASSETS: { fetch(request: Request): Promise<Response> }
}

type Handler = (context: { request: Request; env: Env }) => Response | Promise<Response>

const routes: Record<string, { GET?: Handler; POST?: Handler; PUT?: Handler }> = {
  '/api/health': { GET: getHealth as unknown as Handler },
  '/api/products': { GET: getProducts as unknown as Handler, POST: createProduct as unknown as Handler, PUT: updateProduct as unknown as Handler },
  '/api/sales': { GET: getSales as unknown as Handler, POST: createSale as unknown as Handler },
  '/api/income': { GET: getIncome as unknown as Handler, POST: createIncome as unknown as Handler },
  '/api/expenses': { GET: getExpenses as unknown as Handler, POST: createExpense as unknown as Handler },
  '/api/employees': { GET: getEmployees as unknown as Handler, POST: createEmployee as unknown as Handler },
  '/api/payroll-transactions': { GET: getPayrollTransactions as unknown as Handler, POST: createPayrollTransaction as unknown as Handler },
  '/api/branch-sales': { GET: getBranchSales as unknown as Handler, POST: createBranchSale as unknown as Handler },
  '/api/purchases': { GET: getPurchases as unknown as Handler, POST: createPurchase as unknown as Handler },
  '/api/inventory': { GET: getInventory as unknown as Handler, POST: saveInventoryCount as unknown as Handler },
  '/api/parties': { GET: getParties as unknown as Handler, POST: createParty as unknown as Handler, PUT: updateParty as unknown as Handler },
  '/api/supplier-ledger': { GET: getSupplierLedger as unknown as Handler, POST: createSupplierPayment as unknown as Handler },
  '/api/delete-record': { POST: deleteRecord as unknown as Handler },
  '/api/settings': { GET: getSettings as unknown as Handler, PUT: updateSettings as unknown as Handler },
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/')) {
      const route = routes[url.pathname]
      const handler = route?.[request.method as 'GET' | 'POST' | 'PUT']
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
