import { inArray } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { transacaoOverride } from '@/lib/db/schema'

/** Tira várias transações do "ignorar" de uma vez, mantendo categoria e observação. */
export async function POST(req: Request) {
  const db = await getDb()
  const { ids } = (await req.json()) as { ids?: string[] }
  if (!Array.isArray(ids) || ids.length === 0) {
    return Response.json({ error: 'ids é obrigatório' }, { status: 400 })
  }

  await db
    .update(transacaoOverride)
    .set({ ignorada: false, editadaEm: new Date() })
    .where(inArray(transacaoOverride.transacaoId, ids))

  return Response.json({ ok: true, resgatadas: ids.length })
}
