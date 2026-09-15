import { parse } from 'csv-parse/sync'

export type LinhaNormalizada = {
  data: string // ISO 'YYYY-MM-DD'
  valorCentavos: number
  identificadorExterno: string
  descricaoOriginal: string
  payloadBruto: Record<string, string>
}

/**
 * Extrato de conta do Nubank (não cartão): "Data,Valor,Identificador,Descrição".
 * O Identificador já vem estável por transação — é a chave de dedup natural,
 * então reimportar o mesmo CSV (ou um mês com sobreposição) não duplica nada.
 */
export function parseNubankConta(csvTexto: string): LinhaNormalizada[] {
  const linhas: Record<string, string>[] = parse(csvTexto, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
    bom: true,
  })

  return linhas.map((linha) => {
    const [dia, mes, ano] = linha['Data'].split('/')
    return {
      data: `${ano}-${mes}-${dia}`,
      valorCentavos: Math.round(Number(linha['Valor']) * 100),
      identificadorExterno: linha['Identificador'],
      descricaoOriginal: linha['Descrição'],
      payloadBruto: linha,
    }
  })
}
