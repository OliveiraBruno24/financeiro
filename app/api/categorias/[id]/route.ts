import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { categoria } from '@/lib/db/schema'

const TIPOS = ['despesa', 'receita', 'neutra'] as const

/**
 * Edita nome/tipo/cor e ativa/desativa. Não existe DELETE de verdade (D17):
 * desativar tira a categoria das listas, mas o histórico continua com ela.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const db = await getDb()
  const { id } = await params
  const corpo = (await req.json()) as { nome?: string; tipo?: string; corSlot?: number | null; ativa?: boolean }

  const mudancas: Partial<typeof categoria.$inferInsert> = {}
  if ('nome' in corpo) {
    if (!corpo.nome?.trim()) return Response.json({ error: 'nome não pode ficar vazio' }, { status: 400 })
    mudancas.nome = corpo.nome.trim()
  }
  if ('tipo' in corpo) {
    if (!TIPOS.includes(corpo.tipo as (typeof TIPOS)[number])) {
      return Response.json({ error: 'tipo inválido' }, { status: 400 })
    }
    mudancas.tipo = corpo.tipo as (typeof TIPOS)[number]
  }
  if ('corSlot' in corpo) {
    mudancas.corSlot = corpo.corSlot && corpo.corSlot >= 1 && corpo.corSlot <= 8 ? corpo.corSlot : null
  }
  if ('ativa' in corpo) mudancas.ativa = Boolean(corpo.ativa)

  if (Object.keys(mudancas).length === 0) return Response.json({ error: 'nada para alterar' }, { status: 400 })

  await db.update(categoria).set(mudancas).where(eq(categoria.id, id))
  return Response.json({ ok: true })
}
