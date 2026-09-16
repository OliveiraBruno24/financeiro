import ExcelJS from 'exceljs'

/**
 * Converte a primeira aba de um .xlsx em texto CSV, pra reaproveitar os
 * parsers de CSV já existentes (Nubank conta/cartão) sem duplicar nenhuma
 * lógica de leitura. Célula de data vira texto ISO 'YYYY-MM-DD' (aceito por
 * `parseNubankConta`); o resto vira string direta.
 */
export async function converterXlsxParaCsv(bytes: ArrayBuffer): Promise<string> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(bytes)
  const planilha = workbook.worksheets[0]
  if (!planilha) throw new Error('a planilha xlsx está vazia')

  const linhas: string[] = []
  planilha.eachRow({ includeEmpty: false }, (linha) => {
    const valores = (linha.values as ExcelJS.CellValue[]).slice(1).map(celulaParaTexto)
    linhas.push(valores.map(escaparCsv).join(','))
  })
  return linhas.join('\n')
}

function celulaParaTexto(valor: ExcelJS.CellValue): string {
  if (valor == null) return ''
  if (valor instanceof Date) return valor.toISOString().slice(0, 10)
  if (typeof valor === 'object') {
    if ('text' in valor) return String(valor.text ?? '')
    if ('result' in valor) return String(valor.result ?? '')
    return ''
  }
  return String(valor)
}

function escaparCsv(campo: string): string {
  return /[",\n]/.test(campo) ? `"${campo.replace(/"/g, '""')}"` : campo
}
