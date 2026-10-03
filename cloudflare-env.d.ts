import type { D1Database } from '@cloudflare/workers-types'

declare global {
  interface CloudflareEnv {
    DB: D1Database
    /** '1' = importação de demonstração (lançamentos de exemplo, o arquivo não é lido). */
    IMPORTACAO_MOCK?: string
  }
}

export {}
