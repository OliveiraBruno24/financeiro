import { getCloudflareContext } from '@opennextjs/cloudflare'

/**
 * Importação de demonstração ligada? Vem de `vars.IMPORTACAO_MOCK` no wrangler.jsonc.
 * Desligar (remover a variável) devolve o parser real, sem mexer em mais nada.
 */
export async function importacaoEmMock(): Promise<boolean> {
  const { env } = await getCloudflareContext({ async: true })
  return env.IMPORTACAO_MOCK === '1'
}
