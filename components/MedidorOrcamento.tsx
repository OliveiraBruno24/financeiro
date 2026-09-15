'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { formatarCentavos } from '@/lib/formato'
import { rotuloMes } from '@/lib/mes'

type Props = {
  categoriaId: string
  nome: string
  corVar: string
  /** Gasto só do mês selecionado. */
  gastoCentavos: number
  limiteCentavos: number | null
  mes: string
  /** Mês em que o limite em vigor foi definido — se for anterior a `mes`, é herdado. */
  definidoEm: string | null
}

function corDoMedidor(pct: number) {
  if (pct > 100) return 'var(--status-critico)'
  if (pct >= 75) return 'var(--status-alerta)'
  return 'var(--status-bom)'
}

export default function MedidorOrcamento({ categoriaId, nome, corVar, gastoCentavos, limiteCentavos, mes, definidoEm }: Props) {
  const router = useRouter()
  const [editando, setEditando] = useState(false)
  const [valor, setValor] = useState(limiteCentavos != null ? (limiteCentavos / 100).toFixed(2) : '')

  async function salvar() {
    const numero = valor.trim() === '' ? null : Math.round(Number(valor.replace(',', '.')) * 100)
    if (numero != null && (!Number.isFinite(numero) || numero < 0)) return
    await fetch('/api/orcamentos', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ categoriaId, mes, limiteCentavos: numero }),
    })
    setEditando(false)
    router.refresh()
  }

  const pct = limiteCentavos ? Math.round((gastoCentavos / limiteCentavos) * 100) : null
  const restanteCentavos = limiteCentavos != null ? limiteCentavos - gastoCentavos : null
  const herdado = definidoEm != null && definidoEm !== mes

  return (
    <div className="medidor">
      <div className="medidor-cabecalho">
        <span className="medidor-rotulo">
          <span className="ponto-legenda" style={{ background: corVar }} />
          {nome}
        </span>
        <span>{formatarCentavos(gastoCentavos)}</span>
      </div>

      {limiteCentavos != null && (
        <div className="medidor-trilha">
          <div
            className="medidor-preenchimento"
            style={{ width: `${Math.min(pct ?? 0, 100)}%`, background: corDoMedidor(pct ?? 0) }}
          />
        </div>
      )}

      <div className="medidor-legenda">
        {limiteCentavos != null ? (
          <span>
            {pct}% do limite de {formatarCentavos(limiteCentavos)}
            {restanteCentavos! >= 0
              ? ` · ${formatarCentavos(restanteCentavos!)} livres`
              : ` · estourou em ${formatarCentavos(Math.abs(restanteCentavos!))}`}
            {herdado && <span className="medidor-herdado"> · mesmo limite de {rotuloMes(definidoEm!)}</span>}
          </span>
        ) : (
          <span className="medidor-sem-limite">Sem limite definido</span>
        )}

        {editando ? (
          <span className="medidor-limite">
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="0,00"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && salvar()}
              autoFocus
            />
            <button onClick={salvar}>Salvar</button>
            <button className="botao-secundario" onClick={() => setEditando(false)}>
              Cancelar
            </button>
          </span>
        ) : (
          <button onClick={() => setEditando(true)} title={`Vale a partir de ${rotuloMes(mes)}`}>
            {limiteCentavos != null ? 'Editar limite' : 'Definir limite'}
          </button>
        )}
      </div>
    </div>
  )
}
