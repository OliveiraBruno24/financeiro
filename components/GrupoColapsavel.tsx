'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

type Props = {
  id: string
  /** Conteúdo do cabeçalho: ponto da cor, nome (atalho) e total. */
  titulo: ReactNode
  children: ReactNode
}

/**
 * Grupo do detalhamento que abre e fecha ao clicar na faixa do título. Clicar no
 * nome da categoria não fecha nada — ali o clique é o atalho pro gráfico, que
 * chama `stopPropagation`. Se o grupo estiver fechado e o gráfico mandar rolar
 * até ele, ele se abre sozinho: chegar num título fechado não ajudaria ninguém.
 */
export default function GrupoColapsavel({ id, titulo, children }: Props) {
  const [aberto, setAberto] = useState(true)
  const elemento = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const alvo = elemento.current
    if (!alvo) return
    const abrir = () => setAberto(true)
    alvo.addEventListener('cofre:realce', abrir)
    return () => alvo.removeEventListener('cofre:realce', abrir)
  }, [])

  return (
    <div className="grupo-categoria" id={id} ref={elemento}>
      <div
        className="grupo-categoria-titulo grupo-dobravel"
        role="button"
        tabIndex={0}
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          setAberto((a) => !a)
        }}
      >
        <span className="grupo-seta" aria-hidden="true">
          {aberto ? '▾' : '▸'}
        </span>
        {titulo}
      </div>
      {aberto && children}
    </div>
  )
}
