import { after } from 'next/server'
import { pluggy } from '@/lib/pluggy'
import { marcarEvento } from '@/lib/store'

/**
 * Receptor de webhooks da Pluggy.
 *
 * Duas regras que o exemplo da documentação deixa passar:
 *
 * 1. "Retorne 2XX em até 5 segundos" é incompatível com `await handleItemUpdated()`
 *    antes do return — buscar contas e transações demora mais que isso. Aqui a
 *    resposta sai na hora e o processamento roda depois, com `after()` do Next 15.
 *
 * 2. RN-133: a Pluggy não assina o webhook. Então o corpo é tratado apenas como
 *    GATILHO — nenhum dado dele é gravado. Os dados verdadeiros são sempre
 *    buscados na API autenticada. A proteção da rota é um segredo na URL.
 */

type EventoPluggy = {
  event: string
  eventId: string
  itemId?: string
  clientUserId?: string
  triggeredBy?: 'USER' | 'CLIENT' | 'SYNC' | 'INTERNAL'
  transactionIds?: string[]
  error?: unknown
}

// Descarta reentrega duplicada. Na Fase 1 isto vira uma tabela.
const eventosVistos = new Set<string>()

export async function POST(req: Request) {
  const url = new URL(req.url)
  if (url.searchParams.get('k') !== process.env.WEBHOOK_SECRET) {
    return new Response('não autorizado', { status: 401 })
  }

  const evento = (await req.json()) as EventoPluggy

  if (evento.eventId && eventosVistos.has(evento.eventId)) {
    return Response.json({ received: true, duplicado: true })
  }
  if (evento.eventId) eventosVistos.add(evento.eventId)

  after(() => processar(evento))

  // Resposta imediata. O trabalho pesado acontece depois.
  return Response.json({ received: true })
}

async function processar(evento: EventoPluggy) {
  console.log('[webhook]', evento.event, evento.itemId ?? '', evento.triggeredBy ?? '')

  if (!evento.itemId) return

  switch (evento.event) {
    case 'item/created':
    case 'item/updated':
    case 'item/login_succeeded': {
      // Busca o estado real na API — nunca confia no corpo do webhook.
      const item = await pluggy().fetchItem(evento.itemId)
      await marcarEvento(item.id, item.status)

      if (item.status === 'UPDATED') {
        // TODO Fase 1: chamar a ingestão (doc 05, fluxo 2).
        console.log('[webhook] item pronto para ingestão:', item.id)
      }
      break
    }

    case 'item/error': {
      const item = await pluggy().fetchItem(evento.itemId)
      await marcarEvento(item.id, `ERRO: ${item.status}`)
      console.error('[webhook] item com erro:', item.id, item.statusDetail)
      break
    }

    case 'item/waiting_user_input':
    case 'item/waiting_user_action':
      await marcarEvento(evento.itemId, 'AGUARDANDO_USUARIO')
      console.warn('[webhook] item precisa de ação do usuário (MFA ou reautorização):', evento.itemId)
      break

    case 'transactions/created':
    case 'transactions/updated':
    case 'transactions/deleted':
      console.log('[webhook] transações alteradas:', evento.transactionIds?.length ?? 0)
      // TODO Fase 1: ingestão incremental por cursor.
      break

    default:
      console.log('[webhook] evento não tratado:', evento.event)
  }
}
