'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import type { Mes } from '@/lib/mes'

/** Devolve um mês finalizado pra tela principal (D26). */
export default function ReabrirMes({ mes }: { mes: Mes }) {
  const router = useRouter()
  const [pendente, iniciarTransicao] = useTransition()
  const [salvando, setSalvando] = useState(false)

  async function reabrir() {
    setSalvando(true)
    try {
      await fetch(`/api/meses/${mes}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ finalizado: false }),
      })
      // `refresh` junto do `push`: só navegar traria o detalhamento do cache, sem
      // a aba do mês que acabou de voltar.
      iniciarTransicao(() => {
        router.push(`/detalhamento?mes=${mes}`)
        router.refresh()
      })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <button type="button" onClick={reabrir} disabled={salvando || pendente}>
      {salvando ? 'Reabrindo…' : 'Reavaliar'}
    </button>
  )
}
