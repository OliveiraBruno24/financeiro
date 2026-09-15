import { parse } from 'csv-parse/sync'
import type { LinhaNormalizada } from './nubank-conta'

/**
 * "12,34" / "- 2.218,55" (formato BR do export novo) ou "12.34" (export antigo).
 */
function valorParaCentavos(bruto: string) {
  const limpo = bruto.replace(/\s/g, '')
  const numero = limpo.includes(',') ? Number(limpo.replace(/\./g, '').replace(',', '.')) : Number(limpo)
  if (!Number.isFinite(numero)) throw new Error(`Valor inválido no CSV: "${bruto}"`)
  return Math.round(numero * 100)
}

/**
 * Fatura do cartão de crédito do Nubank: "date,title,amount".
 * No CSV, valor positivo = compra (sai dinheiro) e negativo = pagamento/estorno.
 * Aqui invertemos pra seguir a convenção do sistema: despesa é negativa.
 *
 * O CSV do cartão não tem identificador. A chave de dedup é data + descrição +
 * valor + a ordem de ocorrência de linhas idênticas no arquivo (duas compras
 * iguais no mesmo dia continuam sendo duas).
 */
export function parseNubankCartao(csvTexto: string): LinhaNormalizada[] {
  const linhas: Record<string, string>[] = parse(csvTexto, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true,
  })

  const ocorrencias = new Map<string, number>()

  return linhas.map((linha) => {
    const valorCentavos = -valorParaCentavos(linha['amount'])
    const base = `${linha['date']}|${linha['title']}|${valorCentavos}`
    const n = (ocorrencias.get(base) ?? 0) + 1
    ocorrencias.set(base, n)

    return {
      data: linha['date'],
      valorCentavos,
      identificadorExterno: `cartao:${base}#${n}`,
      descricaoOriginal: linha['title'],
      payloadBruto: linha,
    }
  })
}

export { vencimentoDoNomeArquivo } from './detectar'
