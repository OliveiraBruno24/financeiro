import type { LinhaNormalizada } from './nubank-conta'

/**
 * Fatura de cartão do Banco do Brasil, exportada como TXT pelo Auto-Atendimento
 * ("SISBB"). Diferente dos CSV do Nubank em três pontos que importam:
 *
 * 1. vem em **ISO-8859-1**, não UTF-8 (ver `decodificarLatin1`);
 * 2. é relatório de largura fixa, com linhas de seção sem data ("Compras
 *    Diversas", "SubTotal") que precisam ser ignoradas;
 * 3. a data da compra vem **sem ano** (`04/08`), e a fatura traz compras de
 *    meses diferentes — o ano sai do cabeçalho.
 */

/** Data de emissão no cabeçalho: "17/09/2026   Auto-Atendimento   13:53:55". */
const EMISSAO = /^(\d{2})\/(\d{2})\/(\d{4})/m

/** Linha de lançamento: dia/mês, descrição (com país e cidade), valor R$ e valor US$. */
const LANCAMENTO = /^(\d{2})\/(\d{2})\s+(.+?)\s{2,}([\d.]*\d,\d{2})\s+([\d.]*\d,\d{2})\s*$/

export function decodificarLatin1(bytes: ArrayBuffer): string {
  return new TextDecoder('iso-8859-1').decode(bytes)
}

/** Reconhece o relatório pelo cabeçalho, já que TXT não tem colunas pra conferir. */
export function ehFaturaBancoDoBrasil(texto: string): boolean {
  const inicio = texto.slice(0, 2000)
  return /banco do brasil/i.test(inicio) && /fatura do cart/i.test(inicio)
}

function valorParaCentavos(bruto: string): number {
  const numero = Number(bruto.replace(/\./g, '').replace(',', '.'))
  if (!Number.isFinite(numero)) throw new Error(`Valor inválido no TXT: "${bruto}"`)
  return Math.round(numero * 100)
}

/**
 * Ano da compra a partir do mês dela e do cabeçalho: mês maior que o da emissão
 * só pode ser do ano anterior (compra de dezembro numa fatura de janeiro).
 */
function anoDaCompra(mesCompra: number, mesEmissao: number, anoEmissao: number): number {
  return mesCompra > mesEmissao ? anoEmissao - 1 : anoEmissao
}

export function parseBancoDoBrasilCartao(texto: string): LinhaNormalizada[] {
  const emissao = EMISSAO.exec(texto)
  if (!emissao) throw new Error('não encontrei a data de emissão no cabeçalho do TXT')
  const mesEmissao = Number(emissao[2])
  const anoEmissao = Number(emissao[3])

  const ocorrencias = new Map<string, number>()
  const linhas: LinhaNormalizada[] = []

  for (const linha of texto.split(/\r?\n/)) {
    const achado = LANCAMENTO.exec(linha)
    if (!achado) continue

    const [, dia, mes, meio, valorBruto] = achado
    const ano = anoDaCompra(Number(mes), mesEmissao, anoEmissao)
    const data = `${ano}-${mes}-${dia}`
    // No arquivo, compra é positiva. No sistema, despesa é negativa.
    const valorCentavos = -valorParaCentavos(valorBruto)

    // O miolo termina em "CIDADE BR": o código de país de 2 letras não agrega
    // nada à descrição, a cidade sim.
    const descricaoOriginal = meio.replace(/\s+[A-Z]{2}$/, '').replace(/\s+/g, ' ').trim()

    const base = `${data}|${descricaoOriginal}|${valorCentavos}`
    const n = (ocorrencias.get(base) ?? 0) + 1
    ocorrencias.set(base, n)

    linhas.push({
      data,
      valorCentavos,
      identificadorExterno: `bbcartao:${base}#${n}`,
      descricaoOriginal,
      payloadBruto: { linha, emissao: `${emissao[1]}/${emissao[2]}/${emissao[3]}` },
    })
  }

  if (linhas.length === 0) throw new Error('nenhum lançamento reconhecido no TXT')
  return linhas
}
