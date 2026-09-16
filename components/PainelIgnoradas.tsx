'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition } from 'react'
import { formatarCentavos } from '@/lib/formato'

type Ignorada = {
  id: string
  data: string
  descricaoOriginal: string
  valorCentavos: number
  contaNome: string
}

/** Painel flutuante à direita com as transações ignoradas do mês — seleção múltipla pra resgatar. */
export default function PainelIgnoradas({
  itens,
  rotuloMes,
  tipoLabel = 'despesa',
}: {
  itens: Ignorada[]
  rotuloMes: string
  /** Usado só na mensagem de lista vazia (ex: "Nenhuma despesa/receita ignorada..."). */
  tipoLabel?: string
}) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set())
  const [pendente, iniciarTransicao] = useTransition()
  const raiz = useRef<HTMLDivElement>(null)

  // Fecha com Esc ou clique fora.
  useEffect(() => {
    if (!aberto) return
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === 'Escape') setAberto(false)
    }
    function aoClicar(e: MouseEvent) {
      if (raiz.current && !raiz.current.contains(e.target as Node)) setAberto(false)
    }
    document.addEventListener('keydown', aoTeclar)
    document.addEventListener('mousedown', aoClicar)
    return () => {
      document.removeEventListener('keydown', aoTeclar)
      document.removeEventListener('mousedown', aoClicar)
    }
  }, [aberto])

  // Some da seleção o que já não está mais na lista (ex: depois de resgatar).
  useEffect(() => {
    setSelecionadas((atual) => new Set([...atual].filter((id) => itens.some((i) => i.id === id))))
  }, [itens])

  function alternar(id: string) {
    setSelecionadas((atual) => {
      const nova = new Set(atual)
      if (nova.has(id)) nova.delete(id)
      else nova.add(id)
      return nova
    })
  }

  const todasMarcadas = itens.length > 0 && selecionadas.size === itens.length

  async function resgatar() {
    if (selecionadas.size === 0) return
    await fetch('/api/transacoes/resgatar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [...selecionadas] }),
    })
    setSelecionadas(new Set())
    iniciarTransicao(() => router.refresh())
  }

  return (
    <div className="ignoradas" ref={raiz}>
      <button
        type="button"
        className="botao-secundario"
        aria-expanded={aberto}
        aria-controls="painel-ignoradas"
        onClick={() => setAberto((a) => !a)}
      >
        Ignoradas ({itens.length}) {aberto ? '▴' : '▾'}
      </button>

      {aberto && (
        <div id="painel-ignoradas" className="painel-flutuante" role="dialog" aria-label="Transações ignoradas">
          <div className="painel-cabecalho">
            <strong>Ignoradas em {rotuloMes}</strong>
            <button type="button" className="botao-remover" aria-label="Fechar" onClick={() => setAberto(false)}>
              ×
            </button>
          </div>

          {itens.length === 0 ? (
            <p className="vazio painel-vazio">Nenhuma {tipoLabel} ignorada neste mês.</p>
          ) : (
            <>
              <label className="painel-selecionar-todas">
                <input
                  type="checkbox"
                  checked={todasMarcadas}
                  onChange={() => setSelecionadas(todasMarcadas ? new Set() : new Set(itens.map((i) => i.id)))}
                />
                Selecionar todas
              </label>
              <ul className="painel-lista">
                {itens.map((i) => (
                  <li key={i.id}>
                    <label>
                      <input type="checkbox" checked={selecionadas.has(i.id)} onChange={() => alternar(i.id)} />
                      <span className="painel-item-texto">
                        <span>{i.descricaoOriginal}</span>
                        <small>
                          {new Date(i.data + 'T00:00:00').toLocaleDateString('pt-BR')} · {i.contaNome}
                        </small>
                      </span>
                      <span className={`${i.valorCentavos >= 0 ? 'positivo' : 'negativo'} painel-item-valor`}>
                        {formatarCentavos(i.valorCentavos)}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <div className="painel-rodape">
                <button type="button" onClick={resgatar} disabled={selecionadas.size === 0 || pendente}>
                  Resgatar {selecionadas.size > 0 ? `(${selecionadas.size})` : ''}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
