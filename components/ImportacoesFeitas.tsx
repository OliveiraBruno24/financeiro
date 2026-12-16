'use client'

import { useState } from 'react'

export type ImportacaoFeita = {
  id: string
  nomeArquivo: string
  contaNome: string
  lancamentos: number
  importadaEm: string
}

/** Lista das importações, com o desfazer de quem escolheu o arquivo ou a conta errada. */
export default function ImportacoesFeitas({ lista, aoDesfazer }: { lista: ImportacaoFeita[]; aoDesfazer: () => void }) {
  const [confirmando, setConfirmando] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function desfazer(id: string) {
    setOcupado(true)
    setErro(null)
    const r = await fetch(`/api/importar/${id}`, { method: 'DELETE' }).catch(() => null)
    setOcupado(false)
    if (!r?.ok) {
      setErro('Não foi possível desfazer')
      return
    }
    setConfirmando(null)
    aoDesfazer()
  }

  if (lista.length === 0) return null

  return (
    <section>
      <h2>Importações feitas</h2>
      {erro && <p className="erro">{erro}</p>}
      <div className="rolagem-tabela">
        <table className="tabela">
          <thead>
            <tr>
              <th>Arquivo</th>
              <th>Conta</th>
              <th>Lançamentos</th>
              <th>Importado em</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {lista.map((i) => (
              <tr key={i.id}>
                <td className="descricao">{i.nomeArquivo}</td>
                <td>{i.contaNome}</td>
                <td>{i.lancamentos}</td>
                <td>{new Date(i.importadaEm).toLocaleDateString('pt-BR')}</td>
                <td>
                  {confirmando === i.id ? (
                    <span className="confirmar-exclusao">
                      Apagar {i.lancamentos} lançamento{i.lancamentos === 1 ? '' : 's'} e o que você editou neles?
                      <button type="button" className="botao-perigo" onClick={() => desfazer(i.id)} disabled={ocupado}>
                        Apagar
                      </button>
                      <button type="button" className="botao-secundario" onClick={() => setConfirmando(null)}>
                        Cancelar
                      </button>
                    </span>
                  ) : (
                    <button type="button" className="botao-link" onClick={() => setConfirmando(i.id)}>
                      Desfazer
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="dica">Se a conta ficar vazia depois de desfazer, ela é removida junto.</p>
    </section>
  )
}
