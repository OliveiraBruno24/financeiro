import { config } from 'dotenv'
config({ path: '.env.local' })

import { eq } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { db } from '../lib/db'
import { categoria } from '../lib/db/schema'
import { randomUUID } from 'node:crypto'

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
  { nome: 'Compras', tipo: 'despesa', corSlot: 7 },
  { nome: 'Investimento', tipo: 'neutra', corSlot: 1 },
  { nome: 'Transferência entre contas', tipo: 'neutra', corSlot: 2 },
  { nome: 'Salário', tipo: 'receita', corSlot: 1 },
  { nome: 'Outras receitas', tipo: 'receita', corSlot: 2 },
]

async function main() {
  console.log('Rodando migrações...')
  migrate(db, { migrationsFolder: './lib/db/migracoes' })

  const existentes = await db.select().from(categoria)
  const porNome = new Map(existentes.map((c) => [c.nome, c]))

  for (const padrao of CATEGORIAS_PADRAO) {
    const atual = porNome.get(padrao.nome)
    if (!atual) {
      console.log(`Criando categoria "${padrao.nome}"...`)
      await db.insert(categoria).values({ id: randomUUID(), ...padrao })
    } else if (atual.corSlot !== padrao.corSlot) {
      // Backfill: categoria já existia de antes do corSlot existir no schema.
      await db.update(categoria).set({ corSlot: padrao.corSlot }).where(eq(categoria.id, atual.id))
    }
  }

  console.log('Banco pronto em', process.env.DATABASE_URL)
}

main()
