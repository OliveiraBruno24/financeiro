import { and, eq, inArray, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { transacao, transacaoOverride, transacaoRecorrencia, categoria, conta } from '@/lib/db/schema'
import { mesesEntre, proximoMes, type Mes } from '@/lib/periodo'

/**
 * Despesa recorrente (D24): a transação de origem é a verdade, e a recorrência só
 * diz em que outros meses ela é esperada de novo. Nada vira `transacao` — o
 * dinheiro não se moveu, então previsão não entra em saldo, balanço nem orçamento.
 */

export type LinhaPrevista = {
  transacaoId: string
  /** Dia do mês em que ela caiu na origem — é a melhor pista de quando cai de novo. */
  diaEsperado: number
  dataOrigem: string
  valorCentavos: number
  /** Descrição da origem, com o número da parcela andado até este mês. */
  descricao: string
  contaNome: string
  categoriaId: string | null
  categoriaNome: string | null
  categoriaCorSlot: number | null
}

/**
 * Despesas esperadas no mês por recorrência. Fora da lista: origem ignorada e
 * origem de categoria neutra — nos dois casos ela já não conta como gasto hoje,
 * então também não é compromisso amanhã.
 */
export async function buscarPrevistas(mes: Mes): Promise<LinhaPrevista[]> {
  const linhas = await db
    .select({
      transacaoId: transacao.id,
      dataOrigem: transacao.data,
      valorCentavos: transacao.valorCentavos,
      descricaoOriginal: transacao.descricaoOriginal,
      contaNome: conta.nome,
      categoriaId: transacaoOverride.categoriaId,
      categoriaNome: categoria.nome,
      categoriaCorSlot: categoria.corSlot,
    })
    .from(transacaoRecorrencia)
    .innerJoin(transacao, eq(transacao.id, transacaoRecorrencia.transacaoId))
    .innerJoin(conta, eq(conta.id, transacao.contaId))
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .leftJoin(categoria, eq(categoria.id, transacaoOverride.categoriaId))
    .where(
      and(
        eq(transacaoRecorrencia.mes, mes),
        sql`coalesce(${transacaoOverride.ignorada}, 0) = 0`,
        sql`coalesce(${categoria.tipo}, '') <> 'neutra'`
      )
    )
    .orderBy(sql`substr(${transacao.data}, 9, 2)`)

  return linhas.map(({ descricaoOriginal, ...l }) => ({
    ...l,
    descricao: descricaoNoMes(descricaoOriginal, l.dataOrigem.slice(0, 7), mes),
    diaEsperado: Number(l.dataOrigem.slice(8, 10)),
  }))
}

/** Total esperado no mês, em centavos positivos (os valores vêm negativos). */
export function totalPrevisto(linhas: LinhaPrevista[]): number {
  return linhas.reduce((soma, l) => soma + Math.abs(l.valorCentavos), 0)
}

/**
 * Meses marcados de cada transação da lista, pro botão "Recorrente" já abrir com
 * o que foi escolhido antes. Uma consulta só, não uma por linha.
 */
export async function mesesPorTransacao(ids: string[]): Promise<Map<string, Mes[]>> {
  const mapa = new Map<string, Mes[]>()
  if (ids.length === 0) return mapa

  const linhas = await db
    .select({ transacaoId: transacaoRecorrencia.transacaoId, mes: transacaoRecorrencia.mes })
    .from(transacaoRecorrencia)
    .where(inArray(transacaoRecorrencia.transacaoId, ids))
    .orderBy(transacaoRecorrencia.mes)

  for (const l of linhas) {
    const atual = mapa.get(l.transacaoId)
    if (atual) atual.push(l.mes)
    else mapa.set(l.transacaoId, [l.mes])
  }
  return mapa
}

/** Substitui o conjunto de meses de uma transação — lista vazia desliga a recorrência. */
export async function definirMeses(id: string, meses: Mes[]) {
  db.transaction((tx) => {
    tx.delete(transacaoRecorrencia).where(eq(transacaoRecorrencia.transacaoId, id)).run()
    for (const mes of meses) {
      tx.insert(transacaoRecorrencia).values({ transacaoId: id, mes }).run()
    }
  })
}

/**
 * Compra parcelada no cartão: a descrição do Nubank traz "Parcela 7/12", ou
 * seja, esta é a 7ª de 12 e ainda faltam 5. Como cada parcela seguinte cai numa
 * fatura futura, ela já é um compromisso conhecido — vira recorrência sozinha
 * na importação (só do cartão, e só em linha nova, pra nunca desfazer o que o
 * usuário editou à mão).
 */
const PADRAO_PARCELA = /parcela\s+(\d{1,3})\s*\/\s*(\d{1,3})/i

/** Teto de sanidade: acima disso "7/300" é outra coisa, não um parcelamento. */
export const MAX_PARCELAS = 72

/** Número e total da parcela na descrição, se houver. */
export function lerParcela(descricao: string): { atual: number; total: number } | null {
  const achado = PADRAO_PARCELA.exec(descricao)
  if (!achado) return null
  const atual = Number(achado[1])
  const total = Number(achado[2])
  if (total < 2 || total > MAX_PARCELAS || atual < 1 || atual > total) return null
  return { atual, total }
}

/**
 * A compra sem o "Parcela N/T" — é o que identifica a MESMA compra em meses
 * diferentes, já que só o número muda de uma fatura pra outra.
 */
export function baseDaParcela(descricao: string): string | null {
  const achado = PADRAO_PARCELA.exec(descricao)
  if (!achado) return null
  return descricao.replace(achado[0], '').replace(/[\s\-–—·]+$/, '').trim().toLowerCase()
}

export type LinhaParcelada = { id: string; data: string; descricaoOriginal: string }

/**
 * Planeja a recorrência de TODAS as parcelas de uma conta de uma vez, e não
 * linha por linha. Olhar o grupo inteiro é o que resolve dois problemas:
 *
 * 1. a parcela mais recente que já chegou manda — quando a fatura do mês
 *    seguinte traz "Parcela 5/6", ela substitui a previsão que a 4/6 tinha
 *    criado, porque o arquivo do banco é mais confiável que a nossa projeção;
 * 2. mês que já tem a parcela de verdade não recebe previsão nenhuma, então
 *    nunca aparecem as duas versões da mesma conta no mesmo mês.
 *
 * Devolve os meses de cada transação — inclusive lista vazia, pra quem era
 * âncora antes e deixou de ser.
 */
export function planejarParcelas(linhas: LinhaParcelada[]): Map<string, Mes[]> {
  const grupos = new Map<string, (LinhaParcelada & { atual: number; total: number })[]>()

  for (const l of linhas) {
    const parcela = lerParcela(l.descricaoOriginal)
    const base = baseDaParcela(l.descricaoOriginal)
    if (!parcela || base == null) continue
    // Parcelamentos diferentes com o mesmo nome não se misturam: o total separa.
    const chave = `${base}|${parcela.total}`
    const grupo = grupos.get(chave) ?? []
    grupo.push({ ...l, ...parcela })
    grupos.set(chave, grupo)
  }

  const plano = new Map<string, Mes[]>()

  for (const grupo of grupos.values()) {
    // A parcela mais adiantada que já chegou é a âncora; as anteriores zeram.
    const ancora = grupo.reduce((a, b) => (b.atual > a.atual ? b : a))
    const mesesComParcelaReal = new Set(grupo.map((l) => l.data.slice(0, 7)))

    for (const l of grupo) plano.set(l.id, [])

    const meses: Mes[] = []
    let mes = ancora.data.slice(0, 7)
    for (let i = 0; i < ancora.total - ancora.atual; i++) {
      mes = proximoMes(mes)
      // Mês que já tem a parcela de verdade não precisa de palpite.
      if (!mesesComParcelaReal.has(mes)) meses.push(mes)
    }
    plano.set(ancora.id, meses)
  }

  return plano
}

/**
 * A previsão herda a descrição da origem, o que faria cinco meses seguidos
 * exibirem "Parcela 7/12". Aqui o número anda junto com o mês: em novembro a
 * parcela 7 de setembro é a 9. Só reescreve quando bate certinho; qualquer
 * dúvida, devolve a descrição original.
 */
export function descricaoNoMes(descricao: string, mesOrigem: Mes, mes: Mes): string {
  const achado = PADRAO_PARCELA.exec(descricao)
  if (!achado) return descricao

  const atual = Number(achado[1])
  const total = Number(achado[2])
  const projetada = atual + mesesEntre(mesOrigem, mes)
  if (total < 2 || atual < 1 || projetada <= atual || projetada > total) return descricao

  return descricao.replace(achado[0], achado[0].replace(`${atual}`, `${projetada}`))
}

/**
 * Recalcula as recorrências de parcelamento de uma conta inteira a partir do
 * que está no banco. Rodar depois de cada importação de fatura faz três coisas
 * de uma vez: cria o que faltava em linhas importadas antes desta regra existir,
 * deixa a parcela real recém-chegada substituir a previsão que a anterior criou,
 * e limpa a recorrência de quem deixou de ser a parcela mais recente.
 *
 * Só mexe em transação cuja descrição tem "Parcela N/T" — recorrência marcada à
 * mão em qualquer outra linha fica intacta. Numa linha parcelada, porém, o
 * arquivo do banco manda: é ele que reescreve os meses.
 */
export async function sincronizarParcelas(contaId: string) {
  const linhas = await db
    .select({ id: transacao.id, data: transacao.data, descricaoOriginal: transacao.descricaoOriginal })
    .from(transacao)
    .where(eq(transacao.contaId, contaId))

  const plano = planejarParcelas(linhas)
  if (plano.size === 0) return { parceladas: 0, previsoes: 0 }

  let previsoes = 0
  db.transaction((tx) => {
    for (const [id, meses] of plano) {
      tx.delete(transacaoRecorrencia).where(eq(transacaoRecorrencia.transacaoId, id)).run()
      for (const mes of meses) {
        tx.insert(transacaoRecorrencia).values({ transacaoId: id, mes }).run()
        previsoes++
      }
    }
  })
  return { parceladas: plano.size, previsoes }
}
