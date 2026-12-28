'use client'

import { useState } from 'react'
import { registrar } from '@/lib/analytics'

/** Bancos que o Cofre ainda não lê. O voto mede qual importador fazer primeiro. */
const BANCOS = ['Santander', 'Itaú', 'Bradesco', 'Inter', 'Caixa', 'C6 Bank']

export default function PedirBanco() {
  const [votados, setVotados] = useState<string[]>([])

  return (
    <div className="pedir-banco">
      <p className="dica">Seu banco ainda não aparece? Diga qual você quer que o Cofre leia:</p>
      <ul>
        {BANCOS.map((banco) => (
          <li key={banco}>
            {votados.includes(banco) ? (
              <span className="pedir-banco-feito" role="status">
                {banco}: anotado, obrigado
              </span>
            ) : (
              <button
                type="button"
                className="botao botao-secundario"
                onClick={() => {
                  // Só o nome do banco, que é texto fixo do app.
                  registrar('banco_solicitado', { banco })
                  setVotados((lista) => [...lista, banco])
                }}
              >
                Quero o {banco}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
