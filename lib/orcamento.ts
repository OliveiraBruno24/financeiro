import { lte } from 'drizzle-orm'
import { db } from '@/lib/db'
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
