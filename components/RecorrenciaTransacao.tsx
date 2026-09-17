'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { nomeMesCurto, rotuloMes, type Mes } from '@/lib/mes'

type Props = {
  id: string
  /** 'YYYY-MM-DD' da transação de origem — dá o ano do seletor e o mês que não dá pra marcar. */
  dataOrigem: string
  mesesIniciais: Mes[]
}

/**
 * Marca uma despesa como recorrente (D24): escolhe em que meses do ano ela é
 * esperada de novo. Não cria transação nenhuma — o dinheiro só se move quando o
 * extrato do mês for importado. Até lá é compromisso previsto.
 */
export default function RecorrenciaTransacao({ id, dataOrigem, mesesIniciais }: Props) {
  const router = useRouter()
  const [pendente, iniciarTransicao] = useTransition()
  const [aberto, setAberto] = useState(false)
  const [selecionados, setSelecionados] = useState<Set<Mes>>(new Set(mesesIniciais))
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const ano = Number(dataOrigem.slice(0, 4))
  const mesOrigem: Mes = dataOrigem.slice(0, 7)
  const mesesDoAno: Mes[] = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, '0')}`)

  function abrir() {
    // Sempre reabre no que está salvo, não no que ficou de uma edição cancelada.
    setSelecionados(new Set(mesesIniciais))
    setErro(null)
    setAberto(true)
  }

  function alternar(mes: Mes) {
    setSelecionados((atual) => {
      const novo = new Set(atual)
      if (novo.has(mes)) novo.delete(mes)
      else novo.add(mes)
      return novo
    })
  }

  // Parcelamento longo atravessa o ano: esses meses continuam valendo, mas o
  // seletor só desenha um ano — sem este aviso o botão diria "· 7" sem nada marcado.
  const foraDoAno = [...selecionados].filter((m) => !m.startsWith(`${ano}-`)).sort()

  /** Do mês seguinte ao da origem até dezembro — o caso comum de conta fixa. */
  function ateDezembro() {
    setSelecionados(new Set(mesesDoAno.filter((m) => m > mesOrigem)))
  }

  async function salvar() {
    setSalvando(true)
    setErro(null)
    try {
      const r = await fetch(`/api/transacoes/${id}/recorrencia`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meses: [...selecionados] }),
      })
      if (!r.ok) {
        const corpo = await r.json().catch(() => ({}))
        setErro(corpo.error ?? 'não foi possível salvar')
        return
      }
      setAberto(false)
      iniciarTransicao(() => router.refresh())
    } catch {
      setErro('não foi possível salvar')
    } finally {
      setSalvando(false)
    }
  }

  const quantidade = mesesIniciais.length

  return (
    <span className="recorrencia">
      <button
        type="button"
        className={quantidade > 0 ? 'botao-link recorrencia-ativa' : 'botao-link'}
        aria-expanded={aberto}
        title={
          quantidade > 0
            ? `Se repete em ${mesesIniciais.map((m) => rotuloMes(m)).join(', ')}`
            : 'Marcar em que meses esta despesa se repete'
        }
        onClick={() => (aberto ? setAberto(false) : abrir())}
        disabled={pendente}
      >
        Recorrente{quantidade > 0 ? ` · ${quantidade}` : ''}
      </button>

      {aberto && (
        <div className="recorrencia-painel" role="group" aria-label={`Meses em que se repete, ${ano}`}>
          <p className="recorrencia-titulo">
            Repetir em <strong>{ano}</strong>
          </p>
          <div className="recorrencia-meses">
            {mesesDoAno.map((m) => {
              const ehOrigem = m === mesOrigem
              const marcado = selecionados.has(m)
              return (
                <button
                  key={m}
                  type="button"
                  className={`recorrencia-mes${marcado ? ' marcado' : ''}${ehOrigem ? ' origem' : ''}`}
                  aria-pressed={ehOrigem ? undefined : marcado}
                  disabled={ehOrigem || salvando}
                  title={ehOrigem ? 'Mês desta despesa' : undefined}
                  onClick={() => alternar(m)}
                >
                  {nomeMesCurto(Number(m.slice(5, 7)))}
                </button>
              )
            })}
          </div>
          {foraDoAno.length > 0 && (
            <p className="dica">
              Mais {foraDoAno.length} {foraDoAno.length === 1 ? 'mês' : 'meses'} fora de {ano} (até{' '}
              {rotuloMes(foraDoAno[foraDoAno.length - 1])}) — valem igual, mas só aparecem aqui no ano deles.
            </p>
          )}
          <div className="recorrencia-atalhos">
            <button type="button" className="botao-link" onClick={ateDezembro} disabled={salvando}>
              Até dezembro
            </button>
            <button
              type="button"
              className="botao-link"
              onClick={() => setSelecionados(new Set())}
              disabled={salvando || selecionados.size === 0}
            >
              Limpar
            </button>
          </div>
          <p className="dica">
            Previsão não é dinheiro que saiu: aparece em &quot;Previstos&quot; do mês, fora do total gasto e do orçamento.
          </p>
          {erro && <p className="erro">{erro}</p>}
          <div className="recorrencia-acoes">
            <button type="button" onClick={salvar} disabled={salvando}>
              {salvando ? 'Salvando…' : 'Salvar'}
            </button>
            <button type="button" className="botao-secundario" onClick={() => setAberto(false)} disabled={salvando}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </span>
  )
}
