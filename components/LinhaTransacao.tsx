'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

type Categoria = { id: string; nome: string; cor: string }

type Props = {
  id: string
  categoriaIdAtual: string | null
  ignoradaAtual: boolean
  categorias: Categoria[]
}

export default function LinhaTransacao({ id, categoriaIdAtual, ignoradaAtual, categorias }: Props) {
  const router = useRouter()
  const [pendente, iniciarTransicao] = useTransition()
  const [categoriaId, setCategoriaId] = useState(categoriaIdAtual ?? '')
  const [ignorada, setIgnorada] = useState(ignoradaAtual)

  async function salvar(proximaCategoriaId: string, proximaIgnorada: boolean) {
    await fetch(`/api/transacoes/${id}/override`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categoriaId: proximaCategoriaId || null, ignorada: proximaIgnorada }),
    })
    iniciarTransicao(() => router.refresh())
  }

  return (
    <div className="acoes-linha" style={{ opacity: pendente ? 0.5 : 1 }}>
      <select
        value={categoriaId}
        onChange={(e) => {
          setCategoriaId(e.target.value)
          salvar(e.target.value, ignorada)
        }}
      >
        <option value="">Sem categoria</option>
        {categorias.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nome}
          </option>
        ))}
      </select>
      <label>
        <input
          type="checkbox"
          checked={ignorada}
          onChange={(e) => {
            setIgnorada(e.target.checked)
            salvar(categoriaId, e.target.checked)
          }}
        />
        Ignorar
      </label>
    </div>
  )
}
