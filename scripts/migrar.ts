import { config } from 'dotenv'
config({ path: '.env.local' })

import { eq, isNull } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import { db } from '../lib/db'
import { categoria, transacao, transacaoOverride } from '../lib/db/schema'
import { categoriaAutomatica, CATEGORIA_PAGAMENTO_FATURA } from '../lib/regras'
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
  { nome: 'Compras da casa', tipo: 'despesa', corSlot: 7 },
  { nome: 'Investimento', tipo: 'neutra', corSlot: 1 },
  { nome: 'Transferência entre contas', tipo: 'neutra', corSlot: 2 },
  { nome: CATEGORIA_PAGAMENTO_FATURA, tipo: 'neutra', corSlot: 3 },
  { nome: 'Salário', tipo: 'receita', corSlot: 1 },
  { nome: 'Outras receitas', tipo: 'receita', corSlot: 2 },
]

async function main() {
  console.log('Rodando migrações...')
  migrate(db, { migrationsFolder: './lib/db/migracoes' })

  const existentes = await db.select().from(categoria)
  const porNome = new Map(existentes.map((c) => [c.nome.toLowerCase(), c]))

  if (existentes.length === 0) {
    // Só semeia num banco novo — depois disso as categorias são do usuário (/categorias)
    // e renomear ou recolorir uma padrão não pode ser desfeito a cada migração.
    for (const padrao of CATEGORIAS_PADRAO) {
      console.log(`Criando categoria "${padrao.nome}"...`)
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
    console.log(`Criando categoria "${CATEGORIA_PAGAMENTO_FATURA}"...`)
    const nova = { id: randomUUID(), nome: CATEGORIA_PAGAMENTO_FATURA, tipo: 'neutra' as const, corSlot: 3 }
    await db.insert(categoria).values(nova)
    porNome.set(nova.nome.toLowerCase(), { ...nova, ativa: true })
  }

  // Aplica as regras automáticas em transações que ainda não têm nenhuma edição humana.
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

  console.log('Banco pronto em', process.env.DATABASE_URL)
}

main()
