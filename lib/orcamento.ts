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
