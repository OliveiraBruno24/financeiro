import Link from 'next/link'
import { db } from '@/lib/db'
import { categoria } from '@/lib/db/schema'
import { buscarExtrato, calcularResumo, formatarCentavos } from '@/lib/extrato'
import LinhaTransacao from '@/components/LinhaTransacao'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const [linhas, categorias] = await Promise.all([buscarExtrato(), db.select().from(categoria)])
  const resumo = calcularResumo(linhas)

  return (
    <main>
      <h1>Cofre</h1>
      <p className="sub">Extrato importado — {linhas.length} transações</p>

      <section className="cartoes">
        <div className="cartao">
          <span>Receitas</span>
          <strong className="positivo">{formatarCentavos(resumo.receitas)}</strong>
        </div>
        <div className="cartao">
          <span>Despesas</span>
          <strong className="negativo">{formatarCentavos(resumo.despesas)}</strong>
        </div>
        <div className="cartao">
          <span>Resultado</span>
          <strong className={resumo.resultado >= 0 ? 'positivo' : 'negativo'}>
            {formatarCentavos(resumo.resultado)}
          </strong>
        </div>
      </section>

      <p>
        <Link href="/importar">Importar extrato (CSV)</Link>
      </p>

      <section>
        <h2>Extrato</h2>
        {linhas.length === 0 ? (
          <p className="vazio">Nenhuma transação ainda. Importe um CSV pra começar.</p>
        ) : (
          <table className="tabela">
            <thead>
              <tr>
                <th>Data</th>
                <th>Descrição</th>
                <th>Conta</th>
                <th>Valor</th>
                <th>Categoria</th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={l.id} className={l.ignorada ? 'ignorada' : ''}>
                  <td>{new Date(l.data + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                  <td className="descricao">{l.descricaoOriginal}</td>
                  <td>{l.contaNome}</td>
                  <td className={l.valorCentavos >= 0 ? 'positivo' : 'negativo'}>
                    {formatarCentavos(l.valorCentavos)}
                  </td>
                  <td>
                    <LinhaTransacao
                      id={l.id}
                      categoriaIdAtual={l.categoriaId}
                      ignoradaAtual={l.ignorada ?? false}
                      categorias={categorias}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  )
}
