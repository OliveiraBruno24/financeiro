import { and, desc, eq, gte, lt, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { transacao, transacaoOverride, categoria, conta } from '@/lib/db/schema'
import { intervaloDoMes, type Mes } from '@/lib/periodo'

export async function buscarExtrato(mes: Mes) {
  const { inicio, fim } = intervaloDoMes(mes)
  const linhas = await db
    .select({
      id: transacao.id,
      data: transacao.data,
      valorCentavos: transacao.valorCentavos,
      descricaoOriginal: transacao.descricaoOriginal,
      origem: transacao.origem,
      contaNome: conta.nome,
      categoriaId: transacaoOverride.categoriaId,
      categoriaNome: categoria.nome,
      categoriaTipo: categoria.tipo,
      categoriaCorSlot: categoria.corSlot,
      ignorada: transacaoOverride.ignorada,
    })
    .from(transacao)
    .innerJoin(conta, eq(conta.id, transacao.contaId))
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .leftJoin(categoria, eq(categoria.id, transacaoOverride.categoriaId))
    .where(and(gte(transacao.data, inicio), lt(transacao.data, fim)))
    .orderBy(desc(transacao.data), desc(transacao.criadaEm))

  return linhas
}

/**
 * Ignoradas não contam. Categoria `neutra` (ex: transferência entre contas, saque
 * que vira dinheiro físico) também não conta como receita nem despesa — só move
 * dinheiro de um lugar pro outro.
 */
export function calcularResumo(linhas: Awaited<ReturnType<typeof buscarExtrato>>) {
  let receitas = 0
  let despesas = 0

  for (const l of linhas) {
    if (l.ignorada || l.categoriaTipo === 'neutra') continue
    if (l.valorCentavos >= 0) receitas += l.valorCentavos
    else despesas += l.valorCentavos
  }

  return { receitas, despesas, resultado: receitas + despesas }
}

/** Saldo da carteira de dinheiro físico acumulado até o fim do mês (ignoradas não contam). */
export async function saldoDinheiroAte(mes: Mes) {
  const { fim } = intervaloDoMes(mes)
  const [linha] = await db
    .select({ saldo: sql<number>`coalesce(sum(${transacao.valorCentavos}), 0)` })
    .from(transacao)
    .innerJoin(conta, eq(conta.id, transacao.contaId))
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .where(
      and(
        eq(conta.tipo, 'dinheiro'),
        lt(transacao.data, fim),
        sql`coalesce(${transacaoOverride.ignorada}, 0) = 0`
      )
    )
  return linha.saldo
}
