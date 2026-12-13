interface D1Result<T = Record<string, unknown>> {
  results: T[]
  success: boolean
  meta?: Record<string, unknown>
}
interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>
  first<T = Record<string, unknown>>(columnName?: string): Promise<T | null>
  run<T = Record<string, unknown>>(): Promise<D1Result<T>>
}
interface D1Database {
  prepare(query: string): D1PreparedStatement
  batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>
}
interface PagesFunctionContext<Env = unknown> {
  request: Request
  env: Env
  params: Record<string, string>
  data: Record<string, unknown>
  waitUntil(promise: Promise<unknown>): void
  passThroughOnException(): void
}
type PagesFunction<Env = unknown> = (context: PagesFunctionContext<Env>) => Response | Promise<Response>
