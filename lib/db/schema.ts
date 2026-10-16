import { sqliteTable, text, integer, primaryKey, uniqueIndex } from 'drizzle-orm/sqlite-core'

/**
 * Dinheiro sempre em centavos (RN-120). Datas de calendário como texto ISO
 * 'YYYY-MM-DD' — são competência, não instante, então não precisam de fuso.
 */

export const conta = sqliteTable('conta', {
  id: text('id').primaryKey(),
  nome: text('nome').notNull(),
  instituicao: text('instituicao').notNull(),
  /** 'dinheiro' = carteira de dinheiro físico, alimentada só por lançamento manual (D16). */
  tipo: text('tipo', { enum: ['corrente', 'cartao_credito', 'poupanca', 'dinheiro'] }).notNull(),
  /**
   * Saldo de referência manual e editável (CAP-1, disponibilidade real). Conta
   * sem saldo informado (`saldoManualData` nulo) segue funcionando exatamente
   * como antes — não entra no agregado de "disponível".
   */
  saldoManualCentavos: integer('saldo_manual_centavos'),
  /** 'YYYY-MM-DD' — data do snapshot do saldo informado acima. */
  saldoManualData: text('saldo_manual_data'),
  criadaEm: integer('criada_em', { mode: 'timestamp' }).notNull(),
})

export const importacao = sqliteTable('importacao', {
  id: text('id').primaryKey(),
  contaId: text('conta_id').notNull().references(() => conta.id),
  nomeArquivo: text('nome_arquivo').notNull(),
  linhasNovas: integer('linhas_novas').notNull(),
  linhasDuplicadas: integer('linhas_duplicadas').notNull(),
  importadaEm: integer('importada_em', { mode: 'timestamp' }).notNull(),
})

/**
 * Fatura de cartão de crédito (D20). Agrupa as compras que são pagas juntas no
 * `vencimento` — é nessa data que o dinheiro sai do caixa, não na data da compra.
 */
export const fatura = sqliteTable(
  'fatura',
  {
    id: text('id').primaryKey(),
    contaId: text('conta_id').notNull().references(() => conta.id),
    /** 'YYYY-MM-DD' — o mês do vencimento é o mês em que a fatura entra como despesa de caixa. */
    vencimento: text('vencimento').notNull(),
    criadaEm: integer('criada_em', { mode: 'timestamp' }).notNull(),
  },
  (t) => ({ unica: uniqueIndex('fatura_conta_vencimento').on(t.contaId, t.vencimento) })
)

/**
 * Camada bruta. Linhas de `origem = 'importacao'` só são escritas pelo upload de
 * CSV e nunca editadas à mão (RN-030). Linhas `origem = 'manual'` são lançamentos
 * de dinheiro físico (D16): cada uma tem sua própria `importacao` como trilha de
 * auditoria e é a única que pode ser excluída pela tela.
 */
export const transacao = sqliteTable('transacao', {
  id: text('id').primaryKey(),
  contaId: text('conta_id').notNull().references(() => conta.id),
  importacaoId: text('importacao_id').notNull().references(() => importacao.id),
  identificadorExterno: text('identificador_externo').notNull(),
  data: text('data').notNull(),
  valorCentavos: integer('valor_centavos').notNull(),
  descricaoOriginal: text('descricao_original').notNull(),
  payloadBruto: text('payload_bruto').notNull(),
  origem: text('origem', { enum: ['importacao', 'manual'] }).notNull().default('importacao'),
  /**
   * Só compras de cartão de crédito: a fatura em que a compra será paga (D20).
   * `data` continua sendo a data real da compra.
   */
  faturaId: text('fatura_id').references(() => fatura.id),
  criadaEm: integer('criada_em', { mode: 'timestamp' }).notNull(),
})

export const categoria = sqliteTable('categoria', {
  id: text('id').primaryKey(),
  nome: text('nome').notNull(),
  tipo: text('tipo', { enum: ['despesa', 'receita', 'neutra'] }).notNull(),
  /** Índice fixo (1-8) na paleta categórica — nunca a cor crua, pra manter claro/escuro consistentes. */
  corSlot: integer('cor_slot'),
  /**
   * "Excluir" categoria = desativar (D17). Some das listas de escolha, mas as
   * transações que já usam a categoria continuam com ela.
   */
  ativa: integer('ativa', { mode: 'boolean' }).notNull().default(true),
})

/**
 * Limite de gasto por categoria e por mês (D18). Vale a partir de `mes` até o
 * próximo registro da mesma categoria — assim não precisa redigitar todo mês,
 * mas o consumo é sempre contado só dentro do mês. `limiteCentavos` nulo =
 * "sem limite a partir deste mês".
 */
export const orcamentoMensal = sqliteTable(
  'orcamento_mensal',
  {
    categoriaId: text('categoria_id').notNull().references(() => categoria.id),
    /** 'YYYY-MM' */
    mes: text('mes').notNull(),
    limiteCentavos: integer('limite_centavos'),
  },
  (t) => ({ pk: primaryKey({ columns: [t.categoriaId, t.mes] }) })
)

/** Camada humana — nunca sobrescrita por uma reimportação (RN-031). */
export const transacaoOverride = sqliteTable('transacao_override', {
  transacaoId: text('transacao_id').primaryKey().references(() => transacao.id),
  categoriaId: text('categoria_id').references(() => categoria.id),
  ignorada: integer('ignorada', { mode: 'boolean' }).notNull().default(false),
  observacao: text('observacao'),
  editadaEm: integer('editada_em', { mode: 'timestamp' }).notNull(),
})

/**
 * Despesa recorrente: "esta transação se repete nestes meses" (D24). Descrição,
 * valor e conta são lidos da transação de origem; a categoria é de cada mês
 * (D31), pra recategorizar valer só dali pra frente.
 *
 * O que vira previsão NÃO é transação: nada é escrito em `transacao`, porque o
 * dinheiro ainda não se moveu. Some do saldo, do balanço e do orçamento, e
 * aparece só como compromisso esperado do mês.
 */
export const transacaoRecorrencia = sqliteTable(
  'transacao_recorrencia',
  {
    transacaoId: text('transacao_id').notNull().references(() => transacao.id),
    /** 'YYYY-MM' — mês em que a despesa é esperada de novo. */
    mes: text('mes').notNull(),
    /**
     * Categoria da previsão NESTE mês (D31). Gravada quando o mês é marcado e
     * reescrita só pra frente quando a categoria muda — assim recategorizar em
     * novembro não mexe em outubro. Nulo (linha anterior a esta coluna) = a da
     * transação de origem.
     */
    categoriaId: text('categoria_id').references(() => categoria.id),
  },
  (t) => ({ pk: primaryKey({ columns: [t.transacaoId, t.mes] }) })
)

/**
 * Mês fechado pelo usuário (D26). Sai das abas da tela principal, mas continua
 * consultável em `/historico`, de onde pode voltar. É só a marca de fechamento:
 * nenhuma transação é alterada, movida ou apagada por finalizar um mês.
 */
export const mesFinalizado = sqliteTable('mes_finalizado', {
  /** 'YYYY-MM' */
  mes: text('mes').primaryKey(),
  finalizadoEm: integer('finalizado_em', { mode: 'timestamp' }).notNull(),
})
