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

/**
 * Palpite por palavra-chave, só pra linha nova e só quando nada mais sabe a
 * categoria (nem a recorrência, nem uma correção anterior da pessoa). Erra de
 * vez em quando — e a correção é lembrada (`lib/classificacao.ts`).
 * A ordem importa: a primeira que casar ganha ("uber eats" antes de "uber").
 */
const PALAVRAS: { categoria: string; sinal?: 'saida' | 'entrada'; padrao: RegExp }[] = [
  { categoria: 'Investimento', padrao: /aplicacao rdb|resgate rdb|^aplicacao\b|^resgate\b|tesouro direto|\bcdb\b/ },
  { categoria: 'Transferência entre contas', sinal: 'saida', padrao: /\bsaque\b/ },
  { categoria: 'Salário', sinal: 'entrada', padrao: /\bsalario\b|folha de pagamento|\bproventos\b/ },
  {
    categoria: 'Alimentação',
    sinal: 'saida',
    padrao:
      /ifood|uber ?\*? ?eats|\brappi\b|supermercado|\bmercado\b(?! ?(pago|livre))|mercadinho|atacad|\bassai\b|carrefour|zaffari|pao de acucar|padaria|panificadora|restaurante|lanchonete|pizzaria|burger|mc ?donald|acougue|hortifruti|cafeteria/,
  },
  {
    categoria: 'Transporte',
    sinal: 'saida',
    padrao: /\buber\b|\b99 ?(app|pop|taxi|tecnologia)|\bcabify\b|\bposto\b|combustivel|\bshell\b|ipiranga|estacionamento|pedagio|sem parar|\bmetro\b|bilhete unico/,
  },
  { categoria: 'Moradia', sinal: 'saida', padrao: /aluguel|condominio|imobiliaria|\biptu\b/ },
  {
    categoria: 'Contas e utilidades',
    sinal: 'saida',
    padrao: /\bvivo\b|\bclaro\b|\btim\b|energia|\benel\b|\bcpfl\b|cemig|\bceee\b|sabesp|corsan|\bdmae\b|internet|telefonica|\bcopel\b/,
  },
  {
    categoria: 'Saúde',
    sinal: 'saida',
    padrao: /farmacia|drogaria|drogasil|droga ?raia|panvel|pague menos|hospital|clinica|laboratorio|unimed|dentista|odonto/,
  },
  {
    categoria: 'Lazer',
    sinal: 'saida',
    padrao: /netflix|spotify|cinema|disney|prime video|\bhbo\b|youtube|\bsteam\b|ingresso|playstation|\bxbox\b/,
  },
]

export function categoriaPorPalavra(descricao: string, valorCentavos: number): string | null {
  const texto = descricao.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
  const sinal = valorCentavos < 0 ? 'saida' : 'entrada'
  return PALAVRAS.find((r) => (!r.sinal || r.sinal === sinal) && r.padrao.test(texto))?.categoria ?? null
}
