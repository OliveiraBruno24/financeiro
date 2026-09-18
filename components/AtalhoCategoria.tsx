'use client'

import type { ReactNode } from 'react'
import { realcar } from '@/lib/realce'

type Props = {
  /** id do elemento pra onde rolar. */
  alvo: string
  /** Texto do title/aria — o rótulo visível é só o nome da categoria. */
  titulo: string
  /** Alvo curto (linha do gráfico) fica melhor centralizado; bloco alto, no topo. */
  bloco?: ScrollLogicalPosition
  children: ReactNode
}

/**
 * Leva o nome da categoria ao seu par na outra seção (gráfico ↔ detalhe) e dá um
 * realce que some sozinho — a lista é longa e achar a mesma categoria duas vezes
 * na rolagem é o trabalho chato que este atalho evita.
 */
export default function AtalhoCategoria({ alvo, titulo, bloco = 'start', children }: Props) {
  function ir(evento: React.MouseEvent) {
    // O título do grupo dobra ao ser clicado; no nome, o clique é só o atalho.
    evento.stopPropagation()
    realcar(alvo, bloco)
  }

  return (
    <button type="button" className="atalho-categoria" title={titulo} onClick={ir}>
      {children}
    </button>
  )
}
