import { randomUUID } from 'node:crypto'
import { getDb } from '@/lib/db'
import { categoria } from '@/lib/db/schema'

const TIPOS = ['despesa', 'receita', 'neutra'] as const

export async function GET() {
  const db = await getDb()
  return Response.json(await db.select().from(categoria))
}

export async function POST(req: Request) {
  const db = await getDb()
  const { nome, tipo, corSlot } = (await req.json()) as { nome?: string; tipo?: string; corSlot?: number | null }

  if (!nome?.trim()) return Response.json({ error: 'nome é obrigatório' }, { status: 400 })
  if (!TIPOS.includes(tipo as (typeof TIPOS)[number])) {
    return Response.json({ error: 'tipo inválido' }, { status: 400 })
  }

  const nova = {
    id: randomUUID(),
    nome: nome.trim(),
    tipo: tipo as (typeof TIPOS)[number],
    corSlot: corSlot && corSlot >= 1 && corSlot <= 8 ? corSlot : null,
    ativa: true,
  }
  await db.insert(categoria).values(nova)
  return Response.json(nova)
}
