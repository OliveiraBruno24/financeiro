import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { executarLote } from '@/lib/db/lotes'
import { conta, importacao, transacao, transacaoOverride } from '@/lib/db/schema'

/**
 * Lançamento manual de dinheiro físico (D16). Vai sempre para a conta de tipo
 * 'dinheiro' (criada na primeira vez), então nunca se mistura com o que o banco
 * já manda no extrato.
 */
export async function POST(req: Request) {
  const db = await getDb()
  const corpo = (await req.json()) as {
    tipo?: 'entrada' | 'saida'
    valorCentavos?: number
    data?: string
    descricao?: string
    categoriaId?: string | null
  }

  const { tipo, valorCentavos, data, descricao } = corpo
  if (tipo !== 'entrada' && tipo !== 'saida') {
    return Response.json({ error: 'tipo deve ser entrada ou saida' }, { status: 400 })
  }
  if (!Number.isInteger(valorCentavos) || valorCentavos! <= 0) {
    return Response.json({ error: 'valor deve ser maior que zero' }, { status: 400 })
  }
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    return Response.json({ error: 'data inválida' }, { status: 400 })
  }
  if (!descricao?.trim()) {
    return Response.json({ error: 'descrição é obrigatória' }, { status: 400 })
  }

  const agora = new Date()
  let [carteira] = await db.select().from(conta).where(eq(conta.tipo, 'dinheiro'))
  if (!carteira) {
    carteira = {
      id: randomUUID(),
      nome: 'Dinheiro físico',
      instituicao: 'Em espécie',
      tipo: 'dinheiro',
      saldoManualCentavos: null,
      saldoManualData: null,
      criadaEm: agora,
    }
    await db.insert(conta).values(carteira)
  }

  const id = randomUUID()
  const importacaoId = randomUUID()
  const valorComSinal = tipo === 'entrada' ? valorCentavos! : -valorCentavos!

  await executarLote(db, [
    db.insert(importacao).values({
      id: importacaoId,
      contaId: carteira.id,
      nomeArquivo: 'Lançamento manual',
      linhasNovas: 1,
      linhasDuplicadas: 0,
      importadaEm: agora,
    }),
    db.insert(transacao).values({
      id,
      contaId: carteira.id,
      importacaoId,
      identificadorExterno: `manual:${id}`,
      data,
      valorCentavos: valorComSinal,
      descricaoOriginal: descricao.trim(),
      payloadBruto: JSON.stringify(corpo),
      origem: 'manual',
      criadaEm: agora,
    }),
    ...(corpo.categoriaId
      ? [
          db
            .insert(transacaoOverride)
            .values({ transacaoId: id, categoriaId: corpo.categoriaId, ignorada: false, editadaEm: agora }),
        ]
      : []),
  ])

  return Response.json({ ok: true, id })
}
