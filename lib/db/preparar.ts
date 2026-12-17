import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { eq, isNull, sql } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { db } from './index'
import { categoria, transacao, transacaoOverride } from './schema'
import { categoriaAutomatica, CATEGORIA_PAGAMENTO_FATURA } from '../regras'

/**
 * corSlot é a posição fixa (1-8) na paleta categórica do design system — nunca
 * a cor crua, pra claro/escuro ficarem consistentes (ver skill de dataviz).
 * O slot é único só DENTRO de cada `tipo`: cada grupo (despesa/receita/neutra)
 * é o contexto de um gráfico categórico próprio, não compete com os outros.
 */
const CATEGORIAS_PADRAO: { nome: string; tipo: 'despesa' | 'receita' | 'neutra'; corSlot: number }[] = [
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

/**
 * Atualização de versão mexe num banco que já tem dado da pessoa: antes de uma
 * migração pendente, guarda uma cópia ao lado (`cofre.db.antes-da-atualizacao`).
 */
function copiarAntesDeMigrar(pasta: string) {
  const [{ n }] = db.all<{ n: number }>(sql`select count(*) as n from sqlite_master where name = '__drizzle_migrations'`)
  if (n === 0) return // banco novo: não há o que perder

  const [{ feitas }] = db.all<{ feitas: number }>(sql`select count(*) as feitas from __drizzle_migrations`)
  const journal = JSON.parse(fs.readFileSync(path.join(pasta, 'meta/_journal.json'), 'utf8'))
  if (feitas >= journal.entries.length) return

  const banco = (process.env.DATABASE_URL ?? 'file:./data/cofre.db').replace(/^file:/, '')
  const copia = `${banco}.antes-da-atualizacao`
  fs.rmSync(copia, { force: true })
  db.run(sql`vacuum into ${copia}`)
}

/**
 * Deixa o banco pronto pra uso: cria as tabelas que faltam e semeia as
 * categorias. Roda a cada subida do servidor (`instrumentation.ts`), porque quem
 * recebe o executável não vai rodar comando nenhum; é seguro repetir.
 */
export async function prepararBanco() {
  const migrationsFolder = process.env.COFRE_MIGRACOES ?? './lib/db/migracoes'
  copiarAntesDeMigrar(migrationsFolder)
  migrate(db, { migrationsFolder })

  const existentes = await db.select().from(categoria)
  const porNome = new Map(existentes.map((c) => [c.nome.toLowerCase(), c]))

  if (existentes.length === 0) {
    // Só semeia num banco novo — depois disso as categorias são do usuário (/categorias)
    // e renomear ou recolorir uma padrão não pode ser desfeito a cada migração.
    for (const padrao of CATEGORIAS_PADRAO) {
      const nova = { id: randomUUID(), ...padrao }
      await db.insert(categoria).values(nova)
      porNome.set(nova.nome.toLowerCase(), { ...nova, ativa: true })
    }
  } else {
    // Backfill: categorias padrão de antes do corSlot existir no schema.
    for (const padrao of CATEGORIAS_PADRAO) {
      const atual = porNome.get(padrao.nome.toLowerCase())
      if (atual && atual.corSlot == null) {
        await db.update(categoria).set({ corSlot: padrao.corSlot }).where(eq(categoria.id, atual.id))
      }
    }
  }

  // Categoria de sistema usada pela regra automática de pagamento de fatura (D21).
  if (!porNome.has(CATEGORIA_PAGAMENTO_FATURA.toLowerCase())) {
    const nova = { id: randomUUID(), nome: CATEGORIA_PAGAMENTO_FATURA, tipo: 'neutra' as const, corSlot: 3 }
    await db.insert(categoria).values(nova)
    porNome.set(nova.nome.toLowerCase(), { ...nova, ativa: true })
  }

  // Só a regra de pagamento de fatura vale pra trás: as regras por palavra-chave
  // agem na importação, pra uma atualização não recategorizar o histórico sozinha.
  const semOverride = await db
    .select({ id: transacao.id, descricao: transacao.descricaoOriginal })
    .from(transacao)
    .leftJoin(transacaoOverride, eq(transacaoOverride.transacaoId, transacao.id))
    .where(isNull(transacaoOverride.transacaoId))
  for (const t of semOverride) {
    const nome = categoriaAutomatica(t.descricao)
    const cat = nome ? porNome.get(nome.toLowerCase()) : null
    if (cat) {
      await db.insert(transacaoOverride).values({ transacaoId: t.id, categoriaId: cat.id, ignorada: false, editadaEm: new Date() })
    }
  }
}
