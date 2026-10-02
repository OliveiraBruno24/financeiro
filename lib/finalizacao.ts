import { desc, eq, sql } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { mesFinalizado, transacao } from '@/lib/db/schema'
import { intervaloDoMes, type Mes } from '@/lib/mes'

/**
 * Finalizar um mês (D26) é só uma marca: ele sai das abas da tela principal e
 * passa a viver em `/historico`, de onde volta com um clique. Nenhuma transação
 * é tocada — fechar o mês não pode ser uma forma de perder dado.
 */

export async function mesesFinalizados(): Promise<Set<Mes>> {
  const db = await getDb()
  const linhas = await db.select({ mes: mesFinalizado.mes }).from(mesFinalizado)
  return new Set(linhas.map((l) => l.mes))
}

export type MesNoHistorico = {
  mes: Mes
  finalizadoEm: Date
  transacoes: number
  receitasCentavos: number
  despesasCentavos: number
}

/** Meses finalizados, do mais recente pro mais antigo, com um resumo de cada. */
export async function buscarHistorico(): Promise<MesNoHistorico[]> {
  const db = await getDb()
  const linhas = await db.select().from(mesFinalizado).orderBy(desc(mesFinalizado.mes))

  return Promise.all(
    linhas.map(async (l) => {
      const { inicio, fim } = intervaloDoMes(l.mes)
      const [resumo] = await db
        .select({
          transacoes: sql<number>`count(*)`,
          receitas: sql<number>`coalesce(sum(case when ${transacao.valorCentavos} > 0 then ${transacao.valorCentavos} else 0 end), 0)`,
          despesas: sql<number>`coalesce(sum(case when ${transacao.valorCentavos} < 0 then ${transacao.valorCentavos} else 0 end), 0)`,
        })
        .from(transacao)
        .where(sql`${transacao.data} >= ${inicio} and ${transacao.data} < ${fim}`)

      return {
        mes: l.mes,
        finalizadoEm: l.finalizadoEm,
        transacoes: resumo.transacoes,
        receitasCentavos: resumo.receitas,
        despesasCentavos: resumo.despesas,
      }
    })
  )
}

export async function finalizarMes(mes: Mes) {
  const db = await getDb()
  await db
    .insert(mesFinalizado)
    .values({ mes, finalizadoEm: new Date() })
    .onConflictDoUpdate({ target: mesFinalizado.mes, set: { finalizadoEm: new Date() } })
}

/** Devolve o mês pra tela principal. */
export async function reabrirMes(mes: Mes) {
  const db = await getDb()
  await db.delete(mesFinalizado).where(eq(mesFinalizado.mes, mes))
}
