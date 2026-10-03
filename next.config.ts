import { networkInterfaces } from 'node:os'
import type { NextConfig } from 'next'
import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare'

/**
 * Endereços IPv4 desta máquina na rede local. Em desenvolvimento o Next recusa
 * requisição cuja Origin não seja a que ele subiu (localhost), então acessar de
 * outro PC da mesma rede exige listar o IP aqui. Lido do sistema em vez de fixo:
 * IP de rede doméstica muda, e um valor chumbado quebraria em silêncio.
 */
function enderecosLocais(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => i!.address)
}

const nextConfig: NextConfig = {
  allowedDevOrigins: enderecosLocais(),
}

export default nextConfig

// Só em `next dev`: expõe os bindings do wrangler.jsonc (o D1) com um banco emulado local.
// No build não: cada worker do Next subiria um workerd e eles derrubam uns aos outros.
if (process.env.NODE_ENV === 'development') initOpenNextCloudflareForDev()
