import { pluggy } from '@/lib/pluggy'
import { listarItens, salvarItem } from '@/lib/store'

/**
 * Guarda o itemId depois que o widget conclui a conexão.
 *
 * A API da Pluggy NÃO tem endpoint para listar todos os seus itens: quem
 * guarda os itemIds é a aplicação. Sem isto, uma conexão feita pelo widget
 * fica inalcançável e é preciso reconectar o banco.
 */
export async function POST(req: Request) {
  const { itemId, pessoa } = (await req.json()) as { itemId?: string; pessoa?: string }
  if (!itemId) return Response.json({ error: 'itemId é obrigatório' }, { status: 400 })

  const item = await pluggy().fetchItem(itemId)

  await salvarItem({
    itemId: item.id,
    conectorNome: item.connector.name,
    pessoa: pessoa ?? 'bruno',
    criadoEm: new Date().toISOString(),
    ultimoStatus: item.status,
  })

  return Response.json({ ok: true, itemId: item.id, banco: item.connector.name, status: item.status })
}

export async function GET() {
  return Response.json(await listarItens())
}
