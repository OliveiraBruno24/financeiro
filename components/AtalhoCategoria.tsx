'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/** Precisa bater com a duração da animação `.realce` no globals.css. */
const DURACAO_REALCE_MS = 1600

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
  const temporizador = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(temporizador.current), [])

  function ir(evento: React.MouseEvent) {
    // O título do grupo dobra ao ser clicado; no nome, o clique é só o atalho.
    evento.stopPropagation()
    const elemento = document.getElementById(alvo)
    if (!elemento) return

    // Grupo fechado se abre pra receber quem chegou pelo atalho.
    elemento.dispatchEvent(new CustomEvent('cofre:realce'))

    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    elemento.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: bloco })

    // Tira e recoloca (com um reflow no meio) pra animação reiniciar em cliques seguidos.
    elemento.classList.remove('realce')
    void elemento.offsetWidth
    elemento.classList.add('realce')

    window.clearTimeout(temporizador.current)
    temporizador.current = window.setTimeout(() => elemento.classList.remove('realce'), DURACAO_REALCE_MS)
  }

  return (
    <button type="button" className="atalho-categoria" title={titulo} onClick={ir}>
      {children}
    </button>
  )
}
