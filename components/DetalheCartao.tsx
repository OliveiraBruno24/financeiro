'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { formatarCentavos } from '@/lib/formato'

export type ItemCartao = {
  id: string
  data: string
  descricao: string
  valorCentavos: number
  contaNome: string
  categoriaNome: string | null
  /** `var(--serie-N)` da categoria; nulo = sem categoria. */
  corVar: string | null
  /** Parcela projetada (D32): ainda não veio de nenhum arquivo importado. */
  prevista: boolean
  /** Vencimento da fatura em que a compra é paga (D20). Nulo em prevista ou sem vínculo. */
  faturaVencimento: string | null
}

type Grupo = { chave: string; titulo: string; nota: string | null; itens: ItemCartao[]; totalCentavos: number }

function dataCurta(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('pt-BR')
}

/**
 * Separa a soma do cartão pelo motivo de cada linha estar ali: a fatura em que
 * ela é paga, a parcela que o app só projetou, ou a compra sem fatura ligada.
 * É essa divisão que explica a diferença pro valor da fatura aberta no banco.
 */
function agrupar(itens: ItemCartao[]): Grupo[] {
  const porFatura = new Map<string, ItemCartao[]>()
  const previstas: ItemCartao[] = []
  const semFatura: ItemCartao[] = []
  for (const i of itens) {
    if (i.prevista) previstas.push(i)
    else if (i.faturaVencimento) porFatura.set(i.faturaVencimento, [...(porFatura.get(i.faturaVencimento) ?? []), i])
    else semFatura.push(i)
  }
  const soma = (l: ItemCartao[]) => l.reduce((s, i) => s + Math.abs(i.valorCentavos), 0)

  const grupos: Grupo[] = [...porFatura.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([venc, l]) => ({
      chave: `fatura-${venc}`,
      titulo: `Fatura que vence em ${dataCurta(venc)}`,
      nota: null,
      itens: l,
      totalCentavos: soma(l),
    }))
  if (previstas.length > 0)
    grupos.push({
      chave: 'previstas',
      titulo: 'Parcelas a importar',
      nota: 'Ainda não vieram de nenhum arquivo importado: o app projetou a partir da parcela anterior. Somem quando a fatura com a parcela real for importada.',
      itens: previstas,
      totalCentavos: soma(previstas),
    })
  if (semFatura.length > 0)
    grupos.push({
      chave: 'sem-fatura',
      titulo: 'Sem fatura vinculada',
      nota: null,
      itens: semFatura,
      totalCentavos: soma(semFatura),
    })
  return grupos
}

/**
 * O "inclui R$ X no cartão" do card de Gastos vira um botão que abre, à direita,
 * a lista de tudo o que entrou nessa soma.
 */
export default function DetalheCartao({
  itens,
  totalCentavos,
  rotuloMes,
}: {
  itens: ItemCartao[]
  totalCentavos: number
  rotuloMes: string
}) {
  const [aberto, setAberto] = useState(false)
  const fechar = useRef<HTMLButtonElement>(null)
  const gatilho = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!aberto) return
    const overflowAntes = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    fechar.current?.focus()
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === 'Escape') setAberto(false)
    }
    document.addEventListener('keydown', aoTeclar)
    const botaoOrigem = gatilho.current
    return () => {
      document.body.style.overflow = overflowAntes
      document.removeEventListener('keydown', aoTeclar)
      botaoOrigem?.focus()
    }
  }, [aberto])

  const grupos = agrupar(itens)

  return (
    <>
      <button
        ref={gatilho}
        type="button"
        className="cartao-nota detalhe-cartao-gatilho"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        onClick={() => setAberto(true)}
      >
        inclui {formatarCentavos(totalCentavos)} no cartão, pagos na fatura ›
      </button>

      {/* Portal no body: dentro do .cartao, as regras de `.cartao span/strong` vazariam pra gaveta. */}
      {aberto && createPortal(
        <div className="gaveta-fundo" onMouseDown={(e) => e.target === e.currentTarget && setAberto(false)}>
          <aside className="gaveta" role="dialog" aria-modal="true" aria-labelledby="gaveta-cartao-titulo">
            <header className="gaveta-cabecalho">
              <div>
                <span className="gaveta-sobre">No cartão em {rotuloMes}</span>
                <strong id="gaveta-cartao-titulo" className="negativo gaveta-total">
                  {formatarCentavos(totalCentavos)}
                </strong>
                <small className="gaveta-sub">
                  {itens.length} lançamento{itens.length === 1 ? '' : 's'} pela data da compra, os mesmos somados no card
                  de Gastos
                </small>
              </div>
              <button ref={fechar} type="button" className="botao-remover" aria-label="Fechar" onClick={() => setAberto(false)}>
                ×
              </button>
            </header>

            {grupos.length > 1 && (
              <ul className="gaveta-resumo">
                {grupos.map((g) => (
                  <li key={g.chave}>
                    <a href={`#${g.chave}`}>{g.titulo}</a>
                    <span className="painel-item-valor">{formatarCentavos(g.totalCentavos)}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="gaveta-corpo">
              {grupos.length === 0 && <p className="vazio painel-vazio">Nada no cartão neste mês.</p>}
              {grupos.map((g) => (
                <section key={g.chave} id={g.chave} className="gaveta-grupo">
                  <h3>
                    <span>
                      {g.titulo} <small>· {g.itens.length}</small>
                    </span>
                    <span className="painel-item-valor">{formatarCentavos(g.totalCentavos)}</span>
                  </h3>
                  {g.nota && <p className="dica gaveta-nota">{g.nota}</p>}
                  <ul className="gaveta-lista">
                    {g.itens.map((i) => (
                      <li key={i.id}>
                        <span className="painel-item-texto">
                          <span>
                            {i.descricao}
                            {i.prevista && <span className="etiqueta etiqueta-cartao">a importar</span>}
                          </span>
                          <small>
                            {dataCurta(i.data)} · {i.contaNome} ·{' '}
                            {i.categoriaNome ? (
                              <>
                                <span className="ponto-legenda" style={{ background: i.corVar ?? undefined }} />
                                {i.categoriaNome}
                              </>
                            ) : (
                              <span className="gaveta-sem-categoria">sem categoria</span>
                            )}
                          </small>
                        </span>
                        <span className="negativo painel-item-valor">{formatarCentavos(i.valorCentavos)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </aside>
        </div>,
        document.body
      )}
    </>
  )
}
