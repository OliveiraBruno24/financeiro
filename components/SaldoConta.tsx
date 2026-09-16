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
function valorInicial(conta: ContaDisponivel) {
  return conta.saldoManualCentavos != null ? (conta.saldoManualCentavos / 100).toFixed(2) : ''
}

export default function SaldoConta({ conta }: Props) {
  const router = useRouter()
  const [pendente, iniciarTransicao] = useTransition()
  const [salvando, setSalvando] = useState(false)
  const [editando, setEditando] = useState(false)
  const [valor, setValor] = useState(() => valorInicial(conta))
  const [data, setData] = useState(conta.saldoManualData ?? hojeISO())
  const [erro, setErro] = useState<string | null>(null)

  const valorCentavos = Math.round(Number(valor.replace(',', '.')) * 100)
  const valido = valor.trim() !== '' && Number.isFinite(valorCentavos) && data !== ''

  function cancelar() {
    setValor(valorInicial(conta))
    setData(conta.saldoManualData ?? hojeISO())
    setErro(null)
    setEditando(false)
  }

  async function salvar() {
    setErro(null)
    setSalvando(true)
    try {
      const r = await fetch(`/api/contas/${conta.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ saldoManualCentavos: valorCentavos, saldoManualData: data }),
      })
      if (!r.ok) {
        let mensagem = 'Não foi possível salvar'
        try {
          mensagem = (await r.json()).error ?? mensagem
        } catch {
          // corpo não é JSON — mantém a mensagem genérica
        }
        setErro(mensagem)
        return
      }
      setEditando(false)
      iniciarTransicao(() => router.refresh())
    } catch {
      setErro('Não foi possível salvar — confira sua conexão e tente de novo')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <li className="conta-linha">
      <div className="conta-info">
        <span className="conta-nome">
          {conta.nome} <small>{conta.instituicao}</small>
        </span>
        {conta.saldoAtualCentavos != null ? (
          <strong className={conta.saldoAtualCentavos >= 0 ? 'positivo' : 'negativo'}>
            {formatarCentavos(conta.saldoAtualCentavos)}
          </strong>
        ) : (
          <span className="conta-sem-saldo">Sem saldo informado</span>
        )}
      </div>

      {editando ? (
        <div className="conta-editar">
          <input
            type="number"
            step="0.01"
            placeholder="Saldo (R$)"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
          />
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
          {erro && <p className="erro">{erro}</p>}
          <div className="conta-editar-acoes">
            <button type="button" onClick={salvar} disabled={!valido || pendente || salvando}>
              Salvar
            </button>
            <button type="button" className="botao-secundario" onClick={cancelar}>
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
