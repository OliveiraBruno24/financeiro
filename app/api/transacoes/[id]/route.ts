import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { importacao, transacao, transacaoOverride, transacaoRecorrencia } from '@/lib/db/schema'

/** Só lançamento manual (dinheiro físico) pode ser excluído — dado importado é imutável (RN-030). */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [linha] = await db.select().from(transacao).where(eq(transacao.id, id))

  if (!linha) return Response.json({ error: 'transação não encontrada' }, { status: 404 })
  if (linha.origem !== 'manual') {
    return Response.json({ error: 'transação importada não pode ser excluída — use "Ignorar"' }, { status: 400 })
  }

  db.transaction((tx) => {
    // A FK de recorrência e de override não deixa apagar a transação antes delas.
    tx.delete(transacaoRecorrencia).where(eq(transacaoRecorrencia.transacaoId, id)).run()
    tx.delete(transacaoOverride).where(eq(transacaoOverride.transacaoId, id)).run()
    tx.delete(transacao).where(eq(transacao.id, id)).run()
    tx.delete(importacao).where(eq(importacao.id, linha.importacaoId)).run()
  })

  return Response.json({ ok: true })
}
