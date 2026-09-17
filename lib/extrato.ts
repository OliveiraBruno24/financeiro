import { and, desc, eq, gte, lt, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { transacao, transacaoOverride, categoria, conta, fatura } from '@/lib/db/schema'
import type { FaturaDoMes } from '@/lib/fatura'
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
      contaTipo: conta.tipo,
      faturaVencimento: fatura.vencimento,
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
    .leftJoin(fatura, eq(fatura.id, transacao.faturaId))
    .where(and(gte(transacao.data, inicio), lt(transacao.data, fim)))
    .orderBy(desc(transacao.data), desc(transacao.criadaEm))

  return linhas
}

/**
 * Visão de CAIXA do mês — quando o dinheiro sai de fato.
 * - Ignoradas não contam.
 * - Categoria `neutra` (transferência, saque, pagamento de fatura) não é receita nem despesa.
 * - Compra no cartão NÃO conta no mês da compra: entra pelo total da fatura no mês do
 *   vencimento (D20). Por isso o débito "Pagamento de fatura" da conta é neutro — senão
 *   a fatura contaria duas vezes.
 */
export function calcularResumo(linhas: Awaited<ReturnType<typeof buscarExtrato>>, faturas: FaturaDoMes[]) {
  let receitas = 0
  let despesas = 0

  for (const l of linhas) {
    if (l.ignorada || l.categoriaTipo === 'neutra' || l.contaTipo === 'cartao_credito') continue
    if (l.valorCentavos >= 0) receitas += l.valorCentavos
    else despesas += l.valorCentavos
  }

  const faturasCentavos = faturas.reduce((soma, f) => soma + f.totalCentavos, 0)
  despesas += Math.min(faturasCentavos, 0)
  receitas += Math.max(faturasCentavos, 0)

  const noCartaoCentavos = linhas
    .filter((l) => l.contaTipo === 'cartao_credito' && !l.ignorada && l.categoriaTipo !== 'neutra')
    .reduce((soma, l) => soma + l.valorCentavos, 0)

  return { receitas, despesas, resultado: receitas + despesas, faturasCentavos, noCartaoCentavos }
}

/**
 * Movimento da carteira de dinheiro físico DENTRO do mês (ignoradas não contam).
 * Era saldo acumulado até o fim do mês, mas um gasto em espécie de setembro
 * seguia aparecendo em outubro e novembro como se tivesse acontecido de novo —
 * o cartão da tela mostra um mês, então tem que somar só aquele mês.
 */
export async function dinheiroNoMes(mes: Mes) {
  const { inicio, fim } = intervaloDoMes(mes)
  const [linha] = await db
    .select({ saldo: sql<number>`coalesce(sum(${transacao.valorCentavos}), 0)` })
    .from(transacao)
    .innerJoin(conta, eq(conta.id, transacao.contaId))
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .where(
      and(
        eq(conta.tipo, 'dinheiro'),
        gte(transacao.data, inicio),
        lt(transacao.data, fim),
        sql`coalesce(${transacaoOverride.ignorada}, 0) = 0`
      )
    )
  return linha.saldo
}
