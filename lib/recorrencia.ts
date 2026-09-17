import { and, eq, inArray, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { transacao, transacaoOverride, transacaoRecorrencia, categoria, conta } from '@/lib/db/schema'
import type { Mes } from '@/lib/periodo'

/**
 * Despesa recorrente (D24): a transação de origem é a verdade, e a recorrência só
 * diz em que outros meses ela é esperada de novo. Nada vira `transacao` — o
 * dinheiro não se moveu, então previsão não entra em saldo, balanço nem orçamento.
 */

export type LinhaPrevista = {
  transacaoId: string
  /** Dia do mês em que ela caiu na origem — é a melhor pista de quando cai de novo. */
  diaEsperado: number
  dataOrigem: string
  valorCentavos: number
  descricaoOriginal: string
  contaNome: string
  categoriaId: string | null
  categoriaNome: string | null
  categoriaCorSlot: number | null
}

/**
 * Despesas esperadas no mês por recorrência. Fora da lista: origem ignorada e
 * origem de categoria neutra — nos dois casos ela já não conta como gasto hoje,
 * então também não é compromisso amanhã.
 */
export async function buscarPrevistas(mes: Mes): Promise<LinhaPrevista[]> {
  const linhas = await db
    .select({
      transacaoId: transacao.id,
      dataOrigem: transacao.data,
      valorCentavos: transacao.valorCentavos,
      descricaoOriginal: transacao.descricaoOriginal,
      contaNome: conta.nome,
      categoriaId: transacaoOverride.categoriaId,
      categoriaNome: categoria.nome,
      categoriaCorSlot: categoria.corSlot,
    })
    .from(transacaoRecorrencia)
    .innerJoin(transacao, eq(transacao.id, transacaoRecorrencia.transacaoId))
    .innerJoin(conta, eq(conta.id, transacao.contaId))
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .leftJoin(categoria, eq(categoria.id, transacaoOverride.categoriaId))
    .where(
      and(
        eq(transacaoRecorrencia.mes, mes),
        sql`coalesce(${transacaoOverride.ignorada}, 0) = 0`,
        sql`coalesce(${categoria.tipo}, '') <> 'neutra'`
      )
    )
    .orderBy(sql`substr(${transacao.data}, 9, 2)`)

  return linhas.map((l) => ({ ...l, diaEsperado: Number(l.dataOrigem.slice(8, 10)) }))
}

/** Total esperado no mês, em centavos positivos (os valores vêm negativos). */
export function totalPrevisto(linhas: LinhaPrevista[]): number {
  return linhas.reduce((soma, l) => soma + Math.abs(l.valorCentavos), 0)
}

/**
 * Meses marcados de cada transação da lista, pro botão "Recorrente" já abrir com
 * o que foi escolhido antes. Uma consulta só, não uma por linha.
 */
export async function mesesPorTransacao(ids: string[]): Promise<Map<string, Mes[]>> {
  const mapa = new Map<string, Mes[]>()
  if (ids.length === 0) return mapa

  const linhas = await db
    .select({ transacaoId: transacaoRecorrencia.transacaoId, mes: transacaoRecorrencia.mes })
    .from(transacaoRecorrencia)
    .where(inArray(transacaoRecorrencia.transacaoId, ids))
    .orderBy(transacaoRecorrencia.mes)

  for (const l of linhas) {
    const atual = mapa.get(l.transacaoId)
    if (atual) atual.push(l.mes)
    else mapa.set(l.transacaoId, [l.mes])
  }
  return mapa
}

/** Substitui o conjunto de meses de uma transação — lista vazia desliga a recorrência. */
export async function definirMeses(id: string, meses: Mes[]) {
  db.transaction((tx) => {
    tx.delete(transacaoRecorrencia).where(eq(transacaoRecorrencia.transacaoId, id)).run()
    for (const mes of meses) {
      tx.insert(transacaoRecorrencia).values({ transacaoId: id, mes }).run()
    }
  })
}
