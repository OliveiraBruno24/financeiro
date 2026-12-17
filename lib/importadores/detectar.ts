/** Funções puras — usadas no servidor e na tela de importação (client). */

export type TipoArquivo = 'conta' | 'cartao'
/** Qual parser sabe ler o arquivo. */
export type FormatoId = 'nubank-conta' | 'nubank-cartao' | 'bb-cartao'

const FORMATOS: { id: FormatoId; tipo: TipoArquivo; nome: string; instituicao: string; colunas: string[] }[] = [
  { id: 'nubank-conta', tipo: 'conta', nome: 'Extrato de conta Nubank', instituicao: 'Nubank', colunas: ['data', 'valor', 'identificador', 'descrição'] },
  { id: 'nubank-cartao', tipo: 'cartao', nome: 'Fatura de cartão Nubank', instituicao: 'Nubank', colunas: ['date', 'title', 'amount'] },
]

/**
 * Diz qual formato é o arquivo. CSV/xlsx são reconhecidos pelas colunas do
 * cabeçalho; o TXT do Banco do Brasil não tem colunas, então é reconhecido pelo
 * texto do relatório (ver `ehFaturaBancoDoBrasil`).
 */
export function detectarFormato(texto: string) {
  if (/banco do brasil/i.test(texto.slice(0, 2000)) && /fatura do cart/i.test(texto.slice(0, 2000))) {
    return { id: 'bb-cartao' as FormatoId, tipo: 'cartao' as TipoArquivo, nome: 'Fatura de cartão Banco do Brasil (TXT)', instituicao: 'Banco do Brasil', colunas: [] }
  }
  const cabecalho = texto.replace(/^﻿/, '').split(/\r?\n/, 1)[0] ?? ''
  const colunas = cabecalho.split(',').map((c) => c.trim().replace(/^"|"$/g, '').toLowerCase())
  return (
    FORMATOS.find((f) => f.colunas.length === colunas.length && f.colunas.every((c, i) => colunas[i] === c)) ?? null
  )
}

export const ROTULO_TIPO_ARQUIVO: Record<TipoArquivo, string> = {
  conta: 'extrato de conta',
  cartao: 'fatura de cartão de crédito',
}

/** O Nubank nomeia a fatura com a data de vencimento: "Nubank_2026-10-11.csv". */
export function vencimentoDoNomeArquivo(nome: string): string | null {
  return nome.match(/(\d{4}-\d{2}-\d{2})/)?.[1] ?? null
}
