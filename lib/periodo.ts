import { sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { transacao } from '@/lib/db/schema'
import { mesAtual, mesValido, type Mes } from '@/lib/mes'

export * from '@/lib/mes'

/** Meses que têm transação, do mais recente pro mais antigo, sempre incluindo o mês atual. */
export async function listarMeses(): Promise<Mes[]> {
  const linhas = await db
    .selectDistinct({ mes: sql<string>`substr(${transacao.data}, 1, 7)` })
    .from(transacao)
  const meses = new Set(linhas.map((l) => l.mes))
  meses.add(mesAtual())
  return [...meses].sort().reverse()
}

/**
 * Mês escolhido na URL (?mes=YYYY-MM). Sem parâmetro: o mês atual se ele já tem
 * movimento, senão o mês mais recente com transação.
 */
export async function resolverMes(parametro: string | string[] | undefined) {
  const meses = await listarMeses()
  if (mesValido(parametro)) {
    if (!meses.includes(parametro)) meses.push(parametro)
    meses.sort().reverse()
    return { mes: parametro, meses }
  }
  const atual = mesAtual()
  const comDados = await db
    .select({ n: sql<number>`count(*)` })
    .from(transacao)
    .where(sql`substr(${transacao.data}, 1, 7) = ${atual}`)
  const mes = comDados[0].n > 0 ? atual : (meses.find((m) => m !== atual) ?? atual)
  return { mes, meses }
}
