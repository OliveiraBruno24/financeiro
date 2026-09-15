import { db } from '@/lib/db'
import { transacaoOverride } from '@/lib/db/schema'

/** Camada humana (RN-031): upsert, nunca escrita pela importação. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { categoriaId, ignorada, observacao } = (await req.json()) as {
    categoriaId?: string | null
    ignorada?: boolean
    observacao?: string | null
  }

  await db
    .insert(transacaoOverride)
    .values({
      transacaoId: id,
      categoriaId: categoriaId ?? null,
      ignorada: ignorada ?? false,
      observacao: observacao ?? null,
      editadaEm: new Date(),
    })
    .onConflictDoUpdate({
      target: transacaoOverride.transacaoId,
      set: { categoriaId: categoriaId ?? null, ignorada: ignorada ?? false, observacao: observacao ?? null, editadaEm: new Date() },
    })

  return Response.json({ ok: true })
}
