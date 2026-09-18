'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { rotuloMes, type Mes } from '@/lib/mes'

/**
 * Fecha o mês (D26). Pede confirmação porque o mês sai da tela principal — o
 * texto miúdo diz onde ele vai parar, pra que ninguém ache que apagou algo.
 */
export default function FinalizarMes({ mes, destino = '/detalhamento' }: { mes: Mes; destino?: string }) {
  const router = useRouter()
  const [pendente, iniciarTransicao] = useTransition()
  const [confirmando, setConfirmando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function finalizar() {
    setSalvando(true)
    setErro(null)
    try {
      const r = await fetch(`/api/meses/${mes}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ finalizado: true }),
      })
      if (!r.ok) {
        setErro((await r.json().catch(() => ({}))).error ?? 'não foi possível finalizar')
        return
      }
      setConfirmando(false)
      // O mês acabou de sair das abas: volta pra tela de origem sem ?mes fixado.
      // `refresh` é obrigatório: sem ele o router serve a tela do cache e a aba do
      // mês finalizado continua ali como se nada tivesse acontecido.
      iniciarTransicao(() => {
        router.push(destino)
        router.refresh()
      })
    } catch {
      setErro('não foi possível finalizar')
    } finally {
      setSalvando(false)
    }
  }

  if (!confirmando) {
    return (
      <button type="button" className="botao-finalizar" onClick={() => setConfirmando(true)} disabled={pendente}>
        Finalizar {rotuloMes(mes)}
      </button>
    )
  }

  return (
    <div className="confirmar-finalizar" role="dialog" aria-label={`Finalizar ${rotuloMes(mes)}`}>
      <p className="confirmar-pergunta">Finalizar {rotuloMes(mes, true)}?</p>
      <p className="confirmar-nota">
        Ao finalizar o mês ele sai da tela principal, mas pode ser consultado e reavaliado depois na tela de histórico.
        Nenhum lançamento é apagado.
      </p>
      {erro && <p className="erro">{erro}</p>}
      <div className="confirmar-acoes">
        <button type="button" className="botao-finalizar" onClick={finalizar} disabled={salvando}>
          {salvando ? 'Finalizando…' : 'Sim, finalizar'}
        </button>
        <button type="button" className="botao-secundario" onClick={() => setConfirmando(false)} disabled={salvando}>
          Não
        </button>
      </div>
    </div>
  )
}
