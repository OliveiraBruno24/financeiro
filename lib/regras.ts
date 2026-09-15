/**
 * Categorização automática mínima (D21): só o que é certeza e evita contar
 * dinheiro em dobro. O usuário pode trocar depois, como qualquer categoria.
 */
export const CATEGORIA_PAGAMENTO_FATURA = 'Pagamento de fatura'

const REGRAS: { padrao: RegExp; categoria: string }[] = [
  // Débito na conta que paga a fatura — a despesa real já entra pela própria fatura.
  { padrao: /^pagamento de fatura/i, categoria: CATEGORIA_PAGAMENTO_FATURA },
  // Linha de pagamento dentro do CSV do cartão.
  { padrao: /^pagamento recebido/i, categoria: CATEGORIA_PAGAMENTO_FATURA },
]

export function categoriaAutomatica(descricao: string): string | null {
  return REGRAS.find((r) => r.padrao.test(descricao.trim()))?.categoria ?? null
}
