import { eq } from 'drizzle-orm'
import { categorizarIguais } from '@/lib/classificacao'
import { db } from '@/lib/db'
import { transacaoOverride } from '@/lib/db/schema'
import { propagarCategoria } from '@/lib/recorrencia'

/**
 * Camada humana (RN-031): upsert, nunca escrita pela importação.
 * Só os campos enviados mudam — trocar a categoria não apaga a observação, etc.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const corpo = (await req.json()) as {
    categoriaId?: string | null
    ignorada?: boolean
    observacao?: string | null
  }

  const [atual] = await db.select().from(transacaoOverride).where(eq(transacaoOverride.transacaoId, id))
  const valores = {
    categoriaId: 'categoriaId' in corpo ? (corpo.categoriaId ?? null) : (atual?.categoriaId ?? null),
    ignorada: 'ignorada' in corpo ? Boolean(corpo.ignorada) : (atual?.ignorada ?? false),
    observacao: 'observacao' in corpo ? (corpo.observacao ?? null) : (atual?.observacao ?? null),
    editadaEm: new Date(),
  }

  await db
    .insert(transacaoOverride)
    .values({ transacaoId: id, ...valores })
    .onConflictDoUpdate({ target: transacaoOverride.transacaoId, set: valores })

  // Despesa recorrente: a nova categoria vale deste mês em diante (D31). Tirar a
  // categoria não propaga — "sem categoria" é pendência desta linha, não da série.
  const propagadas =
    'categoriaId' in corpo && valores.categoriaId ? await propagarCategoria(id, valores.categoriaId) : 0

  // As outras compras da mesma loja que ainda estavam sem categoria vão junto.
  const iguais = 'categoriaId' in corpo && valores.categoriaId ? await categorizarIguais(id, valores.categoriaId) : 0

  return Response.json({ ok: true, propagadas, iguais })
}
