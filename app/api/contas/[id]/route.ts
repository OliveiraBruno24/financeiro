import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { conta } from '@/lib/db/schema'

const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/

/** Confere não só o formato, mas se é uma data de calendário real (rejeita ex. '2026-13-40'). */
function dataIsoValida(data: string): boolean {
  const m = DATA_ISO.exec(data)
  if (!m) return false
  const [, anoStr, mesStr, diaStr] = m
  const ano = Number(anoStr)
  const mes = Number(mesStr)
  const dia = Number(diaStr)
  const d = new Date(Date.UTC(ano, mes - 1, dia))
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia
}

/**
 * Edita o saldo de referência manual da conta (CAP-1). Única via de escrita
 * dessa história — a tela de edição entra na história 2. Não mexe em
 * nome/instituicao, que continuam só criáveis por `POST /api/contas`.
 */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const db = await getDb()
  const { id } = await params
  const [existente] = await db.select().from(conta).where(eq(conta.id, id))
  if (!existente) return Response.json({ error: 'conta não encontrada' }, { status: 404 })

  // Saldo de referência só faz sentido pra conta corrente/poupança — cartão de
  // crédito tem seu próprio modelo (fatura/vencimento, D20-D22) e dinheiro
  // físico sempre começa do zero e só é alimentado por lançamento manual (D16).
  if (existente.tipo !== 'corrente' && existente.tipo !== 'poupanca') {
    return Response.json({ error: 'saldo de referência só se aplica a conta corrente ou poupança' }, { status: 400 })
  }

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ error: 'corpo inválido: JSON malformado' }, { status: 400 })
  }
  if (typeof corpo !== 'object' || corpo === null) {
    return Response.json({ error: 'corpo precisa ser um objeto JSON' }, { status: 400 })
  }
  const corpoObj = corpo as { saldoManualCentavos?: number | null; saldoManualData?: string | null }

  const mudancas: Partial<typeof conta.$inferInsert> = {}

  if ('saldoManualCentavos' in corpoObj) {
    const valor = corpoObj.saldoManualCentavos
    if (valor !== null && !Number.isInteger(valor)) {
      return Response.json({ error: 'saldoManualCentavos precisa ser um inteiro (centavos) ou null' }, { status: 400 })
    }
    mudancas.saldoManualCentavos = valor
  }

  if ('saldoManualData' in corpoObj) {
    const data = corpoObj.saldoManualData
    if (data !== null && !dataIsoValida(data ?? '')) {
      return Response.json({ error: 'saldoManualData precisa ser uma data ISO (YYYY-MM-DD) real ou null' }, { status: 400 })
    }
    mudancas.saldoManualData = data
  }

  if (Object.keys(mudancas).length === 0) return Response.json({ error: 'nada para alterar' }, { status: 400 })

  // Os dois campos precisam terminar juntos: ambos nulos ou ambos preenchidos.
  // Um half-state (um nulo, outro não) faria `saldoAtual` tratar silenciosamente
  // como "sem saldo informado" apesar de um dos dois valores estar salvo.
  const finalCentavos = 'saldoManualCentavos' in mudancas ? mudancas.saldoManualCentavos : existente.saldoManualCentavos
  const finalData = 'saldoManualData' in mudancas ? mudancas.saldoManualData : existente.saldoManualData
  if ((finalCentavos == null) !== (finalData == null)) {
    return Response.json(
      { error: 'saldoManualCentavos e saldoManualData precisam ser preenchidos juntos ou ambos null' },
      { status: 400 }
    )
  }

  await db.update(conta).set(mudancas).where(eq(conta.id, id))
  return Response.json({ ok: true })
}
