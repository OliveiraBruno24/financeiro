import ConectarBanco from '@/components/ConectarBanco'
import { listarItens } from '@/lib/store'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const itens = await listarItens()

  return (
    <main>
      <h1>Cofre</h1>
      <p className="sub">Fase 0 — provando a conexão com a Pluggy</p>

      <section>
        <h2>Conexões</h2>
        {itens.length === 0 ? (
          <p className="vazio">
            Nenhuma conexão ainda. Se você já conectou os bancos no meu.pluggy.ai, rode{' '}
            <code>npm run explorar</code> para descobrir os itemIds existentes.
          </p>
        ) : (
          <ul className="lista">
            {itens.map((i) => (
              <li key={i.itemId}>
                <strong>{i.conectorNome}</strong>
                <span className="pessoa">{i.pessoa}</span>
                <span className="status">{i.ultimoStatus ?? '—'}</span>
                <code>{i.itemId}</code>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <ConectarBanco pessoa="bruno" />
      </section>
    </main>
  )
}
