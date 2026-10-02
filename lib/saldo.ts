import { and, eq, gt, sql } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { conta, transacao, transacaoOverride } from '@/lib/db/schema'

/**
 * Saldo atual de uma conta (CAP-1): saldo de referência manual + transações
 * estritamente posteriores à data do snapshot (o snapshot já reflete o dia
 * informado, então essa data não entra na soma). Ignoradas não contam —
 * mesma regra de `dinheiroNoMes` (`lib/extrato.ts`).
 *
 * Conta sem saldo informado (`saldoManualData` nulo) retorna `null` — não
 * quebra nada em conta que nunca recebeu um saldo de referência.
 */
export async function saldoAtual(contaId: string): Promise<number | null> {
  const db = await getDb()
  const [linha] = await db.select().from(conta).where(eq(conta.id, contaId))
  if (!linha || linha.saldoManualData == null || linha.saldoManualCentavos == null) return null

  const [{ soma }] = await db
    .select({ soma: sql<number>`coalesce(sum(${transacao.valorCentavos}), 0)` })
    .from(transacao)
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .where(
      and(
        eq(transacao.contaId, contaId),
        gt(transacao.data, linha.saldoManualData),
        sql`coalesce(${transacaoOverride.ignorada}, 0) = 0`
      )
    )

  return linha.saldoManualCentavos + soma
}
