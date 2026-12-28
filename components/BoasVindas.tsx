'use client'

import { useEffect, useState } from 'react'
import { identificarPessoa, iniciarAnalytics } from '@/lib/analytics'
import { EVENTO_TROCAR_NOME, lerApelido, salvarApelido } from '@/lib/apelido'

/**
 * Pergunta o nome na primeira abertura (e quando a pessoa pede para trocar no
 * menu) e mostra o aviso do que é medido. Quem já usava uma versão sem esta
 * tela também passa por ela uma vez, então todo mundo vê o aviso.
 */
export default function BoasVindas() {
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState('')
  const [primeiraVez, setPrimeiraVez] = useState(true)

  useEffect(() => {
    iniciarAnalytics()
    const salvo = lerApelido()
    if (salvo) identificarPessoa(salvo)
    else setAberto(true)

    function trocar() {
      setNome(lerApelido() ?? '')
      setPrimeiraVez(false)
      setAberto(true)
    }
    window.addEventListener(EVENTO_TROCAR_NOME, trocar)
    return () => window.removeEventListener(EVENTO_TROCAR_NOME, trocar)
  }, [])

  if (!aberto) return null
  const limpo = nome.trim()

  return (
    <div className="boas-vindas-fundo">
      <form
        className="boas-vindas"
        role="dialog"
        aria-modal="true"
        aria-labelledby="boas-vindas-titulo"
        onSubmit={(e) => {
          e.preventDefault()
          if (!limpo) return
          salvarApelido(limpo)
          identificarPessoa(limpo)
          setAberto(false)
        }}
      >
        <h1 id="boas-vindas-titulo">{primeiraVez ? 'Boas-vindas ao Cofre' : 'Trocar nome'}</h1>
        <label htmlFor="boas-vindas-nome">Como podemos te chamar?</label>
        <input
          id="boas-vindas-nome"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          maxLength={40}
          autoFocus
          autoComplete="off"
          placeholder="Seu nome ou apelido"
        />
        <p className="dica">
          Seus dados financeiros ficam só neste computador. Para o estudo de produto, medimos em que telas você
          entra, onde clica e quanto tempo usa o app. Nunca enviamos valores, descrições de lançamentos ou saldos.
        </p>
        <div className="boas-vindas-acoes">
          {!primeiraVez && (
            <button type="button" className="botao botao-secundario" onClick={() => setAberto(false)}>
              Cancelar
            </button>
          )}
          <button className="botao" disabled={!limpo}>
            {primeiraVez ? 'Começar' : 'Salvar'}
          </button>
        </div>
      </form>
    </div>
  )
}
