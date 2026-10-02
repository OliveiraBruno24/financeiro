import { drizzle } from 'drizzle-orm/d1'
import { getCloudflareContext } from '@opennextjs/cloudflare'
import type { D1Database } from '@cloudflare/workers-types'
import * as schema from './schema'

export type Db = ReturnType<typeof criar>

function criar(d1: D1Database) {
  return drizzle(d1, { schema })
}

/**
 * Banco da requisição atual. É por requisição (e não um singleton de módulo)
 * porque o D1 vem do `env` do Worker — e porque é aqui que entra, mais adiante,
 * a escolha do banco de cada pessoa.
 */
export async function getDb(): Promise<Db> {
  const { env } = await getCloudflareContext({ async: true })
  return criar(env.DB)
}
