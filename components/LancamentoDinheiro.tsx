'use client'

import { useRouter } from 'next/navigation'
import { userAgent } from 'next/server';
import { useState, useTransition } from 'react'

type Categoria = { id: string; nome: string; tipo: 'despesa' | 'receita' | 'neutra'; ativa: boolean }

type Props = {
  categorias: Categoria[]
  /** Data sugerida (hoje, ou o 1º dia do mês selecionado se ele não for o atual). */
  dataPadrao: string
}

/** Entrada ou saída de dinheiro físico — o que não aparece em extrato nenhum. */
export default function LancamentoDinheiro({ categorias, dataPadrao }: Props) {
  const router = useRouter()
  const [pendente, iniciarTransicao] = useTransition()
  const [aberto, setAberto] = useState(false)
  const [tipo, setTipo] = useState<'saida' | 'entrada'>('saida')
  const [valor, setValor] = useState('')
  const [data, setData] = useState(dataPadrao)
  const [descricao, setDescricao] = useState('')
  const [categoriaId, setCategoriaId] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  const tiposDaLista = tipo === 'saida' ? ['despesa', 'neutra'] : ['receita', 'neutra']
  const opcoes = categorias.filter((c) => c.ativa && tiposDaLista.includes(c.tipo))
  const valorCentavos = Math.round(Number(valor.replace(',', '.')) * 100)
  const valido = Number.isFinite(valorCentavos) && valorCentavos > 0 && descricao.trim() !== '' && data !== ''

  async function salvar() {
    setErro(null)
    const r = await fetch('/api/dinheiro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipo, valorCentavos, data, descricao, categoriaId: categoriaId || null }),
    })
    if (!r.ok) {
      setErro((await r.json()).error ?? 'Não foi possível salvar')
      return
    }
    setValor('')
    setDescricao('')
    setCategoriaId('')
    // Leva pro mês do lançamento, pra ele aparecer na tela.
    iniciarTransicao(() => router.push(`/detalhamento?mes=${data.slice(0, 7)}`))
  }

  if (!aberto) {
    return (
      <button type="button" className="botao-secundario" onClick={() => setAberto(true)}>
        + Dinheiro físico
      </button>
    )
  }

  return (
    <div className="form-dinheiro">
      <div className="alternador" role="radiogroup" aria-label="Tipo">
        <button
          type="button"
          role="radio"
          aria-checked={tipo === 'saida'}
          className={tipo === 'saida' ? 'ativo' : ''}
          onClick={() => {
            setTipo('saida')
            setCategoriaId('')
          }}
        >
          Saída (gastei)
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={tipo === 'entrada'}
          className={tipo === 'entrada' ? 'ativo' : ''}
          onClick={() => {
            setTipo('entrada')
            setCategoriaId('')
          }}
        >
          Entrada (recebi/saquei)
        </button>
      </div>
      <div className="form-dinheiro-campos">
        <input
          type="number"
          step="0.01"
          min="0"
          placeholder="Valor (R$)"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
        />
        <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
        <input placeholder="Descrição (ex: feira)" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
        <select value={categoriaId} onChange={(e) => setCategoriaId(e.target.value)}>
          <option value="">Sem categoria</option>
          {opcoes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </div>
      {tipo === 'entrada' && (
        <p className="dica">
          Sacou do banco? Use a categoria <em>Transferência entre contas</em> aqui e também no saque do extrato — assim o
          valor não conta como receita nem despesa em dobro.
        </p>
      )}
      {erro && <p className="erro">{erro}</p>}
      <div className="form-dinheiro-acoes">
        <button type="button" onClick={salvar} disabled={!valido || pendente}>
          Salvar lançamento
        </button>
        <button type="button" className="botao-secundario" onClick={() => setAberto(false)}>
          Fechar
        </button>
      </div>
    </div>
  )
}
