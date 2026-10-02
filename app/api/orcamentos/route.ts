import { getDb } from '@/lib/db'
import { orcamentoMensal } from '@/lib/db/schema'
import { mesValido } from '@/lib/periodo'

/** Define o limite da categoria a partir de um mês (vale pros meses seguintes até mudar de novo — D18). */
export async function PUT(req: Request) {
  const db = await getDb()
  const { categoriaId, mes, limiteCentavos } = (await req.json()) as {
    categoriaId?: string
    mes?: string
    limiteCentavos?: number | null
  }

  if (!categoriaId || !mesValido(mes)) {
    return Response.json({ error: 'categoriaId e mes (YYYY-MM) são obrigatórios' }, { status: 400 })
  }
  const limite = limiteCentavos == null ? null : Math.round(limiteCentavos)
  if (limite != null && (!Number.isFinite(limite) || limite < 0)) {
    return Response.json({ error: 'limite inválido' }, { status: 400 })
  }

  await db
    .insert(orcamentoMensal)
    .values({ categoriaId, mes, limiteCentavos: limite })
    .onConflictDoUpdate({ target: [orcamentoMensal.categoriaId, orcamentoMensal.mes], set: { limiteCentavos: limite } })

  return Response.json({ ok: true })
}
