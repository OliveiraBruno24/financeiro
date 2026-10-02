import { and, desc, eq, gte, lt, sql } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { transacao, transacaoOverride, categoria, conta, fatura } from '@/lib/db/schema'
import type { FaturaDoMes } from '@/lib/fatura'
import { intervaloDoMes, type Mes } from '@/lib/periodo'

export async function buscarExtrato(mes: Mes) {
  const db = await getDb()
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
  const db = await getDb()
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

/**
 * Dinheiro em espécie que sobrou dos meses anteriores (D28).
 *
 * Gasto e recebimento ficam cada um no seu mês (`dinheiroNoMes`), mas a cédula
 * que sobrou não some na virada: se entraram 600 e saíram 100 em setembro, os
 * 500 continuam na carteira em outubro.
 *
 * Transporta TODO mês anterior, finalizado ou não. Antes só mês finalizado
 * transportava, e como finalizar é um clique opcional, quem nunca clicou via a
 * carteira zerar em toda virada: entrada de 650 em agosto e saída de 447 em
 * setembro exibiam -447 em vez dos 203 que estão no bolso. O receio de "número
 * que se mexe sozinho" era do mês EXIBIDO, e esse continua fora do transporte —
 * mês passado que recebe lançamento atrasado tem que mexer o saldo de hoje
 * mesmo, porque a cédula é real e já está na carteira.
 *
 * É conta, não lançamento: nada é escrito em `transacao`, o que mantém D26
 * ("finalizar é só uma marca"). O piso a cada passo é zero porque carteira não
 * fica negativa — mês que gastou mais do que entrou só significa que havia
 * dinheiro ali antes do painel existir.
 */
export async function dinheiroTransportado(mes: Mes): Promise<number> {
  const db = await getDb()
  const porMes = await db
    .select({
      mes: sql<string>`substr(${transacao.data}, 1, 7)`,
      saldo: sql<number>`coalesce(sum(${transacao.valorCentavos}), 0)`,
    })
    .from(transacao)
    .innerJoin(conta, eq(conta.id, transacao.contaId))
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .where(and(eq(conta.tipo, 'dinheiro'), sql`coalesce(${transacaoOverride.ignorada}, 0) = 0`))
    .groupBy(sql`substr(${transacao.data}, 1, 7)`)

  const anteriores = porMes.filter((l) => l.mes < mes).sort((a, b) => a.mes.localeCompare(b.mes))
  let saldo = 0
  for (const l of anteriores) saldo = Math.max(0, saldo + l.saldo)
  return saldo
}

/** Carteira do mês: o que veio dos meses anteriores, o que andou agora, e o total. */
export async function carteiraDoMes(mes: Mes) {
  const [transportado, movimento] = await Promise.all([dinheiroTransportado(mes), dinheiroNoMes(mes)])
  return { transportado, movimento, saldo: transportado + movimento }
}
