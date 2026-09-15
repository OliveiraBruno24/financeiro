import { pluggy } from '@/lib/pluggy'
import { listarItens, marcarEvento } from '@/lib/store'

/**
 * Sincronização agendada (RN-110): rode isto a cada 3 horas.
 *
 * Por que 3 horas e não 15 minutos: o Open Finance limita a 240 leituras de
 * transações recentes por mês, por CPF + instituição. 8 sincronizações por dia
 * é exatamente o teto. Mais que isso derruba a atualização até o mês virar.
 *
 * Só chama `updateItem` se o item NÃO tiver `nextAutoSyncAt` — quando a Pluggy
 * já sincroniza sozinha, forçar é desperdiçar limite.
 *
 * Na Vercel: vercel.json -> { "crons": [{ "path": "/api/sync", "schedule": "0 */3 * * *" }] }
 */
export async function GET(req: Request) {
  const url = new URL(req.url)
  const auth = req.headers.get('authorization')
  const segredo = process.env.CRON_SECRET
  if (segredo && auth !== `Bearer ${segredo}` && url.searchParams.get('k') !== segredo) {
    return new Response('não autorizado', { status: 401 })
  }

  const resultados = []

  for (const salvo of await listarItens()) {
    try {
      const item = await pluggy().fetchItem(salvo.itemId)

      if (item.nextAutoSyncAt) {
        resultados.push({
          item: salvo.itemId,
          banco: salvo.conectorNome,
          acao: 'pulado',
          motivo: `sync automático já agendado para ${item.nextAutoSyncAt}`,
        })
        continue
      }

      if (item.status === 'UPDATING') {
        resultados.push({ item: salvo.itemId, acao: 'pulado', motivo: 'já está atualizando' })
        continue
      }

      await pluggy().updateItem(salvo.itemId)
      await marcarEvento(salvo.itemId, 'SYNC_SOLICITADO')
      resultados.push({ item: salvo.itemId, banco: salvo.conectorNome, acao: 'sync solicitado' })
    } catch (erro) {
      resultados.push({ item: salvo.itemId, acao: 'erro', erro: String(erro) })
    }
  }

  return Response.json({ em: new Date().toISOString(), resultados })
}
