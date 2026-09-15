import Link from 'next/link'
import { asc } from 'drizzle-orm'
import { db } from '@/lib/db'
import { categoria } from '@/lib/db/schema'
import { buscarExtrato, calcularResumo, saldoDinheiroAte } from '@/lib/extrato'
import { formatarCentavos } from '@/lib/formato'
import { hojeISO, mesAtual, resolverMes, rotuloMes } from '@/lib/periodo'
import LinhaTransacao from '@/components/LinhaTransacao'
import LancamentoDinheiro from '@/components/LancamentoDinheiro'
import SeletorMes from '@/components/SeletorMes'

export const dynamic = 'force-dynamic'

export default async function Home({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes, meses } = await resolverMes((await searchParams).mes)
  const [linhas, categorias, saldoDinheiro] = await Promise.all([
    buscarExtrato(mes),
    db.select().from(categoria).orderBy(asc(categoria.nome)),
    saldoDinheiroAte(mes),
  ])
  const resumo = calcularResumo(linhas)

  return (
    <main>
      <div className="topo">
        <div>
          <h1>Cofre</h1>
          <p className="sub">
            {rotuloMes(mes, true)} — {linhas.length} transaç{linhas.length === 1 ? 'ão' : 'ões'}
          </p>
        </div>
        <nav className="links-topo">
          <Link href="/categorias">Categorias</Link>
          <Link href="/importar">Importar CSV</Link>
        </nav>
      </div>

      <SeletorMes meses={meses} mesSelecionado={mes} caminho="/" />

      <section className="cartoes">
        <div className="cartao">
          <span>Receitas</span>
          <strong className="positivo">{formatarCentavos(resumo.receitas)}</strong>
        </div>
        <Link href={`/despesas?mes=${mes}`} className="cartao cartao-link">
          <span>Despesas</span>
          <strong className="negativo">{formatarCentavos(resumo.despesas)}</strong>
        </Link>
        <div className="cartao">
          <span>Resultado</span>
          <strong className={resumo.resultado >= 0 ? 'positivo' : 'negativo'}>
            {formatarCentavos(resumo.resultado)}
          </strong>
        </div>
        <div className="cartao">
          <span>Dinheiro físico</span>
          <strong>{formatarCentavos(saldoDinheiro)}</strong>
          <small className="cartao-nota">saldo no fim do mês</small>
        </div>
      </section>

      <section>
        <LancamentoDinheiro
          categorias={categorias}
          dataPadrao={mes === mesAtual() ? hojeISO() : `${mes}-01`}
        />
      </section>

      <section>
        <h2>Extrato</h2>
        {linhas.length === 0 ? (
          <p className="vazio">Nenhuma transação em {rotuloMes(mes, true).toLowerCase()}.</p>
        ) : (
          <div className="rolagem-tabela">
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
                        podeExcluir={l.origem === 'manual'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  )
}
