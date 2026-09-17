import { randomUUID } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { categoria, conta, fatura, importacao, transacao, transacaoOverride, transacaoRecorrencia } from '@/lib/db/schema'
import { parseNubankConta } from '@/lib/importadores/nubank-conta'
import { parseNubankCartao } from '@/lib/importadores/nubank-cartao'
import { converterXlsxParaCsv } from '@/lib/importadores/xlsx'
import { detectarFormato, ROTULO_TIPO_ARQUIVO, type TipoArquivo } from '@/lib/importadores/detectar'
import { categoriaAutomatica } from '@/lib/regras'
import { mesesDasParcelasRestantes } from '@/lib/recorrencia'

const TIPOS_CONTA_POR_ARQUIVO: Record<TipoArquivo, string[]> = {
  conta: ['corrente', 'poupanca'],
  cartao: ['cartao_credito'],
}

function erro(mensagem: string) {
  return Response.json({ error: mensagem }, { status: 400 })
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

  let texto: string
  try {
    texto = arquivo.name.toLowerCase().endsWith('.xlsx')
      ? await converterXlsxParaCsv(await arquivo.arrayBuffer())
      : await arquivo.text()
  } catch (e) {
    return erro(e instanceof Error ? e.message : 'não foi possível ler o arquivo xlsx')
  }

  // O usuário diz o tipo, o sistema confere pelo cabeçalho — os dois têm que bater.
  const formato = detectarFormato(texto)
  if (!formato) return erro('formato não reconhecido (hoje: extrato de conta ou fatura de cartão do Nubank, em CSV ou xlsx)')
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
    linhas = tipoArquivo === 'cartao' ? parseNubankCartao(texto) : parseNubankConta(texto)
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

  const categorias = await db.select().from(categoria)
  const categoriaPorNome = new Map(categorias.map((c) => [c.nome.toLowerCase(), c.id]))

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
      tx.insert(transacao)
        .values({
          id,
          contaId,
          importacaoId,
          identificadorExterno: l.identificadorExterno,
          data: l.data,
          valorCentavos: l.valorCentavos,
          descricaoOriginal: l.descricaoOriginal,
          payloadBruto: JSON.stringify(l.payloadBruto),
          faturaId,
          criadaEm: agora,
        })
        .run()

      const nomeCategoria = categoriaAutomatica(l.descricaoOriginal)
      const categoriaId = nomeCategoria ? categoriaPorNome.get(nomeCategoria.toLowerCase()) : undefined
      if (categoriaId) {
        tx.insert(transacaoOverride).values({ transacaoId: id, categoriaId, ignorada: false, editadaEm: agora }).run()
      }

      // "Parcela 7/12" no cartão: as 5 que faltam já são compromisso conhecido (D24).
      // Só em linha nova — reimportar nunca desfaz o que o usuário ajustou depois.
      if (tipoArquivo === 'cartao') {
        for (const mes of mesesDasParcelasRestantes(l.descricaoOriginal, l.data)) {
          tx.insert(transacaoRecorrencia).values({ transacaoId: id, mes }).run()
        }
      }
    }
  })

  return Response.json({
    ok: true,
    tipo: tipoArquivo,
    linhasNoArquivo: linhas.length,
    novas: novas.length,
    duplicadas: linhas.length - novas.length,
  })
}
