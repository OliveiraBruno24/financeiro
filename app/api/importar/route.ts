import { randomUUID } from 'node:crypto'
import { and, desc, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { conta, fatura, importacao, transacao, transacaoOverride } from '@/lib/db/schema'
import { parseNubankConta } from '@/lib/importadores/nubank-conta'
import { parseNubankCartao } from '@/lib/importadores/nubank-cartao'
import { decodificarLatin1, parseBancoDoBrasilCartao } from '@/lib/importadores/bb-cartao'
import { converterXlsxParaCsv } from '@/lib/importadores/xlsx'
import { detectarFormato, ROTULO_TIPO_ARQUIVO, type TipoArquivo } from '@/lib/importadores/detectar'
import { classificador } from '@/lib/classificacao'
import { dataDaParcelaNaFatura, herdeiroDeCategoria, lerParcela, sincronizarParcelas } from '@/lib/recorrencia'

const TIPOS_CONTA_POR_ARQUIVO: Record<TipoArquivo, string[]> = {
  conta: ['corrente', 'poupanca'],
  cartao: ['cartao_credito'],
}

function erro(mensagem: string) {
  return Response.json({ error: mensagem }, { status: 400 })
}

/** Importações que ainda têm lançamento, pra tela oferecer o desfazer. */
export async function GET() {
  const lista = await db
    .select({
      id: importacao.id,
      nomeArquivo: importacao.nomeArquivo,
      contaNome: conta.nome,
      lancamentos: sql<number>`count(${transacao.id})`,
      importadaEm: importacao.importadaEm,
    })
    .from(importacao)
    .innerJoin(conta, eq(conta.id, importacao.contaId))
    .innerJoin(transacao, and(eq(transacao.importacaoId, importacao.id), eq(transacao.origem, 'importacao')))
    .groupBy(importacao.id)
    .orderBy(desc(importacao.importadaEm))
  return Response.json(lista)
}

export async function POST(req: Request) {
  const form = await req.formData()
  const arquivo = form.get('arquivo')
  const contaId = form.get('contaId')
  const tipoArquivo = form.get('tipoArquivo')
  const vencimento = form.get('vencimento')

  if (!(arquivo instanceof File) || typeof contaId !== 'string') {
    return erro('arquivo e conta são obrigatórios')
  }
  if (tipoArquivo !== 'conta' && tipoArquivo !== 'cartao') {
    return erro('escolha se o arquivo é extrato de conta ou fatura de cartão')
  }

  const nome = arquivo.name.toLowerCase()
  let texto: string
  try {
    if (nome.endsWith('.xlsx')) texto = await converterXlsxParaCsv(await arquivo.arrayBuffer())
    // O TXT do BB vem em ISO-8859-1: lido como UTF-8, os acentos viram lixo e o
    // cabeçalho deixa de ser reconhecido.
    else if (nome.endsWith('.txt')) texto = decodificarLatin1(await arquivo.arrayBuffer())
    else texto = await arquivo.text()
  } catch (e) {
    return erro(e instanceof Error ? e.message : 'não foi possível ler o arquivo')
  }

  // O usuário diz o tipo, o sistema confere pelo cabeçalho — os dois têm que bater.
  const formato = detectarFormato(texto)
  if (!formato) {
    return erro(
      'formato não reconhecido (hoje: extrato de conta e fatura de cartão do Nubank em CSV ou xlsx, e fatura de cartão do Banco do Brasil em TXT)'
    )
  }
  if (formato.tipo !== tipoArquivo) {
    return erro(
      `você escolheu ${ROTULO_TIPO_ARQUIVO[tipoArquivo]}, mas o arquivo parece ser ${ROTULO_TIPO_ARQUIVO[formato.tipo]}`
    )
  }

  const [contaDestino] = await db.select().from(conta).where(eq(conta.id, contaId))
  if (!contaDestino) return erro('conta não encontrada')
  if (!TIPOS_CONTA_POR_ARQUIVO[tipoArquivo].includes(contaDestino.tipo)) {
    return erro(`a conta "${contaDestino.nome}" não aceita ${ROTULO_TIPO_ARQUIVO[tipoArquivo]}`)
  }
  if (tipoArquivo === 'cartao' && (typeof vencimento !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(vencimento))) {
    return erro('informe a data de vencimento da fatura')
  }

  let linhas
  try {
    linhas =
      formato.id === 'bb-cartao'
        ? parseBancoDoBrasilCartao(texto)
        : tipoArquivo === 'cartao'
          ? parseNubankCartao(texto)
          : parseNubankConta(texto)
  } catch (e) {
    return erro(e instanceof Error ? e.message : 'não foi possível ler o arquivo')
  }

  // Dedup pelo identificador (RN-032 adaptada). No cartão, a chave é montada pelo importador.
  const existentes = await db
    .select({ id: transacao.identificadorExterno })
    .from(transacao)
    .where(eq(transacao.contaId, contaId))
  const jaImportados = new Set(existentes.map((e) => e.id))
  const novas = linhas.filter((l) => !jaImportados.has(l.identificadorExterno))

  // Lido antes de gravar: a conta recorrente que chega herda a categoria que a
  // previsão do mês tinha (D31).
  const classificar = await classificador(await herdeiroDeCategoria(contaId))
  let classificadas = 0

  const importacaoId = randomUUID()
  const agora = new Date()
  let faturaId: string | null = null

  db.transaction((tx) => {
    if (tipoArquivo === 'cartao') {
      const [existente] = tx
        .select()
        .from(fatura)
        .where(and(eq(fatura.contaId, contaId), eq(fatura.vencimento, vencimento as string)))
        .all()
      faturaId = existente?.id ?? randomUUID()
      if (!existente) {
        tx.insert(fatura).values({ id: faturaId, contaId, vencimento: vencimento as string, criadaEm: agora }).run()
      }
    }

    tx.insert(importacao)
      .values({
        id: importacaoId,
        contaId,
        nomeArquivo: arquivo.name,
        linhasNovas: novas.length,
        linhasDuplicadas: linhas.length - novas.length,
        importadaEm: agora,
      })
      .run()

    for (const l of novas) {
      const id = randomUUID()
      // Parcela é cobrada na fatura, não na data da compra — que a fatura repete
      // igual em todas elas. Sem isso, as parcelas do mesmo plano empilham no mês
      // da compra. Vai pro mês de consumo da fatura (o anterior ao vencimento,
      // D27); compra à vista já está nele pela própria data. A data original
      // fica no payload bruto.
      const parcelada = tipoArquivo === 'cartao' && lerParcela(l.descricaoOriginal) !== null
      const data = parcelada ? dataDaParcelaNaFatura(l.data, vencimento as string) : l.data
      tx.insert(transacao)
        .values({
          id,
          contaId,
          importacaoId,
          identificadorExterno: l.identificadorExterno,
          data,
          valorCentavos: l.valorCentavos,
          descricaoOriginal: l.descricaoOriginal,
          payloadBruto: JSON.stringify(l.payloadBruto),
          faturaId,
          criadaEm: agora,
        })
        .run()

      const categoriaId = classificar(l.descricaoOriginal, data, l.valorCentavos)
      if (categoriaId) {
        classificadas++
        tx.insert(transacaoOverride).values({ transacaoId: id, categoriaId, ignorada: false, editadaEm: agora }).run()
      }
    }
  })

  // "Parcela 7/12": as que faltam viram previsão (D25). Roda sobre a conta toda,
  // não só sobre as linhas novas — assim a parcela que acabou de chegar substitui
  // a previsão da anterior, e linhas importadas antes desta regra também entram.
  const parcelas = tipoArquivo === 'cartao' ? await sincronizarParcelas(contaId) : null

  return Response.json({
    ok: true,
    tipo: tipoArquivo,
    parcelasPrevistas: parcelas?.previsoes ?? 0,
    linhasNoArquivo: linhas.length,
    novas: novas.length,
    duplicadas: linhas.length - novas.length,
    classificadas,
  })
}
