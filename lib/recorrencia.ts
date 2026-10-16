import { and, eq, gte, inArray, isNotNull, sql } from 'drizzle-orm'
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
  categoriaTipo: 'despesa' | 'receita' | 'neutra' | null
  /**
   * Parcela de compra no cartão (D32): já está contratada, então não é palpite
   * — entra no consumo do mês (`buscarDespesas`) e não na lista de previstos.
   */
  parcela: boolean
}

/**
 * Despesas esperadas no mês por recorrência — as que ainda são palpite (a conta
 * de luz, a Netflix). Parcela de cartão fica fora: ela é consumo (D32), ver
 * `buscarParcelasPrevistas`.
 */
export async function buscarPrevistas(mes: Mes): Promise<LinhaPrevista[]> {
  return (await previstasDoMes(mes)).filter((p) => !p.parcela)
}

/** Parcelas de cartão que caem no mês sem a linha real ter chegado ainda (D32). */
export async function buscarParcelasPrevistas(mes: Mes): Promise<LinhaPrevista[]> {
  return (await previstasDoMes(mes)).filter((p) => p.parcela)
}

/**
 * Tudo que a recorrência espera no mês. Fora: origem ignorada e origem de
 * categoria neutra — nos dois casos ela já não conta como gasto hoje, então
 * também não é compromisso amanhã.
 */
/**
 * A categoria da previsão é a do próprio mês (D31); linha sem ela (gravada antes
 * da coluna existir) cai na da transação de origem, como era em D24.
 */
const categoriaDaPrevista = sql`coalesce(${transacaoRecorrencia.categoriaId}, ${transacaoOverride.categoriaId})`

