'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { corDoMedidor } from '@/lib/cores'
import { formatarCentavos, formatarCentavosSemMoeda } from '@/lib/formato'
import { rotuloMes } from '@/lib/mes'

type Props = {
  categoriaId: string
  nome: string
  corVar: string
  ativa: boolean
  /** Gasto só do mês selecionado (débito + cartão). */
  gastoCentavos: number
  /** Parte do gasto feita no cartão — já consome a meta, mas só sai do caixa na fatura (D22). */
  cartaoCentavos: number
  limiteCentavos: number | null
  /** Mês em que o limite em vigor foi definido — se for anterior a `mes`, é herdado. */
  definidoEm: string | null
  mes: string
  /** Escala das barras sem limite: o maior gasto da lista (`maiorGasto`). */
  maiorGastoCentavos: number
  /** Dashboard passa false: lá não se dobra nem se edita limite, o bloco inteiro é um link (D29). */
  interativo?: boolean
  /** Extrato da categoria, que aparece ao dobrar a linha. */
  children?: ReactNode
}

/**
 * Uma categoria na seção "Orçamento de <mês>": gasto por categoria e medidor de
 * limite eram dois gráficos com os mesmos nomes em sequência — agora são uma
 * linha só. A barra mostra o consumo do limite, o par à direita é
 * `gasto/limite` e clicar nele edita o limite; dobrar a linha abre o extrato
 * daquela categoria, que era a antiga seção "Detalhe".
 *
 * Começa fechada de propósito: a leitura principal da seção é a comparação
 * entre as barras, e abrir todos os extratos de saída empurraria essa
 * comparação pra fora da tela.
 */
export default function LinhaOrcamento({
  categoriaId,
  nome,
  corVar,
  ativa,
  gastoCentavos,
  cartaoCentavos,
  limiteCentavos,
  definidoEm,
  mes,
  maiorGastoCentavos,
  interativo = true,
  children,
}: Props) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [editando, setEditando] = useState(false)
  const [valor, setValor] = useState(limiteCentavos != null ? (limiteCentavos / 100).toFixed(2) : '')
  const elemento = useRef<HTMLDivElement>(null)

  const dobravel = interativo && children != null

  useEffect(() => {
    const alvo = elemento.current
    if (!alvo) return
    // Chegou pelo atalho (`?destaque=` ou realce interno): abre pra mostrar o que veio ver.
    const abrir = () => setAberto(true)
    alvo.addEventListener('cofre:realce', abrir)
    return () => alvo.removeEventListener('cofre:realce', abrir)
  }, [])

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
  // Com limite, a barra inteira é o limite; sem limite, é o maior gasto do mês.
  const escala = limiteCentavos ? Math.max(limiteCentavos, gastoCentavos) : maiorGastoCentavos
  const cor = limiteCentavos != null ? corDoMedidor(pct ?? 0) : corVar
  const detalheId = `detalhe-${categoriaId}`

  const valores = (
    <>
      {formatarCentavos(gastoCentavos)}
      {limiteCentavos != null && <span className="orcamento-limite">/{formatarCentavosSemMoeda(limiteCentavos)}</span>}
    </>
  )

  return (
    <div className="orcamento-item" id={`orcamento-${categoriaId}`} ref={elemento}>
      <div className="orcamento-linha">
        {dobravel ? (
          <button
            type="button"
            className="orcamento-nome"
            aria-expanded={aberto}
            aria-controls={detalheId}
            onClick={() => setAberto((a) => !a)}
          >
            <span className="grupo-seta" aria-hidden="true">
              {aberto ? '▾' : '▸'}
            </span>
            <span className="ponto-legenda" style={{ background: corVar }} />
            <span className="orcamento-nome-texto">{nome}</span>
            {!ativa && <span className="etiqueta">desativada</span>}
          </button>
        ) : (
          <span className="orcamento-nome orcamento-nome-estatico">
            <span className="ponto-legenda" style={{ background: corVar }} />
            <span className="orcamento-nome-texto">{nome}</span>
            {!ativa && <span className="etiqueta">desativada</span>}
          </span>
        )}

        <div
          className={`orcamento-trilha${dobravel ? ' orcamento-trilha-clicavel' : ''}`}
          role="img"
          aria-label={
            limiteCentavos != null
              ? `${pct}% do limite de ${formatarCentavos(limiteCentavos)}`
              : `${formatarCentavos(gastoCentavos)} gastos, sem limite definido`
          }
          onClick={dobravel ? () => setAberto((a) => !a) : undefined}
        >
          <div
            className="orcamento-preenchimento"
            style={{ width: `${(vistaCentavos / escala) * 100}%`, background: cor }}
          />
          {cartaoCentavos > 0 && (
            <div
              className="orcamento-preenchimento orcamento-cartao"
              style={{ width: `${(cartaoCentavos / escala) * 100}%`, color: cor }}
              title={`${formatarCentavos(cartaoCentavos)} no cartão — sai do caixa só na fatura`}
            />
          )}
        </div>

        {editando ? (
          <span className="orcamento-editor">
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="0,00"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') salvar()
                if (e.key === 'Escape') setEditando(false)
              }}
              autoFocus
            />
            <button onClick={salvar}>Salvar</button>
            <button className="botao-secundario" onClick={() => setEditando(false)}>
              Cancelar
            </button>
          </span>
        ) : interativo ? (
          <button
            type="button"
            className="orcamento-valores orcamento-valores-editavel"
            title={
              limiteCentavos != null
                ? `Editar o limite a partir de ${rotuloMes(mes)}`
                : `Definir um limite a partir de ${rotuloMes(mes)}`
            }
            onClick={() => setEditando(true)}
          >
            {valores}
          </button>
        ) : (
          <span className="orcamento-valores">{valores}</span>
        )}
      </div>

      <p className="orcamento-nota">
        {limiteCentavos != null ? (
          <>
            {pct}% do limite de {formatarCentavos(limiteCentavos)}
            {restanteCentavos! >= 0
              ? ` · ${formatarCentavos(restanteCentavos!)} livres`
              : ` · estourou em ${formatarCentavos(Math.abs(restanteCentavos!))}`}
            {cartaoCentavos > 0 && ` · ${formatarCentavos(cartaoCentavos)} no cartão`}
            {herdado && <span className="medidor-herdado"> · mesmo limite de {rotuloMes(definidoEm!)}</span>}
          </>
        ) : (
          <span className="medidor-sem-limite">
            Sem limite definido{interativo && ' — clique no valor pra definir'}
          </span>
        )}
      </p>

      {dobravel && aberto && (
        <div className="orcamento-detalhe" id={detalheId}>
          {children}
        </div>
      )}
    </div>
  )
}
