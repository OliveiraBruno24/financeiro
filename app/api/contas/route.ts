import { randomUUID } from 'node:crypto'
import { db } from '@/lib/db'
import { conta } from '@/lib/db/schema'

export async function GET() {
  const contas = await db.select().from(conta)
  return Response.json(contas)
}

export async function POST(req: Request) {
  const { nome, instituicao, tipo } = (await req.json()) as {
    nome?: string
    instituicao?: string
    tipo?: 'corrente' | 'cartao_credito' | 'poupanca'
  }

  if (!nome || !instituicao || !tipo || !['corrente', 'cartao_credito', 'poupanca'].includes(tipo)) {
    return Response.json({ error: 'nome, instituicao e tipo são obrigatórios' }, { status: 400 })
  }

  const nova = { id: randomUUID(), nome, instituicao, tipo, criadaEm: new Date() }
  await db.insert(conta).values(nova)
  return Response.json(nova)
}
