'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect } from 'react'
import { realcar } from '@/lib/realce'

/**
 * Chegada vinda de outra tela: `?destaque=<id>` rola até aquele pedaço e dá o
 * mesmo realce do atalho entre gráfico e detalhe. Clicar em "quanto saiu" no
 * dashboard tem que terminar com o olho do usuário no número, não no topo de
 * uma página de três telas de altura.
 *
 * Depois de realçar, o parâmetro sai da URL: ele descreve uma chegada, não o
 * estado da tela — recarregar a página não deveria fazer tudo pular de novo.
 */
export default function Destaque({ alvo }: { alvo?: string }) {
  const router = useRouter()
  const caminho = usePathname()
  const parametros = useSearchParams()

  useEffect(() => {
    if (!alvo) return
    // Um quadro depois: o alvo pode ser um bloco que ainda está montando.
    const id = window.requestAnimationFrame(() => realcar(alvo, 'center'))

    const limpa = new URLSearchParams(parametros)
    limpa.delete('destaque')
    const busca = limpa.toString()
    router.replace(busca ? `${caminho}?${busca}` : caminho, { scroll: false })

    return () => window.cancelAnimationFrame(id)
    // Só na chegada: `parametros` muda quando a própria limpeza acontece.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alvo])

  return null
}
