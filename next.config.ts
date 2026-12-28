import { networkInterfaces } from 'node:os'
import type { NextConfig } from 'next'
import pacote from './package.json'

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
  // Versão do app, enviada junto com a medição de uso (lib/analytics.ts).
  env: { NEXT_PUBLIC_COFRE_VERSAO: pacote.version },
  // Só no empacotamento do executável (scripts/empacotar.mjs).
  ...(process.env.COFRE_PACOTE
    ? { output: 'standalone' as const, distDir: '.next-pacote', outputFileTracingRoot: process.cwd() }
    : {}),
}

export default nextConfig
