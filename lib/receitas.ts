import { and, eq, gte, lt } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { transacao, transacaoOverride, categoria, conta } from '@/lib/db/schema'
import type { LinhaDespesa } from '@/lib/despesas'
import { intervaloDoMes, type Mes } from '@/lib/periodo'

/**
 * Visão de CONSUMO para receitas — espelha `buscarDespesas` (lib/despesas.ts),
 * mas para o lado positivo. `agruparPorCategoria` é genérica o bastante pra
 * reaproveitar sem duplicar a lógica de agrupamento.
 */
export async function buscarReceitas(mes: Mes): Promise<LinhaDespesa[]> {
  const db = await getDb()
  const { inicio, fim } = intervaloDoMes(mes)
  const linhas = await db
    .select({
      id: transacao.id,
      data: transacao.data,
      valorCentavos: transacao.valorCentavos,
      descricaoOriginal: transacao.descricaoOriginal,
      contaNome: conta.nome,
      contaTipo: conta.tipo,
      categoriaId: transacaoOverride.categoriaId,
      categoriaTipo: categoria.tipo,
      ignorada: transacaoOverride.ignorada,
    })
    .from(transacao)
    .innerJoin(conta, eq(conta.id, transacao.contaId))
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .leftJoin(categoria, eq(categoria.id, transacaoOverride.categoriaId))
    .where(and(gte(transacao.valorCentavos, 0), gte(transacao.data, inicio), lt(transacao.data, fim)))
    .orderBy(transacao.data)

  return linhas.map(({ contaTipo, ...l }) => ({ ...l, noCartao: contaTipo === 'cartao_credito', ignorada: l.ignorada ?? false }))
}

/** Inclui categorias desativadas: transações antigas continuam agrupadas nelas. */
export async function buscarCategoriasReceita() {
  const db = await getDb()
  return db.select().from(categoria).where(eq(categoria.tipo, 'receita'))
}
