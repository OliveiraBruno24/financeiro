import { PluggyClient } from 'pluggy-sdk'

/**
 * Cliente único da Pluggy.
 *
 * Por que singleton: cada `new PluggyClient(...)` faz um POST /auth para pegar
 * uma apiKey nova, e ela vale 2 horas. Criar um cliente por request é queimar
 * chamada de autenticação à toa. O SDK já renova a apiKey sozinho quando expira.
 *
 * RN-131: clientId e clientSecret só existem no servidor. Este arquivo nunca
 * pode ser importado por um componente de cliente.
 */

let client: PluggyClient | null = null

export function pluggy(): PluggyClient {
  if (client) return client

  const clientId = process.env.PLUGGY_CLIENT_ID
  const clientSecret = process.env.PLUGGY_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new Error(
      'PLUGGY_CLIENT_ID e PLUGGY_CLIENT_SECRET não estão definidos. ' +
        'Copie .env.example para .env.local e preencha com as credenciais do meu.pluggy.ai.'
    )
  }

  client = new PluggyClient({ clientId, clientSecret })
  return client
}

/** URL que a Pluggy vai chamar nos eventos. Precisa ser https. */
export function webhookUrl(): string | undefined {
  const base = process.env.APP_URL
  const secret = process.env.WEBHOOK_SECRET
  if (!base || !secret || !base.startsWith('https://')) return undefined
  return `${base}/api/webhooks/pluggy?k=${secret}`
}
