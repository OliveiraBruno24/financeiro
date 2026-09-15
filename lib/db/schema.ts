import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core'

/**
 * Dinheiro sempre em centavos (RN-120). Datas de calendário como texto ISO
 * 'YYYY-MM-DD' — são competência, não instante, então não precisam de fuso.
 */

export const conta = sqliteTable('conta', {
  id: text('id').primaryKey(),
  nome: text('nome').notNull(),
  instituicao: text('instituicao').notNull(),
  tipo: text('tipo', { enum: ['corrente', 'cartao_credito', 'poupanca'] }).notNull(),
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

/** Camada bruta — só escrita pela importação de CSV. Nunca editada à mão (RN-030). */
export const transacao = sqliteTable('transacao', {
  id: text('id').primaryKey(),
  contaId: text('conta_id').notNull().references(() => conta.id),
  importacaoId: text('importacao_id').notNull().references(() => importacao.id),
  identificadorExterno: text('identificador_externo').notNull(),
  data: text('data').notNull(),
  valorCentavos: integer('valor_centavos').notNull(),
  descricaoOriginal: text('descricao_original').notNull(),
  payloadBruto: text('payload_bruto').notNull(),
  criadaEm: integer('criada_em', { mode: 'timestamp' }).notNull(),
})

export const categoria = sqliteTable('categoria', {
  id: text('id').primaryKey(),
  nome: text('nome').notNull(),
  tipo: text('tipo', { enum: ['despesa', 'receita', 'neutra'] }).notNull(),
  cor: text('cor').notNull(),
})

/** Camada humana — nunca sobrescrita por uma reimportação (RN-031). */
export const transacaoOverride = sqliteTable('transacao_override', {
  transacaoId: text('transacao_id').primaryKey().references(() => transacao.id),
  categoriaId: text('categoria_id').references(() => categoria.id),
  ignorada: integer('ignorada', { mode: 'boolean' }).notNull().default(false),
  observacao: text('observacao'),
  editadaEm: integer('editada_em', { mode: 'timestamp' }).notNull(),
})
