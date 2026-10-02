import { lte } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { orcamentoMensal } from '@/lib/db/schema'
import type { Mes } from '@/lib/periodo'

export type LimiteDoMes = {
  limiteCentavos: number | null
  /** Mês em que esse valor foi definido. Diferente do mês consultado = herdado. */
  definidoEm: Mes
}

/**
 * Limite em vigor em cada categoria no mês: o registro mais recente com
 * `mes <= mes consultado` (D18). O gasto comparado é sempre só o do mês.
 */
export async function limitesDoMes(mes: Mes): Promise<Map<string, LimiteDoMes>> {
  const db = await getDb()
  const linhas = await db.select().from(orcamentoMensal).where(lte(orcamentoMensal.mes, mes))
  const vigentes = new Map<string, LimiteDoMes>()
  for (const l of linhas.sort((a, b) => a.mes.localeCompare(b.mes))) {
    vigentes.set(l.categoriaId, { limiteCentavos: l.limiteCentavos, definidoEm: l.mes })
  }
  return vigentes
}

export type ResumoOrcamento = {
  /** Soma dos limites em vigor no mês. */
  limiteTotalCentavos: number
  /** Gasto só nas categorias que têm limite — é o que a % compara. */
  gastoOrcadoCentavos: number
  /**
   * Gasto em categoria sem limite. Fica fora da %, senão ela mediria um gasto
   * contra um limite que nunca cobriu esse gasto; aparece ao lado pra não sumir.
   */
  gastoForaCentavos: number
  /** null quando não há limite nenhum: sem denominador não há porcentagem. */
  pctUsado: number | null
}

/**
 * Totais do orçamento do mês. Recebe a mesma lista que vira medidor na tela —
 * assim o contador soma exatamente o que está listado logo abaixo dele.
 */
export function resumirOrcamento(
  categorias: { categoria: { id: string }; totalCentavos: number }[],
  limites: Map<string, LimiteDoMes>
): ResumoOrcamento {
  let limiteTotalCentavos = 0
  let gastoOrcadoCentavos = 0
  let gastoForaCentavos = 0

  for (const { categoria, totalCentavos } of categorias) {
    const limite = limites.get(categoria.id)?.limiteCentavos
    if (limite == null) {
      gastoForaCentavos += totalCentavos
      continue
    }
    limiteTotalCentavos += limite
    gastoOrcadoCentavos += totalCentavos
  }

  return {
    limiteTotalCentavos,
    gastoOrcadoCentavos,
    gastoForaCentavos,
    pctUsado: limiteTotalCentavos > 0 ? Math.round((gastoOrcadoCentavos / limiteTotalCentavos) * 100) : null,
  }
}

/**
 * Lista única da seção "Orçamento de <mês>": gráfico de gasto por categoria e
 * medidor de limite viraram a mesma coisa, então a mesma lista serve os dois
 * lados. Entra quem gastou algo no mês ou quem está ativa e tem limite — e sai
 * ordenada por gasto, como o gráfico de barras sempre foi.
 *
 * O limite em vigor vem anexado (`limite`) pra tela não consultar o mapa de novo.
 */
export function montarOrcamento<T extends { categoria: { id: string; ativa: boolean }; totalCentavos: number }>(
  porCategoria: T[],
  limites: Map<string, LimiteDoMes>
): (T & { limite: LimiteDoMes | null })[] {
  return porCategoria
    .filter((p) => p.totalCentavos > 0 || (p.categoria.ativa && limites.get(p.categoria.id)?.limiteCentavos != null))
    .map((p) => ({ ...p, limite: limites.get(p.categoria.id) ?? null }))
    .sort((a, b) => b.totalCentavos - a.totalCentavos)
}

/**
 * Denominador das barras sem limite: o maior gasto da lista. Categoria com
 * limite mede o próprio limite; sem limite não há o que medir, então a barra
 * volta a ser a comparação entre categorias do gráfico antigo.
 */
export function maiorGasto(itens: { totalCentavos: number }[]) {
  return Math.max(...itens.map((i) => i.totalCentavos), 1)
}
