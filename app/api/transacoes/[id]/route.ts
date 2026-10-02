import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { executarLote } from '@/lib/db/lotes'
import { importacao, transacao, transacaoOverride, transacaoRecorrencia } from '@/lib/db/schema'

/** Só lançamento manual (dinheiro físico) pode ser excluído — dado importado é imutável (RN-030). */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const db = await getDb()
  const { id } = await params
  const [linha] = await db.select().from(transacao).where(eq(transacao.id, id))

  if (!linha) return Response.json({ error: 'transação não encontrada' }, { status: 404 })
  if (linha.origem !== 'manual') {
    return Response.json({ error: 'transação importada não pode ser excluída — use "Ignorar"' }, { status: 400 })
  }

  // A FK de recorrência e de override não deixa apagar a transação antes delas.
  await executarLote(db, [
    db.delete(transacaoRecorrencia).where(eq(transacaoRecorrencia.transacaoId, id)),
    db.delete(transacaoOverride).where(eq(transacaoOverride.transacaoId, id)),
    db.delete(transacao).where(eq(transacao.id, id)),
    db.delete(importacao).where(eq(importacao.id, linha.importacaoId)),
  ])

  return Response.json({ ok: true })
}
