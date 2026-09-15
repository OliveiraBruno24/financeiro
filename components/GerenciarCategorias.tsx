'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { corDaCategoria } from '@/lib/cores'

type Tipo = 'despesa' | 'receita' | 'neutra'
type Categoria = { id: string; nome: string; tipo: Tipo; corSlot: number | null; ativa: boolean; usos: number }

const TIPOS: { valor: Tipo; rotulo: string }[] = [
  { valor: 'despesa', rotulo: 'Despesa' },
  { valor: 'receita', rotulo: 'Receita' },
  { valor: 'neutra', rotulo: 'Neutra (não conta)' },
]
const SLOTS = [1, 2, 3, 4, 5, 6, 7, 8]

function SeletorCor({ valor, onChange }: { valor: number | null; onChange: (slot: number | null) => void }) {
  return (
    <div className="seletor-cor" role="radiogroup" aria-label="Cor">
      {SLOTS.map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={valor === s}
          aria-label={`Cor ${s}`}
          className={valor === s ? 'amostra-cor amostra-cor-ativa' : 'amostra-cor'}
          style={{ background: corDaCategoria(s) }}
          onClick={() => onChange(valor === s ? null : s)}
        />
      ))}
    </div>
  )
}

function LinhaCategoria({ cat, aoMudar }: { cat: Categoria; aoMudar: () => void }) {
  const [editando, setEditando] = useState(false)
  const [nome, setNome] = useState(cat.nome)
  const [tipo, setTipo] = useState<Tipo>(cat.tipo)
  const [corSlot, setCorSlot] = useState(cat.corSlot)
  const [erro, setErro] = useState<string | null>(null)

  async function enviar(corpo: object) {
    setErro(null)
    const r = await fetch(`/api/categorias/${cat.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
    })
    if (!r.ok) {
      setErro((await r.json()).error ?? 'Erro ao salvar')
      return false
    }
    aoMudar()
    return true
  }

  if (editando) {
    return (
      <li className="categoria-linha categoria-editando">
        <input value={nome} onChange={(e) => setNome(e.target.value)} aria-label="Nome" autoFocus />
        <select value={tipo} onChange={(e) => setTipo(e.target.value as Tipo)} aria-label="Tipo">
          {TIPOS.map((t) => (
            <option key={t.valor} value={t.valor}>
              {t.rotulo}
            </option>
          ))}
        </select>
        <SeletorCor valor={corSlot} onChange={setCorSlot} />
        <span className="categoria-acoes">
          <button
            type="button"
            disabled={!nome.trim()}
            onClick={async () => {
              if (await enviar({ nome, tipo, corSlot })) setEditando(false)
            }}
          >
            Salvar
          </button>
          <button
            type="button"
            className="botao-secundario"
            onClick={() => {
              setNome(cat.nome)
              setTipo(cat.tipo)
              setCorSlot(cat.corSlot)
              setEditando(false)
            }}
          >
            Cancelar
          </button>
        </span>
        {erro && <span className="erro">{erro}</span>}
      </li>
    )
  }

  return (
    <li className={cat.ativa ? 'categoria-linha' : 'categoria-linha categoria-inativa'}>
      <span className="ponto-legenda" style={{ background: corDaCategoria(cat.corSlot) }} />
      <span className="categoria-nome">{cat.nome}</span>
      <span className="categoria-usos">
        {cat.usos} transaç{cat.usos === 1 ? 'ão' : 'ões'}
      </span>
      <span className="categoria-acoes">
        {cat.ativa && (
          <button type="button" className="botao-secundario" onClick={() => setEditando(true)}>
            Editar
          </button>
        )}
        <button
          type="button"
          className="botao-secundario"
          onClick={() => enviar({ ativa: !cat.ativa })}
          title={cat.ativa ? 'Some das listas de escolha; as transações antigas continuam com ela' : undefined}
        >
          {cat.ativa ? 'Desativar' : 'Reativar'}
        </button>
      </span>
      {erro && <span className="erro">{erro}</span>}
    </li>
  )
}

export default function GerenciarCategorias({ categorias }: { categorias: Categoria[] }) {
  const router = useRouter()
  const [pendente, iniciarTransicao] = useTransition()
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<Tipo>('despesa')
  const [corSlot, setCorSlot] = useState<number | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const atualizar = () => iniciarTransicao(() => router.refresh())

  async function criar() {
    setErro(null)
    const r = await fetch('/api/categorias', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome, tipo, corSlot }),
    })
    if (!r.ok) {
      setErro((await r.json()).error ?? 'Erro ao criar')
      return
    }
    setNome('')
    setCorSlot(null)
    atualizar()
  }

  const ativas = categorias.filter((c) => c.ativa)
  const inativas = categorias.filter((c) => !c.ativa)

  return (
    <div style={{ opacity: pendente ? 0.6 : 1 }}>
      <section>
        <h2>Nova categoria</h2>
        <div className="categoria-nova">
          <input
            placeholder="Nome (ex: Pets)"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && nome.trim() && criar()}
          />
          <select value={tipo} onChange={(e) => setTipo(e.target.value as Tipo)} aria-label="Tipo">
            {TIPOS.map((t) => (
              <option key={t.valor} value={t.valor}>
                {t.rotulo}
              </option>
            ))}
          </select>
          <SeletorCor valor={corSlot} onChange={setCorSlot} />
          <button type="button" onClick={criar} disabled={!nome.trim()}>
            Criar
          </button>
        </div>
        {erro && <p className="erro">{erro}</p>}
      </section>

      {TIPOS.map((t) => {
        const doTipo = ativas.filter((c) => c.tipo === t.valor)
        if (doTipo.length === 0) return null
        return (
          <section key={t.valor}>
            <h2>{t.rotulo}</h2>
            <ul className="lista">
              {doTipo.map((c) => (
                <LinhaCategoria key={`${c.id}-${c.nome}-${c.tipo}-${c.corSlot}`} cat={c} aoMudar={atualizar} />
              ))}
            </ul>
          </section>
        )
      })}

      {inativas.length > 0 && (
        <section>
          <h2>Desativadas</h2>
          <p className="dica">Não aparecem mais pra escolher, mas continuam nas transações que já usavam.</p>
          <ul className="lista">
            {inativas.map((c) => (
              <LinhaCategoria key={c.id} cat={c} aoMudar={atualizar} />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
