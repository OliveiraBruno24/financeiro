'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { rotuloMes, type Mes } from '@/lib/mes'

type Props = {
  id: string
  /** Mês que sai da recorrência. */
  mes: Mes
  /** Todos os meses marcados hoje — o PUT substitui o conjunto inteiro. */
  meses: Mes[]
}

/** Tira só este mês da recorrência, pra quando a conta não vai cair mesmo. */
export default function RemoverPrevista({ id, mes, meses }: Props) {
  const router = useRouter()
  const [pendente, iniciarTransicao] = useTransition()
  const [removendo, setRemovendo] = useState(false)

  async function remover() {
    setRemovendo(true)
    try {
      await fetch(`/api/transacoes/${id}/recorrencia`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meses: meses.filter((m) => m !== mes) }),
      })
      iniciarTransicao(() => router.refresh())
    } finally {
      setRemovendo(false)
    }
  }

  return (
    <button
      type="button"
      className="botao-remover"
      title={`Não esperar esta despesa em ${rotuloMes(mes)}`}
      aria-label={`Não esperar esta despesa em ${rotuloMes(mes)}`}
      disabled={removendo || pendente}
      onClick={remover}
    >
      ×
    </button>
  )
}
