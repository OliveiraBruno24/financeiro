'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

type Conta = { id: string; nome: string; instituicao: string; tipo: string }

export default function Importar() {
  const router = useRouter()
  const [contas, setContas] = useState<Conta[]>([])
  const [contaId, setContaId] = useState('')
  const [criandoConta, setCriandoConta] = useState(false)
  const [nomeConta, setNomeConta] = useState('')
  const [instituicao, setInstituicao] = useState('Nubank')
  const [tipo, setTipo] = useState<'corrente' | 'cartao_credito' | 'poupanca'>('corrente')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [status, setStatus] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/contas')
      .then((r) => r.json())
      .then((todas: Conta[]) => {
        // Dinheiro físico é só lançamento manual, não recebe CSV.
        const c = todas.filter((conta) => conta.tipo !== 'dinheiro')
        setContas(c)
        if (c.length > 0) setContaId(c[0].id)
        else setCriandoConta(true)
      })
  }, [])

  async function criarConta() {
    const r = await fetch('/api/contas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: nomeConta, instituicao, tipo }),
    })
    const nova = await r.json()
    setContas((c) => [...c, nova])
    setContaId(nova.id)
    setCriandoConta(false)
  }

  async function importar() {
    if (!arquivo || !contaId) return
    setStatus('Importando…')
    const form = new FormData()
    form.append('arquivo', arquivo)
    form.append('contaId', contaId)
    const r = await fetch('/api/importar', { method: 'POST', body: form })
    const resultado = await r.json()
    if (!r.ok) {
      setStatus(`Erro: ${resultado.error ?? 'falha desconhecida'}`)
      return
    }
    setStatus(`Importado: ${resultado.novas} novas, ${resultado.duplicadas} já existiam.`)
    router.refresh()
  }

  return (
    <main>
      <h1>Importar extrato</h1>
      <p className="sub">Hoje só o CSV de conta do Nubank (Data, Valor, Identificador, Descrição).</p>

      <section>
        <h2>Conta</h2>
        {!criandoConta ? (
          <>
            <select value={contaId} onChange={(e) => setContaId(e.target.value)}>
              {contas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome} ({c.instituicao})
                </option>
              ))}
            </select>
            <button onClick={() => setCriandoConta(true)}>+ Nova conta</button>
          </>
        ) : (
          <div className="form-conta">
            <input placeholder="Nome (ex: Nubank corrente)" value={nomeConta} onChange={(e) => setNomeConta(e.target.value)} />
            <input placeholder="Instituição" value={instituicao} onChange={(e) => setInstituicao(e.target.value)} />
            <select value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
              <option value="corrente">Conta corrente</option>
              <option value="cartao_credito">Cartão de crédito</option>
              <option value="poupanca">Poupança</option>
            </select>
            <button onClick={criarConta} disabled={!nomeConta}>
              Salvar conta
            </button>
            {contas.length > 0 && <button onClick={() => setCriandoConta(false)}>Cancelar</button>}
          </div>
        )}
      </section>

      <section>
        <h2>Arquivo</h2>
        <input type="file" accept=".csv" onChange={(e) => setArquivo(e.target.files?.[0] ?? null)} />
        <button onClick={importar} disabled={!arquivo || !contaId || criandoConta}>
          Importar
        </button>
        {status && <p>{status}</p>}
      </section>
    </main>
  )
}
