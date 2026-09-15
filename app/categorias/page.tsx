import Link from 'next/link'
import { asc, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { categoria, transacaoOverride } from '@/lib/db/schema'
import GerenciarCategorias from '@/components/GerenciarCategorias'

export const dynamic = 'force-dynamic'

export default async function Categorias() {
  const categorias = await db
    .select({
      id: categoria.id,
      nome: categoria.nome,
      tipo: categoria.tipo,
      corSlot: categoria.corSlot,
      ativa: categoria.ativa,
      usos: sql<number>`count(${transacaoOverride.transacaoId})`,
    })
    .from(categoria)
    .leftJoin(transacaoOverride, eq(transacaoOverride.categoriaId, categoria.id))
    .groupBy(categoria.id)
    .orderBy(asc(categoria.nome))

  return (
    <main>
      <p>
        <Link href="/">← Dashboard</Link>
      </p>
      <h1>Categorias</h1>
      <p className="sub">
        Criar, editar e desativar. Desativar não apaga nada: o histórico continua com a categoria.
      </p>
      <GerenciarCategorias categorias={categorias} />
    </main>
  )
}
