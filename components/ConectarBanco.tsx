'use client'

import { useEffect, useState } from 'react'
import { PluggyConnect } from 'react-pluggy-connect'

type Props = {
  /** Quem é o dono das contas. RN-003: toda conta pertence a uma pessoa. */
  pessoa?: string
  /** Passe um itemId para ATUALIZAR uma conexão em vez de criar outra (RN-014). */
  itemId?: string
  onPronto?: () => void
}

export default function ConectarBanco({ pessoa = 'bruno', itemId, onPronto }: Props) {
  const [connectToken, setConnectToken] = useState('')
  const [aberto, setAberto] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!aberto) return
    setErro(null)

    // POST, não GET: o token é gerado no servidor e nada sensível trafega.
    fetch('/api/connect-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clientUserId: pessoa, itemId }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.accessToken) setConnectToken(d.accessToken)
        else setErro(d.error ?? 'Resposta sem token')
      })
      .catch(() => setErro('Não foi possível falar com o servidor'))
  }, [aberto, pessoa, itemId])

  if (!aberto) {
    return (
      <button onClick={() => setAberto(true)} className="botao">
        {itemId ? 'Reconectar banco' : 'Conectar banco'}
      </button>
    )
  }

  if (erro) return <p className="erro">{erro}</p>
  if (!connectToken) return <p>Preparando conexão…</p>

  return (
    <PluggyConnect
      connectToken={connectToken}
      // Sandbox só em desenvolvimento — em produção ele só polui a lista de bancos.
      includeSandbox={process.env.NODE_ENV !== 'production'}
      updateItem={itemId}
      onSuccess={async (itemData: { item: { id: string } }) => {
        // O itemId PRECISA ser guardado: a Pluggy não tem endpoint para
        // listar seus itens depois. Perdeu o id, perdeu a conexão.
        await fetch('/api/items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ itemId: itemData.item.id, pessoa }),
        })
        setAberto(false)
        setConnectToken('')
        onPronto?.()
      }}
      onError={(e: unknown) => {
        console.error('Falha na conexão', e)
        setErro('A conexão com o banco falhou. Tente de novo.')
      }}
      onClose={() => {
        setAberto(false)
        setConnectToken('')
      }}
    />
  )
}
