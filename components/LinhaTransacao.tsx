'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import RecorrenciaTransacao from '@/components/RecorrenciaTransacao'

type Categoria = { id: string; nome: string; ativa: boolean }

type Props = {
  id: string
  categoriaIdAtual: string | null
  ignoradaAtual: boolean
  categorias: Categoria[]
  /** Lançamento manual (dinheiro físico) pode ser excluído; importado não. */
  podeExcluir?: boolean
  /** Só na tela de despesas: marcar em que meses o gasto se repete (D24). */
  recorrencia?: { dataOrigem: string; meses: string[] }
}

export default function LinhaTransacao({
  id,
  categoriaIdAtual,
  ignoradaAtual,
  categorias,
  podeExcluir,
  recorrencia,
}: Props) {
  const router = useRouter()
  const [pendente, iniciarTransicao] = useTransition()
  const [categoriaId, setCategoriaId] = useState(categoriaIdAtual ?? '')
  const [ignorada, setIgnorada] = useState(ignoradaAtual)
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false)

  // Desativada some da lista — a não ser que seja a categoria que a transação já tem.
  const opcoes = categorias.filter((c) => c.ativa || c.id === categoriaId)

  async function salvar(corpo: { categoriaId?: string | null; ignorada?: boolean }) {
    await fetch(`/api/transacoes/${id}/override`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
    })
    iniciarTransicao(() => router.refresh())
  }

  async function excluir() {
    await fetch(`/api/transacoes/${id}`, { method: 'DELETE' })
    iniciarTransicao(() => router.refresh())
  }

  return (
    <div className="acoes-linha" style={{ opacity: pendente ? 0.5 : 1 }}>
      <select
        value={categoriaId}
        onChange={(e) => {
          setCategoriaId(e.target.value)
          salvar({ categoriaId: e.target.value || null })
        }}
      >
        <option value="">Sem categoria</option>
        {opcoes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nome}
            {c.ativa ? '' : ' (desativada)'}
          </option>
        ))}
      </select>
      {categoriaId && (
        <button
          type="button"
          className="botao-remover"
          title="Remover categoria"
          aria-label="Remover categoria"
          disabled={pendente}
          onClick={() => {
            setCategoriaId('')
            salvar({ categoriaId: null })
          }}
        >
          ×
        </button>
      )}
      <label>
        <input
          type="checkbox"
          checked={ignorada}
          onChange={(e) => {
            setIgnorada(e.target.checked)
            salvar({ ignorada: e.target.checked })
          }}
        />
        Ignorar
      </label>
      {recorrencia && (
        <RecorrenciaTransacao id={id} dataOrigem={recorrencia.dataOrigem} mesesIniciais={recorrencia.meses} />
      )}
      {podeExcluir &&
        (confirmandoExclusao ? (
          <span className="confirmar-exclusao">
            <button type="button" className="botao-perigo" onClick={excluir} disabled={pendente}>
              Excluir
            </button>
            <button type="button" className="botao-secundario" onClick={() => setConfirmandoExclusao(false)}>
              Cancelar
            </button>
          </span>
        ) : (
          <button type="button" className="botao-link" onClick={() => setConfirmandoExclusao(true)}>
            Excluir
          </button>
        ))}
    </div>
  )
}
