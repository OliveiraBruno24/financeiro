import { eq, isNull } from 'drizzle-orm'
import { db } from '@/lib/db'
import { categoria, transacao, transacaoOverride } from '@/lib/db/schema'
import { mesesFinalizados } from '@/lib/finalizacao'
import { chaveDaSerie } from '@/lib/recorrencia'
import { categoriaAutomatica, categoriaPorPalavra } from '@/lib/regras'

/**
 * "A mesma loja" é a mesma descrição (ou o mesmo parcelamento) no mesmo sentido:
 * o Pix recebido de alguém não diz nada sobre o Pix enviado pra essa pessoa.
 */
function chave(descricao: string, valorCentavos: number) {
  return `${chaveDaSerie(descricao)}|${valorCentavos < 0 ? 'saida' : 'entrada'}`
}

/**
 * Devolve a função que classifica uma linha recém-importada, nesta ordem:
 * pagamento de fatura (D21) → recorrência (D31) → o que já foi usado pra essa
 * mesma descrição → palavra-chave. Categoria desativada não é sugerida.
 */
export async function classificador(herdada: (descricao: string, data: string) => string | null) {
  const ativas = await db.select().from(categoria).where(eq(categoria.ativa, true))
  const porNome = new Map(ativas.map((c) => [c.nome.toLowerCase(), c.id]))
  const idsAtivos = new Set(ativas.map((c) => c.id))

  const usadas = await db
    .select({
      descricao: transacao.descricaoOriginal,
      valorCentavos: transacao.valorCentavos,
      categoriaId: transacaoOverride.categoriaId,
    })
    .from(transacaoOverride)
    .innerJoin(transacao, eq(transacao.id, transacaoOverride.transacaoId))
    .orderBy(transacaoOverride.editadaEm)
  // Em ordem de edição: a escolha mais recente sobrescreve as anteriores.
  const aprendidas = new Map<string, string>()
  for (const u of usadas) {
    if (u.categoriaId && idsAtivos.has(u.categoriaId)) aprendidas.set(chave(u.descricao, u.valorCentavos), u.categoriaId)
  }

  const porRegra = (nome: string | null) => (nome ? porNome.get(nome.toLowerCase()) : undefined)

  return (descricao: string, data: string, valorCentavos: number): string | null =>
    porRegra(categoriaAutomatica(descricao)) ??
    herdada(descricao, data) ??
    aprendidas.get(chave(descricao, valorCentavos)) ??
    porRegra(categoriaPorPalavra(descricao, valorCentavos)) ??
    null
}

/**
 * A pessoa categorizou uma linha: as outras da mesma loja que ninguém tocou
 * ainda recebem a mesma categoria. Vale do mês dela em diante, como na D31, e
 * mês finalizado não muda. Quem já tem override fica como está.
 */
export async function categorizarIguais(id: string, categoriaId: string): Promise<number> {
  const [origem] = await db
    .select({ data: transacao.data, descricao: transacao.descricaoOriginal, valorCentavos: transacao.valorCentavos })
    .from(transacao)
    .where(eq(transacao.id, id))
  if (!origem) return 0

  const alvo = chave(origem.descricao, origem.valorCentavos)
  const soltas = await db
    .select({
      id: transacao.id,
      data: transacao.data,
      descricao: transacao.descricaoOriginal,
      valorCentavos: transacao.valorCentavos,
    })
    .from(transacao)
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .where(isNull(transacaoOverride.transacaoId))
  const mes = origem.data.slice(0, 7)
  const finalizados = await mesesFinalizados()
  const iguais = soltas.filter(
    (t) => chave(t.descricao, t.valorCentavos) === alvo && t.data.slice(0, 7) >= mes && !finalizados.has(t.data.slice(0, 7))
  )

  const agora = new Date()
  db.transaction((tx) => {
    for (const t of iguais) {
      tx.insert(transacaoOverride).values({ transacaoId: t.id, categoriaId, ignorada: false, editadaEm: agora }).run()
    }
  })
  return iguais.length
}
