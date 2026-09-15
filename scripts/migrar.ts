import { config } from 'dotenv'
config({ path: '.env.local' })

import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { db } from '../lib/db'
import { categoria } from '../lib/db/schema'
import { randomUUID } from 'node:crypto'

const CATEGORIAS_PADRAO: { nome: string; tipo: 'despesa' | 'receita' | 'neutra'; cor: string }[] = [
  { nome: 'Alimentação', tipo: 'despesa', cor: '#f97316' },
  { nome: 'Transporte', tipo: 'despesa', cor: '#3b82f6' },
  { nome: 'Moradia', tipo: 'despesa', cor: '#8b5cf6' },
  { nome: 'Contas e utilidades', tipo: 'despesa', cor: '#ef4444' },
  { nome: 'Saúde', tipo: 'despesa', cor: '#22c55e' },
  { nome: 'Lazer', tipo: 'despesa', cor: '#ec4899' },
  { nome: 'Compras', tipo: 'despesa', cor: '#eab308' },
  { nome: 'Investimento', tipo: 'neutra', cor: '#14b8a6' },
  { nome: 'Transferência entre contas', tipo: 'neutra', cor: '#94a3b8' },
  { nome: 'Salário', tipo: 'receita', cor: '#16a34a' },
  { nome: 'Outras receitas', tipo: 'receita', cor: '#65a30d' },
]

async function main() {
  console.log('Rodando migrações...')
  migrate(db, { migrationsFolder: './lib/db/migracoes' })

  const existentes = await db.select().from(categoria)
  if (existentes.length === 0) {
    console.log('Semeando categorias padrão...')
    await db.insert(categoria).values(CATEGORIAS_PADRAO.map((c) => ({ id: randomUUID(), ...c })))
  }

  console.log('Banco pronto em', process.env.DATABASE_URL)
}

main()
