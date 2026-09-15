import { desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { transacao, transacaoOverride, categoria, conta } from '@/lib/db/schema'

export async function buscarExtrato() {
  const linhas = await db
    .select({
      id: transacao.id,
      data: transacao.data,
      valorCentavos: transacao.valorCentavos,
      descricaoOriginal: transacao.descricaoOriginal,
      contaNome: conta.nome,
      categoriaId: transacaoOverride.categoriaId,
      categoriaNome: categoria.nome,
      categoriaCor: categoria.cor,
      ignorada: transacaoOverride.ignorada,
    })
    .from(transacao)
    .innerJoin(conta, eq(conta.id, transacao.contaId))
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .leftJoin(categoria, eq(categoria.id, transacaoOverride.categoriaId))
    .orderBy(desc(transacao.data))

  return linhas
}

export function calcularResumo(linhas: Awaited<ReturnType<typeof buscarExtrato>>) {
  let receitas = 0
  let despesas = 0

  for (const l of linhas) {
    if (l.ignorada) continue
    if (l.valorCentavos >= 0) receitas += l.valorCentavos
    else despesas += l.valorCentavos
  }

  return { receitas, despesas, resultado: receitas + despesas }
}

export function formatarCentavos(centavos: number) {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
