import { asc, inArray } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { conta } from '@/lib/db/schema'
import { saldoAtual } from '@/lib/saldo'
import { limitesDoMes } from '@/lib/orcamento'
import { buscarDespesas, buscarCategoriasDespesa, agruparPorCategoria } from '@/lib/despesas'
import type { Mes } from '@/lib/periodo'

export type ContaDisponivel = {
  id: string
  nome: string
  instituicao: string
  tipo: 'corrente' | 'poupanca'
  /** `null` = conta sem saldo de referência informado ainda (não entra no agregado). */
  saldoAtualCentavos: number | null
  saldoManualCentavos: number | null
  saldoManualData: string | null
}

export type Disponivel = {
  /** Saldo das contas corrente/poupança com saldo informado + sobra de orçamento das categorias orçadas. */
  disponivelCentavos: number
  saldoContasCentavos: number
  orcamentoSobraCentavos: number
  contas: ContaDisponivel[]
  /** Existe ao menos uma conta corrente/poupança e nenhuma delas tem saldo informado. */
  nenhumaContaComSaldo: boolean
}

/**
 * CAP-2 — único lugar do projeto que lê caixa (saldo de conta) e consumo
 * (orçamento por categoria) na mesma função, de propósito: é exatamente o
 * que agrega as duas visões pra responder "quanto ainda posso gastar".
 *
 * disponivel = soma(saldoAtual(conta) de cada conta corrente/poupança com saldo)
 *            + soma(max(0, limite - consumido) de cada categoria orçada no mês,
 *              com orcamento_mensal vigente e limiteCentavos não nulo)
 */
export async function disponivelDoMes(mes: Mes): Promise<Disponivel> {
  const db = await getDb()
  const linhasConta = await db
    .select()
    .from(conta)
    .where(inArray(conta.tipo, ['corrente', 'poupanca']))
    .orderBy(asc(conta.nome))
  const contas: ContaDisponivel[] = await Promise.all(
    linhasConta.map(async (c) => ({
      id: c.id,
      nome: c.nome,
      instituicao: c.instituicao,
      tipo: c.tipo as 'corrente' | 'poupanca',
      saldoAtualCentavos: await saldoAtual(c.id),
      saldoManualCentavos: c.saldoManualCentavos,
      saldoManualData: c.saldoManualData,
    }))
  )

  const saldoContasCentavos = contas.reduce((soma, c) => soma + (c.saldoAtualCentavos ?? 0), 0)
  const nenhumaContaComSaldo = contas.length > 0 && contas.every((c) => c.saldoAtualCentavos == null)

  const [limites, despesas, categoriasDespesa] = await Promise.all([
    limitesDoMes(mes),
    buscarDespesas(mes),
    buscarCategoriasDespesa(),
  ])
  const { porCategoria } = agruparPorCategoria(despesas, categoriasDespesa)

  let orcamentoSobraCentavos = 0
  for (const [categoriaId, limite] of limites) {
    // Sem orçamento vigente ou limite nulo ("sem limite a partir deste mês"): não
    // soma nem subtrai (mesma regra de "categoria sem orçamento").
    if (limite.limiteCentavos == null) continue
    const grupo = porCategoria.find((p) => p.categoria.id === categoriaId)
    // Sem grupo de despesa correspondente (ex.: categoria não é do tipo despesa):
    // não faz sentido tratar como "consumido 0" e somar o limite inteiro.
    if (!grupo) continue
    const consumidoCentavos = grupo.totalCentavos
    // Categoria estourada contribui 0, nunca negativo.
    orcamentoSobraCentavos += Math.max(0, limite.limiteCentavos - consumidoCentavos)
  }

  return {
    disponivelCentavos: saldoContasCentavos + orcamentoSobraCentavos,
    saldoContasCentavos,
    orcamentoSobraCentavos,
    contas,
    nenhumaContaComSaldo,
  }
}
