import { pluggy, webhookUrl } from '@/lib/pluggy'

/**
 * Gera o connectToken que o navegador usa para abrir o widget da Pluggy.
 *
 * Três correções em relação ao exemplo da documentação:
 *
 * 1. A assinatura real do SDK é `createConnectToken(itemId?, options?)`.
 *    O primeiro argumento é uma STRING de itemId, não um objeto. Passar
 *    `createConnectToken({ clientUserId })` manda o objeto no lugar do itemId
 *    e o clientUserId é silenciosamente ignorado.
 *
 * 2. `avoidDuplicates: true` — evita criar um item novo para um banco que a
 *    pessoa já conectou. Item duplicado consome em dobro o limite mensal do
 *    Open Finance (RN-014).
 *
 * 3. `webhookUrl` é passado aqui, então todo item criado por este token já
 *    nasce notificando a aplicação — sem precisar registrar webhook à parte.
 *
 * Passe `itemId` no corpo para ATUALIZAR uma conexão existente (renovar
 * consentimento, corrigir credencial) em vez de criar outra (RN-014).
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const { clientUserId, itemId } = body as { clientUserId?: string; itemId?: string }

    const { accessToken } = await pluggy().createConnectToken(itemId, {
      clientUserId,
      webhookUrl: webhookUrl(),
      avoidDuplicates: true,
    })

    return Response.json({ accessToken })
  } catch (erro) {
    console.error('[connect-token] falhou:', erro)
    return Response.json({ error: 'Não foi possível gerar o token de conexão' }, { status: 500 })
  }
}

/**
 * O componente do exemplo da documentação faz `fetch('/api/connect-token')`,
 * que é um GET — e a rota do exemplo só exporta POST, o que dá 405.
 * Manter o GET aqui evita essa armadilha.
 */
export async function GET() {
  return POST(new Request('http://local/connect-token', { method: 'POST', body: '{}' }))
}
