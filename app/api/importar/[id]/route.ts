import { and, eq, inArray, notInArray, isNotNull } from 'drizzle-orm'
import { db } from '@/lib/db'
import { conta, fatura, importacao, transacao, transacaoOverride, transacaoRecorrencia } from '@/lib/db/schema'
import { sincronizarParcelas } from '@/lib/recorrencia'

/**
 * Desfaz uma importação: apaga os lançamentos que ela trouxe (com a camada
 * humana e as recorrências deles), as faturas que ficaram vazias e, se não
 * sobrar lançamento nenhum, a conta. Lançamento manual não passa por aqui.
 */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [alvo] = await db.select().from(importacao).where(eq(importacao.id, id))
  if (!alvo) return Response.json({ error: 'importação não encontrada' }, { status: 404 })

  const linhas = await db
    .select({ origem: transacao.origem, faturaId: transacao.faturaId })
    .from(transacao)
    .where(eq(transacao.importacaoId, id))
  if (linhas.some((l) => l.origem === 'manual')) {
    return Response.json({ error: 'lançamento manual se exclui na própria linha' }, { status: 400 })
  }
  const faturasDela = [...new Set(linhas.flatMap((l) => (l.faturaId ? [l.faturaId] : [])))]

  const contaRemovida = db.transaction((tx) => {
    const daImportacao = and(eq(transacao.importacaoId, id), eq(transacao.origem, 'importacao'))
    const ids = tx.select({ id: transacao.id }).from(transacao).where(daImportacao)
    tx.delete(transacaoRecorrencia).where(inArray(transacaoRecorrencia.transacaoId, ids)).run()
    tx.delete(transacaoOverride).where(inArray(transacaoOverride.transacaoId, ids)).run()
    tx.delete(transacao).where(daImportacao).run()

    const emUso = tx.select({ id: transacao.faturaId }).from(transacao).where(isNotNull(transacao.faturaId))
    tx.delete(fatura).where(and(inArray(fatura.id, faturasDela), notInArray(fatura.id, emUso))).run()

    const restou = tx.select({ id: transacao.id }).from(transacao).where(eq(transacao.contaId, alvo.contaId)).limit(1).all()
    if (restou.length > 0) {
      tx.delete(importacao).where(eq(importacao.id, id)).run()
      return false
    }
    tx.delete(importacao).where(eq(importacao.contaId, alvo.contaId)).run()
    tx.delete(fatura).where(eq(fatura.contaId, alvo.contaId)).run()
    tx.delete(conta).where(eq(conta.id, alvo.contaId)).run()
    return true
  })

  // A parcela que era âncora pode ter saído: as previsões voltam a partir da anterior.
  if (!contaRemovida) await sincronizarParcelas(alvo.contaId)

  return Response.json({ ok: true, contaRemovida })
}
