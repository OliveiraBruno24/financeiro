import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { transacao } from '@/lib/db/schema'
import { definirMeses, MAX_PARCELAS } from '@/lib/recorrencia'
import { mesValido } from '@/lib/mes'

/**
 * Teto de segurança contra corpo malformado. Acompanha `MAX_PARCELAS`: um
 * parcelamento longo importado do cartão precisa poder ser salvo de volta
 * quando o usuário abrir o seletor e clicar em Salvar.
 */
const MAX_MESES = MAX_PARCELAS

/**
 * Define em que meses a despesa se repete (D24). Substitui o conjunto inteiro:
 * `meses: []` desliga a recorrência. Não escreve nada em `transacao` — previsão
 * não é dinheiro que se moveu.
 */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const db = await getDb()
  const { id } = await params

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ error: 'corpo inválido' }, { status: 400 })
  }
  if (typeof corpo !== 'object' || corpo === null || Array.isArray(corpo)) {
    return Response.json({ error: 'corpo inválido' }, { status: 400 })
  }

  const { meses } = corpo as { meses?: unknown }
  if (!Array.isArray(meses) || !meses.every(mesValido)) {
    return Response.json({ error: 'meses deve ser uma lista de "YYYY-MM"' }, { status: 400 })
  }

  const [linha] = await db.select().from(transacao).where(eq(transacao.id, id))
  if (!linha) return Response.json({ error: 'transação não encontrada' }, { status: 404 })
  if (linha.valorCentavos >= 0) {
    return Response.json({ error: 'só despesa pode ser recorrente' }, { status: 400 })
  }

  const mesOrigem = linha.data.slice(0, 7)
  const unicos = [...new Set(meses)].filter((m) => m !== mesOrigem).sort()
  if (unicos.length > MAX_MESES) {
    return Response.json({ error: `no máximo ${MAX_MESES} meses` }, { status: 400 })
  }

  await definirMeses(id, unicos)
  return Response.json({ ok: true, meses: unicos })
}
