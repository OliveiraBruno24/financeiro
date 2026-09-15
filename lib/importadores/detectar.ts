/** Funções puras — usadas no servidor e na tela de importação (client). */

export type TipoArquivo = 'conta' | 'cartao'

const FORMATOS: { tipo: TipoArquivo; nome: string; colunas: string[] }[] = [
  { tipo: 'conta', nome: 'Extrato de conta Nubank', colunas: ['data', 'valor', 'identificador', 'descrição'] },
  { tipo: 'cartao', nome: 'Fatura de cartão Nubank', colunas: ['date', 'title', 'amount'] },
]

/** Olha só o cabeçalho do CSV pra dizer se é extrato de conta ou fatura de cartão. */
export function detectarFormato(csvTexto: string) {
  const cabecalho = csvTexto.replace(/^﻿/, '').split(/\r?\n/, 1)[0] ?? ''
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
