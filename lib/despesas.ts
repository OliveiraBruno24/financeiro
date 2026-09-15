import { and, eq, gte, lt } from 'drizzle-orm'
import { db } from '@/lib/db'
import { transacao, transacaoOverride, categoria, conta } from '@/lib/db/schema'
import { intervaloDoMes, type Mes } from '@/lib/periodo'

export type LinhaDespesa = {
  id: string
  data: string
  valorCentavos: number
  descricaoOriginal: string
  contaNome: string
  categoriaId: string | null
  categoriaTipo: 'despesa' | 'receita' | 'neutra' | null
  ignorada: boolean
}

export async function buscarDespesas(mes: Mes): Promise<LinhaDespesa[]> {
  const { inicio, fim } = intervaloDoMes(mes)
  const linhas = await db
    .select({
      id: transacao.id,
      data: transacao.data,
      valorCentavos: transacao.valorCentavos,
      descricaoOriginal: transacao.descricaoOriginal,
      contaNome: conta.nome,
      categoriaId: transacaoOverride.categoriaId,
      categoriaTipo: categoria.tipo,
      ignorada: transacaoOverride.ignorada,
    })
    .from(transacao)
    .innerJoin(conta, eq(conta.id, transacao.contaId))
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .leftJoin(categoria, eq(categoria.id, transacaoOverride.categoriaId))
    .where(and(lt(transacao.valorCentavos, 0), gte(transacao.data, inicio), lt(transacao.data, fim)))
    .orderBy(transacao.data)

  return linhas.map((l) => ({ ...l, ignorada: l.ignorada ?? false }))
}

/** Inclui categorias desativadas: transações antigas continuam agrupadas nelas. */
export async function buscarCategoriasDespesa() {
  return db.select().from(categoria).where(eq(categoria.tipo, 'despesa'))
}

export function agruparPorCategoria(
  linhas: LinhaDespesa[],
  categorias: Awaited<ReturnType<typeof buscarCategoriasDespesa>>
) {
  // Neutra (transferência, saque pra dinheiro físico) não é gasto.
  const consideradas = linhas.filter((l) => !l.ignorada && l.categoriaTipo !== 'neutra')
  const ignoradas = linhas.filter((l) => l.ignorada)
  const semCategoria = consideradas.filter((l) => !l.categoriaId)

  const porCategoria = categorias.map((cat) => {
    const doCategoria = consideradas.filter((l) => l.categoriaId === cat.id)
    const totalCentavos = doCategoria.reduce((soma, l) => soma + Math.abs(l.valorCentavos), 0)
    return { categoria: cat, transacoes: doCategoria, totalCentavos }
  })

  const totalGeralCentavos = consideradas.reduce((soma, l) => soma + Math.abs(l.valorCentavos), 0)

  return { porCategoria, semCategoria, ignoradas, totalGeralCentavos }
}
