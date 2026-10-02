import { and, eq, gte, lt } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { transacao, transacaoOverride, categoria, conta } from '@/lib/db/schema'
import { intervaloDoMes, type Mes } from '@/lib/periodo'

export type LinhaDespesa = {
  id: string
  data: string
  valorCentavos: number
  descricaoOriginal: string
  contaNome: string
  noCartao: boolean
  categoriaId: string | null
  categoriaTipo: 'despesa' | 'receita' | 'neutra' | null
  ignorada: boolean
}

/**
 * Visão de CONSUMO — quando o gasto aconteceu (D22). Compra no cartão entra na data
 * da compra, mesmo sendo paga só na fatura do mês seguinte. É a base do orçamento.
 */
export async function buscarDespesas(mes: Mes): Promise<LinhaDespesa[]> {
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
    .where(and(lt(transacao.valorCentavos, 0), gte(transacao.data, inicio), lt(transacao.data, fim)))
    .orderBy(transacao.data)

  return linhas.map(({ contaTipo, ...l }) => ({ ...l, noCartao: contaTipo === 'cartao_credito', ignorada: l.ignorada ?? false }))
}

/** Inclui categorias desativadas: transações antigas continuam agrupadas nelas. */
export async function buscarCategoriasDespesa() {
  const db = await getDb()
  return db.select().from(categoria).where(eq(categoria.tipo, 'despesa'))
}

/** Nome da categoria neutra usada pra marcar dinheiro que saiu da conta pra um investimento. */
export const CATEGORIA_INVESTIMENTO = 'Investimento'

/**
 * Categorias que o seletor da tela de despesas pode oferecer: as de tipo
 * despesa, mais "Investimento" — um débito na conta que não é gasto (D19),
 * mas aparece como valor negativo no extrato e precisa de categoria pra sumir
 * da tela. Não usar pra agrupamento/orçamento (isso é `buscarCategoriasDespesa`).
 */
export function categoriasSelecionaveisDespesa(todasCategorias: { id: string; nome: string; tipo: string; ativa: boolean }[]) {
  return todasCategorias.filter((c) => c.tipo === 'despesa' || c.nome === CATEGORIA_INVESTIMENTO)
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
    const cartaoCentavos = doCategoria.filter((l) => l.noCartao).reduce((soma, l) => soma + Math.abs(l.valorCentavos), 0)
    return { categoria: cat, transacoes: doCategoria, totalCentavos, cartaoCentavos }
  })

  const totalGeralCentavos = consideradas.reduce((soma, l) => soma + Math.abs(l.valorCentavos), 0)
  const totalCartaoCentavos = consideradas.filter((l) => l.noCartao).reduce((soma, l) => soma + Math.abs(l.valorCentavos), 0)

  return { porCategoria, semCategoria, ignoradas, totalGeralCentavos, totalCartaoCentavos }
}
