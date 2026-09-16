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
    // Normalmente "DD/MM/AAAA"; se vier de uma célula de data de um .xlsx
    // convertido, já chega em ISO — os dois formatos são aceitos.
    const dataBruta = linha['Data']
    const data = /^\d{4}-\d{2}-\d{2}$/.test(dataBruta)
      ? dataBruta
      : (() => {
          const [dia, mes, ano] = dataBruta.split('/')
          return `${ano}-${mes}-${dia}`
        })()
    return {
      data,
      valorCentavos: Math.round(Number(linha['Valor']) * 100),
      identificadorExterno: linha['Identificador'],
      descricaoOriginal: linha['Descrição'],
      payloadBruto: linha,
    }
  })
}
