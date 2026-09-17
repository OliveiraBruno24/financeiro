import { finalizarMes, reabrirMes } from '@/lib/finalizacao'
import { mesValido } from '@/lib/mes'

/**
 * Finaliza ou reabre um mês (D26). `{ finalizado: true }` tira ele da tela
 * principal; `false` devolve. Não mexe em transação nenhuma.
 */
export async function PUT(req: Request, { params }: { params: Promise<{ mes: string }> }) {
  const { mes } = await params
  if (!mesValido(mes)) return Response.json({ error: 'mês inválido' }, { status: 400 })

  let corpo: unknown
  try {
    corpo = await req.json()
  } catch {
    return Response.json({ error: 'corpo inválido' }, { status: 400 })
  }
  if (typeof corpo !== 'object' || corpo === null || Array.isArray(corpo)) {
    return Response.json({ error: 'corpo inválido' }, { status: 400 })
  }

  const { finalizado } = corpo as { finalizado?: unknown }
  if (typeof finalizado !== 'boolean') {
    return Response.json({ error: 'finalizado deve ser true ou false' }, { status: 400 })
  }

  if (finalizado) await finalizarMes(mes)
  else await reabrirMes(mes)

  return Response.json({ ok: true, mes, finalizado })
}
