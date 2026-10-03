import { randomUUID } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { emFatias, executarLote } from '@/lib/db/lotes'
import { categoria, conta, fatura, importacao, transacao, transacaoOverride } from '@/lib/db/schema'
import { parseNubankConta } from '@/lib/importadores/nubank-conta'
import { parseNubankCartao } from '@/lib/importadores/nubank-cartao'
import { decodificarLatin1, parseBancoDoBrasilCartao } from '@/lib/importadores/bb-cartao'
import type { LinhaNormalizada } from '@/lib/importadores/nubank-conta'
import { gerarLinhasMock } from '@/lib/importadores/mock'
import { importacaoEmMock } from '@/lib/importadores/modo'
import { detectarFormato, ROTULO_TIPO_ARQUIVO, type TipoArquivo } from '@/lib/importadores/detectar'
import { categoriaAutomatica } from '@/lib/regras'
import { dataDaParcelaNaFatura, lerParcela, sincronizarParcelas } from '@/lib/recorrencia'

const TIPOS_CONTA_POR_ARQUIVO: Record<TipoArquivo, string[]> = {
  conta: ['corrente', 'poupanca'],
  cartao: ['cartao_credito'],
}

function erro(mensagem: string) {
  return Response.json({ error: mensagem }, { status: 400 })
}

/** Fluxo real: lê o arquivo, confere o tipo pelo cabeçalho e passa pelo parser do formato. */
async function lerArquivo(
  arquivo: File,
  tipoArquivo: TipoArquivo
): Promise<{ linhas: LinhaNormalizada[] } | { erro: string }> {
  const nome = arquivo.name.toLowerCase()
  let texto: string
  try {
    // Import dinâmico: o exceljs é pesado e só custa quando alguém manda um .xlsx.
    if (nome.endsWith('.xlsx')) {
      const { converterXlsxParaCsv } = await import('@/lib/importadores/xlsx')
      texto = await converterXlsxParaCsv(await arquivo.arrayBuffer())
    }
    // O TXT do BB vem em ISO-8859-1: lido como UTF-8, os acentos viram lixo e o
    // cabeçalho deixa de ser reconhecido.
    else if (nome.endsWith('.txt')) texto = decodificarLatin1(await arquivo.arrayBuffer())
    else texto = await arquivo.text()
  } catch (e) {
    return { erro: e instanceof Error ? e.message : 'não foi possível ler o arquivo' }
  }

  // O usuário diz o tipo, o sistema confere pelo cabeçalho — os dois têm que bater.
  const formato = detectarFormato(texto)
  if (!formato) {
    return {
      erro: 'formato não reconhecido (hoje: extrato de conta e fatura de cartão do Nubank em CSV ou xlsx, e fatura de cartão do Banco do Brasil em TXT)',
    }
  }
  if (formato.tipo !== tipoArquivo) {
    return {
      erro: `você escolheu ${ROTULO_TIPO_ARQUIVO[tipoArquivo]}, mas o arquivo parece ser ${ROTULO_TIPO_ARQUIVO[formato.tipo]}`,
    }
  }

  try {
    const linhas =
      formato.id === 'bb-cartao'
        ? parseBancoDoBrasilCartao(texto)
        : tipoArquivo === 'cartao'
          ? parseNubankCartao(texto)
          : parseNubankConta(texto)
    return { linhas }
  } catch (e) {
    return { erro: e instanceof Error ? e.message : 'não foi possível ler o arquivo' }
  }
}

export async function GET() {
  return Response.json({ mock: await importacaoEmMock() })
}

