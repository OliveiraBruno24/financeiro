'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { formatarCentavos } from '@/lib/formato'
import { rotuloMes } from '@/lib/mes'

type Props = {
  categoriaId: string
  nome: string
  corVar: string
  /** Gasto só do mês selecionado (débito + cartão). */
  gastoCentavos: number
  /** Parte do gasto feita no cartão — já consome a meta, mas só sai do caixa na fatura (D22). */
  cartaoCentavos: number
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

export default function MedidorOrcamento({
  categoriaId,
  nome,
  corVar,
  gastoCentavos,
  cartaoCentavos,
  limiteCentavos,
  mes,
  definidoEm,
}: Props) {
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
  const vistaCentavos = gastoCentavos - cartaoCentavos
  // Largura de cada segmento relativa ao limite (a barra inteira = 100% do limite).
  const escala = limiteCentavos ? Math.max(limiteCentavos, gastoCentavos) : 1
  const pctVista = limiteCentavos ? (vistaCentavos / escala) * 100 : 0
  const pctCartao = limiteCentavos ? (cartaoCentavos / escala) * 100 : 0

  return (
    <div className="medidor">
      <div className="medidor-cabecalho">
        <span className="medidor-rotulo">
          <span className="ponto-legenda" style={{ background: corVar }} />
          {nome}
        </span>
        <span>
          {formatarCentavos(gastoCentavos)}
          {cartaoCentavos > 0 && (
            <small className="medidor-divisao">
              {' '}
              ({formatarCentavos(vistaCentavos)} à vista · {formatarCentavos(cartaoCentavos)} no cartão)
            </small>
          )}
        </span>
      </div>

      {limiteCentavos != null && (
        <div
          className="medidor-trilha"
          role="img"
          aria-label={`${pct}% do limite: ${formatarCentavos(vistaCentavos)} à vista e ${formatarCentavos(cartaoCentavos)} no cartão`}
        >
          <div className="medidor-preenchimento" style={{ width: `${pctVista}%`, background: corDoMedidor(pct ?? 0) }} />
          {cartaoCentavos > 0 && (
            <div
              className="medidor-preenchimento medidor-cartao"
              style={{ width: `${pctCartao}%`, color: corDoMedidor(pct ?? 0) }}
              title={`${formatarCentavos(cartaoCentavos)} no cartão — sai do caixa só na fatura`}
            />
          )}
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
