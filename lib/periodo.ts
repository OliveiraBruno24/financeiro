import { sql } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { fatura, transacao, transacaoRecorrencia } from '@/lib/db/schema'
import { mesesFinalizados } from '@/lib/finalizacao'
import { mesAtual, mesValido, ordenarMesesParaAbas, type Mes } from '@/lib/mes'

export * from '@/lib/mes'

/**
 * Meses com movimento, na ordem das abas (atual primeiro — ver `ordenarMesesParaAbas`).
 * Movimento é transação, vencimento de fatura ou despesa recorrente prevista (D24)
 * — sem o último, um mês futuro só com previsão não teria aba pra ser aberto.
 * Mês finalizado (D26) fica fora: ele vive em `/historico` até ser reaberto.
 */
export async function listarMeses(): Promise<Mes[]> {
  const db = await getDb()
  const linhas = await db
    .selectDistinct({ mes: sql<string>`substr(${transacao.data}, 1, 7)` })
    .from(transacao)
  // Mês do vencimento de fatura também é mês com movimento (a fatura sai do caixa ali).
  const vencimentos = await db
    .selectDistinct({ mes: sql<string>`substr(${fatura.vencimento}, 1, 7)` })
    .from(fatura)
  const previstos = await db.selectDistinct({ mes: transacaoRecorrencia.mes }).from(transacaoRecorrencia)
  const meses = new Set([...linhas, ...vencimentos, ...previstos].map((l) => l.mes))
  meses.add(mesAtual())
  const finalizados = await mesesFinalizados()
  return ordenarMesesParaAbas([...meses].filter((m) => !finalizados.has(m)))
}

/**
 * Mês escolhido na URL (?mes=YYYY-MM). Sem parâmetro: o mês atual se ele já tem
 * movimento, senão o mês mais recente com transação.
 */
export async function resolverMes(parametro: string | string[] | undefined) {
  const db = await getDb()
  const meses = await listarMeses()
  if (mesValido(parametro)) {
    if (!meses.includes(parametro)) meses.push(parametro)
    return { mes: parametro, meses: ordenarMesesParaAbas(meses) }
  }
  const atual = mesAtual()
  const comDados = await db
    .select({ n: sql<number>`count(*)` })
    .from(transacao)
    .where(sql`substr(${transacao.data}, 1, 7) = ${atual}`)
  const faturasNoMes = await db
    .select({ n: sql<number>`count(*)` })
    .from(fatura)
    .where(sql`substr(${fatura.vencimento}, 1, 7) = ${atual}`)
  // `meses` já exclui finalizado, então o padrão nunca cai num mês fechado.
  const temDados = (comDados[0].n > 0 || faturasNoMes[0].n > 0) && meses.includes(atual)
  // Sem dado no mês atual: o mais recente que não está no futuro.
  const mes = temDados ? atual : (meses.find((m) => m < atual) ?? meses[0] ?? atual)
  return { mes, meses }
}