export async function POST(req: Request) {
  const db = await getDb()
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

  const [contaDestino] = await db.select().from(conta).where(eq(conta.id, contaId))
  if (!contaDestino) return erro('conta não encontrada')
  if (!TIPOS_CONTA_POR_ARQUIVO[tipoArquivo].includes(contaDestino.tipo)) {
    return erro(`a conta "${contaDestino.nome}" não aceita ${ROTULO_TIPO_ARQUIVO[tipoArquivo]}`)
  }
  if (tipoArquivo === 'cartao' && (typeof vencimento !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(vencimento))) {
    return erro('informe a data de vencimento da fatura')
  }

  // Demonstração: o arquivo enviado não é lido, entram lançamentos de exemplo.
  const lido = (await importacaoEmMock())
    ? { linhas: gerarLinhasMock(tipoArquivo, typeof vencimento === 'string' ? vencimento : null, new Date()) }
    : await lerArquivo(arquivo, tipoArquivo)
  if ('erro' in lido) return erro(lido.erro)
  const linhas = lido.linhas

  // Dedup pelo identificador (RN-032 adaptada). No cartão, a chave é montada pelo importador.
  const existentes = await db
    .select({ id: transacao.identificadorExterno })
    .from(transacao)
    .where(eq(transacao.contaId, contaId))
  const jaImportados = new Set(existentes.map((e) => e.id))
  const novas = linhas.filter((l) => !jaImportados.has(l.identificadorExterno))

  const categorias = await db.select().from(categoria)
  const categoriaPorNome = new Map(categorias.map((c) => [c.nome.toLowerCase(), c.id]))

  const importacaoId = randomUUID()
  const agora = new Date()
  const comandos = []
  let faturaId: string | null = null

  if (tipoArquivo === 'cartao') {
    const [existente] = await db
      .select()
      .from(fatura)
      .where(and(eq(fatura.contaId, contaId), eq(fatura.vencimento, vencimento as string)))
    faturaId = existente?.id ?? randomUUID()
    if (!existente) {
      comandos.push(db.insert(fatura).values({ id: faturaId, contaId, vencimento: vencimento as string, criadaEm: agora }))
    }
  }

  comandos.push(
    db.insert(importacao).values({
      id: importacaoId,
      contaId,
      nomeArquivo: arquivo.name,
      linhasNovas: novas.length,
      linhasDuplicadas: linhas.length - novas.length,
      importadaEm: agora,
    })
  )

  const transacoes: (typeof transacao.$inferInsert)[] = []
  const overrides: (typeof transacaoOverride.$inferInsert)[] = []
  for (const l of novas) {
    const id = randomUUID()
    // Parcela é cobrada na fatura, não na data da compra — que a fatura repete
    // igual em todas elas. Sem isso, as parcelas do mesmo plano empilham no mês
    // da compra. A data original fica no payload bruto.
    const parcelada = tipoArquivo === 'cartao' && lerParcela(l.descricaoOriginal) !== null
    const data = parcelada ? dataDaParcelaNaFatura(l.data, vencimento as string) : l.data
    transacoes.push({
      id,
      contaId,
      importacaoId,
      identificadorExterno: l.identificadorExterno,
      data,
      valorCentavos: l.valorCentavos,
      descricaoOriginal: l.descricaoOriginal,
      payloadBruto: JSON.stringify(l.payloadBruto),
      origem: 'importacao',
      faturaId,
      criadaEm: agora,
    })

    const nomeCategoria = categoriaAutomatica(l.descricaoOriginal)
    const categoriaId = nomeCategoria ? categoriaPorNome.get(nomeCategoria.toLowerCase()) : undefined
    if (categoriaId) {
      overrides.push({ transacaoId: id, categoriaId, ignorada: false, observacao: null, editadaEm: agora })
    }
  }

  // Limite de 100 parâmetros por consulta no D1: 11 colunas = 9 linhas por INSERT,
  // 5 colunas = 20. Tudo no mesmo lote atômico — a override depende da transação (FK).
  for (const fatia of emFatias(transacoes, 9)) comandos.push(db.insert(transacao).values(fatia))
  for (const fatia of emFatias(overrides, 20)) comandos.push(db.insert(transacaoOverride).values(fatia))

  await executarLote(db, comandos)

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
  })
}
