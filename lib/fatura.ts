import { and, asc, eq, gte, inArray, lt } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { categoria, conta, fatura, transacao, transacaoOverride } from '@/lib/db/schema'
import { intervaloDoMes, type Mes } from '@/lib/periodo'

export type CompraFatura = {
  id: string
  data: string
  descricaoOriginal: string
  valorCentavos: number
  categoriaNome: string | null
  ignorada: boolean
  neutra: boolean
}

export type FaturaDoMes = {
  id: string
  vencimento: string
  contaNome: string
  /** Negativo = a pagar. Ignoradas e neutras (ex: "Pagamento recebido") não entram. */
  totalCentavos: number
  compras: CompraFatura[]
}

/**
 * Faturas que VENCEM no mês — é aqui que a compra no crédito vira saída de caixa (D20).
 */
export async function buscarFaturasQueVencem(mes: Mes): Promise<FaturaDoMes[]> {
  const db = await getDb()
  const { inicio, fim } = intervaloDoMes(mes)
  const faturas = await db
    .select({ id: fatura.id, vencimento: fatura.vencimento, contaNome: conta.nome })
    .from(fatura)
    .innerJoin(conta, eq(conta.id, fatura.contaId))
    .where(and(gte(fatura.vencimento, inicio), lt(fatura.vencimento, fim)))
    .orderBy(asc(fatura.vencimento))

  if (faturas.length === 0) return []

  const compras = await db
    .select({
      id: transacao.id,
      faturaId: transacao.faturaId,
      data: transacao.data,
      descricaoOriginal: transacao.descricaoOriginal,
      valorCentavos: transacao.valorCentavos,
      categoriaNome: categoria.nome,
      categoriaTipo: categoria.tipo,
      ignorada: transacaoOverride.ignorada,
    })
    .from(transacao)
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .leftJoin(categoria, eq(categoria.id, transacaoOverride.categoriaId))
    .where(inArray(transacao.faturaId, faturas.map((f) => f.id)))
    .orderBy(asc(transacao.data))

  return faturas.map((f) => {
    const daFatura = compras
      .filter((c) => c.faturaId === f.id)
      .map((c) => ({
        id: c.id,
        data: c.data,
        descricaoOriginal: c.descricaoOriginal,
        valorCentavos: c.valorCentavos,
        categoriaNome: c.categoriaNome,
        ignorada: c.ignorada ?? false,
        neutra: c.categoriaTipo === 'neutra',
      }))
    const totalCentavos = daFatura
      .filter((c) => !c.ignorada && !c.neutra)
      .reduce((soma, c) => soma + c.valorCentavos, 0)
    return { ...f, totalCentavos, compras: daFatura }
  })
}