async function previstasDoMes(mes: Mes): Promise<LinhaPrevista[]> {
  const linhas = await db
    .select({
      transacaoId: transacao.id,
      dataOrigem: transacao.data,
      valorCentavos: transacao.valorCentavos,
      descricaoOriginal: transacao.descricaoOriginal,
      contaNome: conta.nome,
      contaTipo: conta.tipo,
      categoriaId: sql<string | null>`${categoriaDaPrevista}`,
      categoriaNome: categoria.nome,
      categoriaCorSlot: categoria.corSlot,
      categoriaTipo: categoria.tipo,
    })
    .from(transacaoRecorrencia)
    .innerJoin(transacao, eq(transacao.id, transacaoRecorrencia.transacaoId))
    .innerJoin(conta, eq(conta.id, transacao.contaId))
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .leftJoin(categoria, eq(categoria.id, categoriaDaPrevista))
    .where(
      and(
        eq(transacaoRecorrencia.mes, mes),
        sql`coalesce(${transacaoOverride.ignorada}, 0) = 0`,
        sql`coalesce(${categoria.tipo}, '') <> 'neutra'`
      )
    )
    .orderBy(sql`substr(${transacao.data}, 9, 2)`)

  return linhas.map(({ descricaoOriginal, contaTipo, ...l }) => ({
    ...l,
    descricao: descricaoNoMes(descricaoOriginal, l.dataOrigem.slice(0, 7), mes),
    diaEsperado: Number(l.dataOrigem.slice(8, 10)),
    parcela: contaTipo === 'cartao_credito' && lerParcela(descricaoOriginal) !== null,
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

/**
 * Substitui o conjunto de meses de uma transação — lista vazia desliga a
 * recorrência. Mês que continua marcado mantém a categoria que já tinha; mês
 * novo nasce com a categoria atual da origem (D31).
 */
export async function definirMeses(id: string, meses: Mes[]) {
  db.transaction((tx) => {
    const antes = new Map(
      tx
        .select({ mes: transacaoRecorrencia.mes, categoriaId: transacaoRecorrencia.categoriaId })
        .from(transacaoRecorrencia)
        .where(eq(transacaoRecorrencia.transacaoId, id))
        .all()
        .map((r) => [r.mes, r.categoriaId])
    )
    const [origem] = tx
      .select({ categoriaId: transacaoOverride.categoriaId })
      .from(transacaoOverride)
      .where(eq(transacaoOverride.transacaoId, id))
      .all()

    tx.delete(transacaoRecorrencia).where(eq(transacaoRecorrencia.transacaoId, id)).run()
    for (const mes of meses) {
      const categoriaId = antes.has(mes) ? (antes.get(mes) ?? null) : (origem?.categoriaId ?? null)
      tx.insert(transacaoRecorrencia).values({ transacaoId: id, mes, categoriaId }).run()
    }
  })
}

/**
 * Compra parcelada no cartão: a descrição traz o número da parcela — "Parcela
 * 7/12" no Nubank, "PARC 02/03" no TXT do Banco do Brasil —, ou seja, esta é a
 * 7ª de 12 e ainda faltam 5. Como cada parcela seguinte cai numa
 * fatura futura, ela já é um compromisso conhecido — vira recorrência sozinha
 * na importação (só do cartão, e só em linha nova, pra nunca desfazer o que o
 * usuário editou à mão).
 */
const PADRAO_PARCELA = /(?:parcela|parc)\.?\s*(\d{1,3})\s*\/\s*(\d{1,3})/i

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
  // Colapsa o espaço que sobra no lugar do número, senão "A PARC 02/03 B" e
  // "A PARC 03/03 B" viram bases diferentes por causa de um espaço duplo.
  return descricao
    .replace(achado[0], ' ')
    .replace(/\s+/g, ' ')
    .replace(/[\s\-–—·]+$/, '')
    .trim()
    .toLowerCase()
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

  // Reconstrói a partir dos grupos capturados, mantendo o zero à esquerda:
  // "PARC 02/03" vira "PARC 03/03", não "PARC 3/03".
  const numeros = `${achado[1]}/${achado[2]}`
  const novos = `${String(projetada).padStart(achado[1].length, '0')}/${achado[2]}`
  return descricao.replace(achado[0], achado[0].replace(numeros, novos))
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
    .select({
      id: transacao.id,
      data: transacao.data,
      descricaoOriginal: transacao.descricaoOriginal,
      categoriaId: transacaoOverride.categoriaId,
    })
    .from(transacao)
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .where(eq(transacao.contaId, contaId))

  const plano = planejarParcelas(linhas)
  if (plano.size === 0) return { parceladas: 0, previsoes: 0 }

  // Quando a âncora muda (chegou a 5/6), as previsões são recriadas em nome
  // dela — mas a categoria de cada mês é do mês, não da âncora (D31). Guarda a
  // que já valia em cada mês da série antes de apagar.
  const porId = new Map(linhas.map((l) => [l.id, l]))
  const atuais = await db
    .select({
      transacaoId: transacaoRecorrencia.transacaoId,
      mes: transacaoRecorrencia.mes,
      categoriaId: sql<string | null>`${categoriaDaPrevista}`,
    })
    .from(transacaoRecorrencia)
    .innerJoin(transacao, eq(transacao.id, transacaoRecorrencia.transacaoId))
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .where(eq(transacao.contaId, contaId))
  const categoriaNoMes = new Map<string, string | null>()
  for (const r of atuais) {
    const origem = porId.get(r.transacaoId)
    if (origem) categoriaNoMes.set(`${chaveDaSerie(origem.descricaoOriginal)}#${r.mes}`, r.categoriaId)
  }

  let previsoes = 0
  db.transaction((tx) => {
    for (const [id, meses] of plano) {
      const ancora = porId.get(id)!
      const chave = chaveDaSerie(ancora.descricaoOriginal)
      tx.delete(transacaoRecorrencia).where(eq(transacaoRecorrencia.transacaoId, id)).run()
      for (const mes of meses) {
        const categoriaId = categoriaNoMes.get(`${chave}#${mes}`) ?? ancora.categoriaId ?? null
        tx.insert(transacaoRecorrencia).values({ transacaoId: id, mes, categoriaId }).run()
        previsoes++
      }
    }
  })
  return { parceladas: plano.size, previsoes }
}

/**
 * O que identifica "a mesma conta" em meses diferentes: no parcelamento, a
 * compra sem o número da parcela mais o total (a mesma chave de
 * `planejarParcelas`); no resto, a descrição — a Netflix de outubro tem a mesma
 * descrição da de setembro.
 */
export function chaveDaSerie(descricao: string): string {
  const parcela = lerParcela(descricao)
  const base = baseDaParcela(descricao)
  if (parcela && base != null) return `${base}|${parcela.total}`
  return descricao.replace(/\s+/g, ' ').trim().toLowerCase()
}

/**
 * Categoria que uma linha recém-importada herda da recorrência (D31): se o mês
 * dela tinha uma previsão da mesma série, na mesma conta, a conta real chega
 * com a categoria da previsão. Parcela sem previsão no mês (o "×" tirou, ou a
 * anterior veio antes da regra) herda da parcela real mais recente da série.
 * Fora de parcelamento não há esse segundo passo: sem recorrência marcada,
 * descrição igual não basta pra dizer que é a mesma conta — o Uber de hoje não
 * é o Uber de ontem.
 *
 * Lê a conta inteira uma vez e devolve uma função, pra importação não fazer uma
 * consulta por linha.
 */
export async function herdeiroDeCategoria(contaId: string) {
  const previstas = await db
    .select({
      mes: transacaoRecorrencia.mes,
      descricaoOriginal: transacao.descricaoOriginal,
      categoriaId: sql<string | null>`${categoriaDaPrevista}`,
    })
    .from(transacaoRecorrencia)
    .innerJoin(transacao, eq(transacao.id, transacaoRecorrencia.transacaoId))
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .where(eq(transacao.contaId, contaId))
  const reais = await db
    .select({ data: transacao.data, descricaoOriginal: transacao.descricaoOriginal, categoriaId: transacaoOverride.categoriaId })
    .from(transacao)
    .innerJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .where(and(eq(transacao.contaId, contaId), isNotNull(transacaoOverride.categoriaId)))

  const daPrevista = new Map<string, string>()
  for (const p of previstas) {
    if (p.categoriaId) daPrevista.set(`${chaveDaSerie(p.descricaoOriginal)}#${p.mes}`, p.categoriaId)
  }

  return (descricao: string, data: string): string | null => {
    const chave = chaveDaSerie(descricao)
    const herdada = daPrevista.get(`${chave}#${data.slice(0, 7)}`)
    if (herdada) return herdada
    if (!lerParcela(descricao)) return null

    let maisRecente: { data: string; categoriaId: string | null } | null = null
    for (const r of reais) {
      if (r.data < data && chaveDaSerie(r.descricaoOriginal) === chave && (!maisRecente || r.data > maisRecente.data)) {
        maisRecente = r
      }
    }
    return maisRecente?.categoriaId ?? null
  }
}

/**
 * Recategorizar uma despesa recorrente vale do mês dela em diante, nunca pra
 * trás (D31). Muda junto:
 * - as previsões da série a partir do mês da transação;
 * - as linhas reais da série em meses SEGUINTES (a parcela 5/6 já importada,
 *   quando a mudança foi feita na 4/6). Linha do mesmo mês fica de fora — dois
 *   lançamentos iguais no mesmo mês são duas compras, não a mesma conta.
 *
 * Só propaga se a transação faz parte de uma série de verdade: é parcela, ou a
 * série tem previsão daqui pra frente. Despesa avulsa muda sozinha.
 * Devolve quantas linhas (reais + previstas) mudaram além dela.
 */
export async function propagarCategoria(id: string, categoriaId: string): Promise<number> {
  const [origem] = await db
    .select({ contaId: transacao.contaId, data: transacao.data, descricaoOriginal: transacao.descricaoOriginal })
    .from(transacao)
    .where(eq(transacao.id, id))
  if (!origem) return 0

  const chave = chaveDaSerie(origem.descricaoOriginal)
  const mes = origem.data.slice(0, 7)
  const daConta = await db
    .select({ id: transacao.id, data: transacao.data, descricaoOriginal: transacao.descricaoOriginal })
    .from(transacao)
    .where(eq(transacao.contaId, origem.contaId))
  const serie = daConta.filter((t) => chaveDaSerie(t.descricaoOriginal) === chave)

  const previstas = await db
    .select({ transacaoId: transacaoRecorrencia.transacaoId, mes: transacaoRecorrencia.mes })
    .from(transacaoRecorrencia)
    .where(
      and(
        inArray(
          transacaoRecorrencia.transacaoId,
          serie.map((t) => t.id)
        ),
        gte(transacaoRecorrencia.mes, mes)
      )
    )
  if (lerParcela(origem.descricaoOriginal) === null && previstas.length === 0) return 0

  const reaisSeguintes = serie.filter((t) => t.id !== id && t.data.slice(0, 7) > mes)
  const agora = new Date()

  db.transaction((tx) => {
    for (const p of previstas) {
      tx.update(transacaoRecorrencia)
        .set({ categoriaId })
        .where(and(eq(transacaoRecorrencia.transacaoId, p.transacaoId), eq(transacaoRecorrencia.mes, p.mes)))
        .run()
    }
    for (const t of reaisSeguintes) {
      // Só a categoria: "ignorada" e observação da linha continuam como estavam.
      tx.insert(transacaoOverride)
        .values({ transacaoId: t.id, categoriaId, ignorada: false, editadaEm: agora })
        .onConflictDoUpdate({ target: transacaoOverride.transacaoId, set: { categoriaId, editadaEm: agora } })
        .run()
    }
  })
  return previstas.length + reaisSeguintes.length
}

/**
 * Mês de competência de uma parcela: o de consumo da fatura em que ela está
 * sendo cobrada, não o da compra. A fatura repete a data da COMPRA em toda
 * parcela — no TXT do BB, a `PARC 04/10` de uma compra de junho aparece com data
 * 08/06. Usar essa data empilharia todas as parcelas do mesmo plano no mês da
 * compra (era o bug da Panvel: 01/03 e 02/03 no mesmo mês) e jogaria as
 * previsões pra trás.
 *
 * Mês de consumo = o anterior ao vencimento: a fatura que vence em outubro é o
 * gasto de setembro, pago com o salário de setembro — é lá que ela tem que
 * aparecer pra dar tempo de se preparar. É também onde o Nubank já põe a
 * parcela (data do fechamento), então os dois bancos batem.
 *
 * Mantém o dia da compra, ajustado ao tamanho do mês, pra "cai todo dia X"
 * continuar tendo sentido.
 */
export function dataDaParcelaNaFatura(dataCompra: string, vencimento: string): string {
  const [anoVenc, mesVenc] = vencimento.split('-').map(Number)
  // Date com mês 0-based: (ano, mesVenc - 2) é o mês anterior, e o dia 0 do
  // mês do vencimento é o último dia do anterior.
  const consumo = new Date(anoVenc, mesVenc - 2, 1)
  const mes = `${consumo.getFullYear()}-${String(consumo.getMonth() + 1).padStart(2, '0')}`
  const dia = Number(dataCompra.slice(8, 10))
  const ultimoDia = new Date(anoVenc, mesVenc - 1, 0).getDate()
  return `${mes}-${String(Math.min(dia, ultimoDia)).padStart(2, '0')}`
}
