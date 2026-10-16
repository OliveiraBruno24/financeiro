import { and, eq, gte, lt } from 'drizzle-orm'
import { db } from '@/lib/db'
import { transacao, transacaoOverride, categoria, conta, fatura } from '@/lib/db/schema'
import { intervaloDoMes, type Mes } from '@/lib/periodo'
import { buscarParcelasPrevistas } from '@/lib/recorrencia'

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
  /**
   * Parcela de cartão que ainda não chegou na fatura (D32): não existe em
   * `transacao`, é a previsão da série. `id` é `<origem>@<mes>` só pra ser
   * único na tela — não serve pra override; a categoria vem da parcela real.
   */
  prevista: { transacaoId: string; dataOrigem: string } | null
  /**
   * Vencimento ('YYYY-MM-DD') da fatura em que a compra no cartão é paga (D20).
   * Só usado pra explicar o total do cartão na tela; receitas não preenchem.
   */
  faturaVencimento?: string | null
}

/**
 * Visão de CONSUMO — quando o gasto aconteceu (D22). Compra no cartão entra na data
 * da compra, mesmo sendo paga só na fatura do mês seguinte. É a base do orçamento.
 *
 * Inclui a parcela de cartão que cai no mês e ainda não foi importada (D32): a
 * compra já foi feita, então a 3/4 consome o orçamento do mês dela como
 * qualquer gasto no cartão, em vez de esperar na lista de previstos.
 */
export async function buscarDespesas(mes: Mes): Promise<LinhaDespesa[]> {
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
      faturaVencimento: fatura.vencimento,
    })
    .from(transacao)
    .innerJoin(conta, eq(conta.id, transacao.contaId))
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .leftJoin(categoria, eq(categoria.id, transacaoOverride.categoriaId))
    .leftJoin(fatura, eq(fatura.id, transacao.faturaId))
    .where(and(lt(transacao.valorCentavos, 0), gte(transacao.data, inicio), lt(transacao.data, fim)))
    .orderBy(transacao.data)

  const reais: LinhaDespesa[] = linhas.map(({ contaTipo, ...l }) => ({
    ...l,
    noCartao: contaTipo === 'cartao_credito',
    ignorada: l.ignorada ?? false,
    prevista: null,
  }))

  // Mesmo dia da parcela de origem, ajustado ao tamanho do mês (31 → 30 em novembro).
  const ultimoDia = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0).getDate()
  const parcelas: LinhaDespesa[] = (await buscarParcelasPrevistas(mes)).map((p) => ({
    id: `${p.transacaoId}@${mes}`,
    data: `${mes}-${String(Math.min(p.diaEsperado, ultimoDia)).padStart(2, '0')}`,
    valorCentavos: p.valorCentavos,
    descricaoOriginal: p.descricao,
    contaNome: p.contaNome,
    noCartao: true,
    categoriaId: p.categoriaId,
    categoriaTipo: p.categoriaTipo,
    ignorada: false,
    prevista: { transacaoId: p.transacaoId, dataOrigem: p.dataOrigem },
    faturaVencimento: null,
  }))

  return [...reais, ...parcelas].sort((a, b) => a.data.localeCompare(b.data))
}

/** Inclui categorias desativadas: transações antigas continuam agrupadas nelas. */
export async function buscarCategoriasDespesa() {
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
  // Exatamente as linhas somadas em "inclui R$ X no cartão" — o painel de detalhe lista este array.
  const noCartao = consideradas.filter((l) => l.noCartao)
  const totalCartaoCentavos = noCartao.reduce((soma, l) => soma + Math.abs(l.valorCentavos), 0)

  return { porCategoria, semCategoria, ignoradas, totalGeralCentavos, totalCartaoCentavos, noCartao }
}
