'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import ImportacoesFeitas, { type ImportacaoFeita } from '@/components/ImportacoesFeitas'
import InstituicoesSuportadas from '@/components/InstituicoesSuportadas'
import {
  detectarFormato,
  ROTULO_TIPO_ARQUIVO,
  vencimentoDoNomeArquivo,
  type TipoArquivo,
} from '@/lib/importadores/detectar'

type TipoConta = 'corrente' | 'cartao_credito' | 'poupanca' | 'dinheiro'
type Conta = { id: string; nome: string; instituicao: string; tipo: TipoConta }

const TIPOS_CONTA: Record<TipoArquivo, { valor: TipoConta; rotulo: string }[]> = {
  conta: [
    { valor: 'corrente', rotulo: 'Conta corrente' },
    { valor: 'poupanca', rotulo: 'Poupança' },
  ],
  cartao: [{ valor: 'cartao_credito', rotulo: 'Cartão de crédito' }],
}

export default function Importar() {
  const router = useRouter()
  const [todasContas, setTodasContas] = useState<Conta[]>([])
  const [tipoArquivo, setTipoArquivo] = useState<TipoArquivo | ''>('')
  const [contaId, setContaId] = useState('')
  const [criandoConta, setCriandoConta] = useState(false)
  const [nomeConta, setNomeConta] = useState('')
  const [instituicao, setInstituicao] = useState('')
  const [tipoConta, setTipoConta] = useState<TipoConta>('corrente')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [detectado, setDetectado] = useState<TipoArquivo | null | undefined>(undefined)
  const [vencimento, setVencimento] = useState('')
  const [status, setStatus] = useState<{ tipo: 'ok' | 'erro' | 'info'; texto: string } | null>(null)

  const [importacoes, setImportacoes] = useState<ImportacaoFeita[]>([])

  function carregar() {
    fetch('/api/contas')
      .then((r) => r.json())
      .then((c: Conta[]) => setTodasContas(c))
    fetch('/api/importar')
      .then((r) => r.json())
      .then((i: ImportacaoFeita[]) => setImportacoes(i))
  }

  useEffect(carregar, [])

  const contas = tipoArquivo
    ? todasContas.filter((c) => TIPOS_CONTA[tipoArquivo].some((t) => t.valor === c.tipo))
    : []

  // Ao trocar o tipo, escolhe a primeira conta compatível (ou abre o cadastro).
  useEffect(() => {
    if (!tipoArquivo) return
    setTipoConta(TIPOS_CONTA[tipoArquivo][0].valor)
    const compativeis = todasContas.filter((c) => TIPOS_CONTA[tipoArquivo].some((t) => t.valor === c.tipo))
    setContaId((atual) => (compativeis.some((c) => c.id === atual) ? atual : (compativeis[0]?.id ?? '')))
    setCriandoConta(compativeis.length === 0)
  }, [tipoArquivo, todasContas])

  async function escolherArquivo(f: File | null) {
    setArquivo(f)
    setStatus(null)
    if (!f) {
      setDetectado(undefined)
      return
    }
    // .xlsx é binário — não dá pra espiar o cabeçalho como no CSV. O servidor
    // ainda confere o conteúdo de verdade no envio; aqui só não bloqueia.
    if (f.name.toLowerCase().endsWith('.xlsx')) {
      setDetectado(undefined)
      if (tipoArquivo === 'cartao') setVencimento((v) => v || vencimentoDoNomeArquivo(f.name) || '')
      return
    }
    // O TXT do BB é ISO-8859-1; lido como UTF-8 o cabeçalho não casa.
    const inicio = f.name.toLowerCase().endsWith('.txt')
      ? new TextDecoder('iso-8859-1').decode(await f.slice(0, 2048).arrayBuffer())
      : await f.slice(0, 2048).text()
    const formato = detectarFormato(inicio)
    setDetectado(formato?.tipo ?? null)
    // O próprio arquivo diz de que banco veio: sugere a instituição pra conta nova.
    if (formato) setInstituicao(formato.instituicao)
    // Se o usuário ainda não escolheu, sugere o que foi detectado.
    if (formato && !tipoArquivo) setTipoArquivo(formato.tipo)
    if (formato?.tipo === 'cartao') setVencimento((v) => v || vencimentoDoNomeArquivo(f.name) || '')
  }

  async function criarConta() {
    const r = await fetch('/api/contas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome: nomeConta, instituicao, tipo: tipoConta }),
    })
    const nova = await r.json()
    if (!r.ok) {
      setStatus({ tipo: 'erro', texto: nova.error ?? 'Não foi possível criar a conta' })
      return
    }
    setTodasContas((c) => [...c, nova])
    setContaId(nova.id)
    setNomeConta('')
    setCriandoConta(false)
  }

  const divergente = detectado != null && tipoArquivo !== '' && detectado !== tipoArquivo
  const podeImportar =
    !!arquivo &&
    !!contaId &&
    tipoArquivo !== '' &&
    !criandoConta &&
    detectado !== null &&
    !divergente &&
    (tipoArquivo !== 'cartao' || vencimento !== '')

  async function importar() {
    if (!podeImportar) return
    setStatus({ tipo: 'info', texto: 'Importando…' })
    const form = new FormData()
    form.append('arquivo', arquivo!)
    form.append('contaId', contaId)
    form.append('tipoArquivo', tipoArquivo)
    if (tipoArquivo === 'cartao') form.append('vencimento', vencimento)
    const r = await fetch('/api/importar', { method: 'POST', body: form })
    const resultado = await r.json()
    if (!r.ok) {
      setStatus({ tipo: 'erro', texto: `Erro: ${resultado.error ?? 'falha desconhecida'}` })
      return
    }
    setStatus({
      tipo: 'ok',
      texto: `Importado: ${resultado.novas} novas (${resultado.classificadas} já com categoria), ${resultado.duplicadas} já existiam.`,
    })
    carregar()
    router.refresh()
  }

  return (
    <main>
      <h1>Importar extrato</h1>
      <p className="sub">Exporte o arquivo no app ou site do banco e envie aqui.</p>
      <InstituicoesSuportadas />

      <section>
        <h2>1. Tipo de arquivo</h2>
        <div className="alternador" role="radiogroup" aria-label="Tipo de arquivo" aria-required="true">
          {(['conta', 'cartao'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tipoArquivo === t}
              className={tipoArquivo === t ? 'ativo' : ''}
              onClick={() => setTipoArquivo(t)}
            >
              {t === 'conta' ? 'Extrato de conta' : 'Fatura de cartão'}
            </button>
          ))}
        </div>
        {tipoArquivo === '' && <p className="dica">Obrigatório. Se escolher o arquivo antes, o tipo é sugerido pelo cabeçalho.</p>}
      </section>

      <section>
        <h2>2. Arquivo</h2>
        <input type="file" accept=".csv,.xlsx,.txt" onChange={(e) => escolherArquivo(e.target.files?.[0] ?? null)} />
        {detectado === null && <p className="erro">Formato não reconhecido.</p>}
        {detectado && !divergente && (
          <p className="dica">Detectado: {ROTULO_TIPO_ARQUIVO[detectado]}.</p>
        )}
        {arquivo?.name.toLowerCase().endsWith('.xlsx') && (
          <p className="dica">Arquivo .xlsx — confirme o tipo acima, a detecção automática só olha o CSV.</p>
        )}
        {divergente && (
          <p className="erro">
            Você escolheu {ROTULO_TIPO_ARQUIVO[tipoArquivo as TipoArquivo]}, mas o arquivo parece ser{' '}
            {ROTULO_TIPO_ARQUIVO[detectado!]}.{' '}
            <button type="button" className="botao-link" onClick={() => setTipoArquivo(detectado!)}>
              Trocar para {ROTULO_TIPO_ARQUIVO[detectado!]}
            </button>
          </p>
        )}
      </section>

      {tipoArquivo !== '' && (
        <section>
          <h2>3. {tipoArquivo === 'cartao' ? 'Cartão' : 'Conta'}</h2>
          {!criandoConta ? (
            <div className="form-conta">
              <select value={contaId} onChange={(e) => setContaId(e.target.value)}>
                {contas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome} ({c.instituicao})
                  </option>
                ))}
              </select>
              <button type="button" className="botao-secundario" onClick={() => setCriandoConta(true)}>
                + Novo {tipoArquivo === 'cartao' ? 'cartão' : 'conta'}
              </button>
            </div>
          ) : (
            <div className="form-conta">
              <input
                placeholder={tipoArquivo === 'cartao' ? 'Nome (ex: Nubank cartão)' : 'Nome (ex: Nubank corrente)'}
                value={nomeConta}
                onChange={(e) => setNomeConta(e.target.value)}
              />
              <input placeholder="Instituição (ex: Nubank)" value={instituicao} onChange={(e) => setInstituicao(e.target.value)} />
              {TIPOS_CONTA[tipoArquivo].length > 1 && (
                <select value={tipoConta} onChange={(e) => setTipoConta(e.target.value as TipoConta)}>
                  {TIPOS_CONTA[tipoArquivo].map((t) => (
                    <option key={t.valor} value={t.valor}>
                      {t.rotulo}
                    </option>
                  ))}
                </select>
              )}
              <button type="button" onClick={criarConta} disabled={!nomeConta.trim() || !instituicao.trim()}>
                Salvar
              </button>
              {contas.length > 0 && (
                <button type="button" className="botao-secundario" onClick={() => setCriandoConta(false)}>
                  Cancelar
                </button>
              )}
            </div>
          )}

          {tipoArquivo === 'cartao' && (
            <div className="campo-vencimento">
              <label>
                Vencimento da fatura
                <input type="date" value={vencimento} onChange={(e) => setVencimento(e.target.value)} required />
              </label>
              <p className="dica">
                As compras aparecem na data em que foram feitas, e as parcelas no mês anterior ao vencimento — o
                mês de consumo da fatura. O total só sai do caixa no mês do vencimento.{' '}
                {arquivo?.name.toLowerCase().endsWith('.txt')
                  ? 'O TXT do Banco do Brasil não traz essa data: confira no app do banco.'
                  : 'O Nubank já coloca essa data no nome do arquivo.'}
              </p>
            </div>
          )}
        </section>
      )}

      <section className="acao-importar">
        <button type="button" onClick={importar} disabled={!podeImportar}>
          Importar
        </button>
        {status && <p className={status.tipo === 'erro' ? 'erro' : status.tipo === 'ok' ? 'positivo' : 'dica'}>{status.texto}</p>}
      </section>

      <ImportacoesFeitas
        lista={importacoes}
        aoDesfazer={() => {
          setStatus(null)
          carregar()
          router.refresh()
        }}
      />
    </main>
  )
}
