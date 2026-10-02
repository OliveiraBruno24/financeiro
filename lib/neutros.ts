import { and, eq, gte, lt } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { transacao, transacaoOverride, categoria, conta } from '@/lib/db/schema'
import { intervaloDoMes, type Mes } from '@/lib/periodo'

export type LinhaNeutra = {
  id: string
  data: string
  valorCentavos: number
  descricaoOriginal: string
  contaNome: string
  categoriaId: string
  categoriaNome: string
  categoriaCorSlot: number | null
  ignorada: boolean
}

/**
 * Lançamentos de categoria `neutra` no mês (transferência, investimento,
 * pagamento de fatura — D19). Eles somem das telas de receita e despesa de
 * propósito, porque não são ganho nem gasto; esta consulta é a que dá um lugar
 * pra conferir se algo caiu aqui por engano.
 */
export async function buscarNeutros(mes: Mes): Promise<LinhaNeutra[]> {
  const db = await getDb()
  const { inicio, fim } = intervaloDoMes(mes)
  const linhas = await db
    .select({
      id: transacao.id,
      data: transacao.data,
      valorCentavos: transacao.valorCentavos,
      descricaoOriginal: transacao.descricaoOriginal,
      contaNome: conta.nome,
      categoriaId: categoria.id,
      categoriaNome: categoria.nome,
      categoriaCorSlot: categoria.corSlot,
      ignorada: transacaoOverride.ignorada,
    })
    .from(transacao)
    .innerJoin(conta, eq(conta.id, transacao.contaId))
    .innerJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .innerJoin(categoria, eq(categoria.id, transacaoOverride.categoriaId))
    .where(and(eq(categoria.tipo, 'neutra'), gte(transacao.data, inicio), lt(transacao.data, fim)))
    .orderBy(transacao.data)

  return linhas.map((l) => ({ ...l, ignorada: l.ignorada ?? false }))
}

export type GrupoNeutro = {
  categoriaId: string
  categoriaNome: string
  categoriaCorSlot: number | null
  linhas: LinhaNeutra[]
  /** Totais só do que não está ignorado — em neutro entrada e saída não se anulam num número só. */
  entradasCentavos: number
  saidasCentavos: number
}

export function agruparNeutrosPorCategoria(linhas: LinhaNeutra[]): GrupoNeutro[] {
  const grupos = new Map<string, GrupoNeutro>()

  for (const l of linhas) {
    let grupo = grupos.get(l.categoriaId)
    if (!grupo) {
      grupo = {
        categoriaId: l.categoriaId,
        categoriaNome: l.categoriaNome,
        categoriaCorSlot: l.categoriaCorSlot,
        linhas: [],
        entradasCentavos: 0,
        saidasCentavos: 0,
      }
      grupos.set(l.categoriaId, grupo)
    }
    grupo.linhas.push(l)
    if (l.ignorada) continue
    if (l.valorCentavos >= 0) grupo.entradasCentavos += l.valorCentavos
    else grupo.saidasCentavos += Math.abs(l.valorCentavos)
  }

  return [...grupos.values()].sort(
    (a, b) => b.saidasCentavos + b.entradasCentavos - (a.saidasCentavos + a.entradasCentavos)
  )
}
