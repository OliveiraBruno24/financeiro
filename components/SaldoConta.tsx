'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { formatarCentavos } from '@/lib/formato'
import { hojeISO } from '@/lib/mes'
import type { ContaDisponivel } from '@/lib/disponivel'

type Props = {
  conta: ContaDisponivel
}

/**
 * Mostra o saldo atual de uma conta corrente/poupança (CAP-1/CAP-2) com um
 * formulário inline de edição — a história 1 só tinha a API (`PATCH
 * /api/contas/[id]`), sem interface nenhuma.
 */
export default function SaldoConta({ conta }: Props) {
  const router = useRouter()
  const [pendente, iniciarTransicao] = useTransition()
  const [editando, setEditando] = useState(false)
  const [valor, setValor] = useState(
    conta.saldoManualCentavos != null ? (conta.saldoManualCentavos / 100).toFixed(2).replace('.', ',') : ''
  )
  const [data, setData] = useState(conta.saldoManualData ?? hojeISO())
  const [erro, setErro] = useState<string | null>(null)

  const valorCentavos = Math.round(Number(valor.replace(',', '.')) * 100)
  const valido = Number.isFinite(valorCentavos) && valorCentavos >= 0 && data !== ''

  async function salvar() {
    setErro(null)
    const r = await fetch(`/api/contas/${conta.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ saldoManualCentavos: valorCentavos, saldoManualData: data }),
    })
    if (!r.ok) {
      setErro((await r.json()).error ?? 'Não foi possível salvar')
      return
    }
    setEditando(false)
    iniciarTransicao(() => router.refresh())
  }

  return (
    <li className="conta-linha">
      <div className="conta-info">
        <span className="conta-nome">
          {conta.nome} <small>{conta.instituicao}</small>
        </span>
        {conta.saldoAtualCentavos != null ? (
          <strong>{formatarCentavos(conta.saldoAtualCentavos)}</strong>
        ) : (
          <span className="conta-sem-saldo">Sem saldo informado</span>
        )}
      </div>

      {editando ? (
        <div className="conta-editar">
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="Saldo (R$)"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
          />
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
          {erro && <p className="erro">{erro}</p>}
          <div className="conta-editar-acoes">
            <button type="button" onClick={salvar} disabled={!valido || pendente}>
              Salvar
            </button>
            <button type="button" className="botao-secundario" onClick={() => setEditando(false)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="botao-secundario" onClick={() => setEditando(true)}>
          {conta.saldoAtualCentavos != null ? 'Editar saldo' : 'Informar saldo'}
        </button>
      )}
    </li>
  )
}
