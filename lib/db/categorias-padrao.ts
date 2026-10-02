import { CATEGORIA_PAGAMENTO_FATURA } from '@/lib/regras'

/**
 * corSlot é a posição fixa (1-8) na paleta categórica do design system — nunca
 * a cor crua, pra claro/escuro ficarem consistentes (ver skill de dataviz).
 * O slot é único só DENTRO de cada `tipo`: cada grupo (despesa/receita/neutra)
 * é o contexto de um gráfico categórico próprio, não compete com os outros.
 */
export const CATEGORIAS_PADRAO: { nome: string; tipo: 'despesa' | 'receita' | 'neutra'; corSlot: number }[] = [
  { nome: 'Alimentação', tipo: 'despesa', corSlot: 1 },
  { nome: 'Transporte', tipo: 'despesa', corSlot: 2 },
  { nome: 'Moradia', tipo: 'despesa', corSlot: 3 },
  { nome: 'Contas e utilidades', tipo: 'despesa', corSlot: 4 },
  { nome: 'Saúde', tipo: 'despesa', corSlot: 5 },
  { nome: 'Lazer', tipo: 'despesa', corSlot: 6 },
  { nome: 'Compras da casa', tipo: 'despesa', corSlot: 7 },
  { nome: 'Investimento', tipo: 'neutra', corSlot: 1 },
  { nome: 'Transferência entre contas', tipo: 'neutra', corSlot: 2 },
  { nome: CATEGORIA_PAGAMENTO_FATURA, tipo: 'neutra', corSlot: 3 },
  { nome: 'Salário', tipo: 'receita', corSlot: 1 },
  { nome: 'Outras receitas', tipo: 'receita', corSlot: 2 },
]

