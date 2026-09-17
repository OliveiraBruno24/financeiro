import Link from 'next/link'
import { asc } from 'drizzle-orm'
import { db } from '@/lib/db'
import { categoria as categoriaTabela } from '@/lib/db/schema'
import { buscarNeutros, agruparNeutrosPorCategoria } from '@/lib/neutros'
import { resolverMes, rotuloMes } from '@/lib/periodo'
import { formatarCentavos } from '@/lib/formato'
import { corDaCategoria } from '@/lib/cores'
import LinhaTransacao from '@/components/LinhaTransacao'
import SeletorMes from '@/components/SeletorMes'

export const dynamic = 'force-dynamic'

export default async function Neutros({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes, meses } = await resolverMes((await searchParams).mes)
  const [linhas, todasCategorias] = await Promise.all([
    buscarNeutros(mes),
    db.select().from(categoriaTabela).orderBy(asc(categoriaTabela.nome)),
  ])

  const grupos = agruparNeutrosPorCategoria(linhas)

  return (
    <main>
      <p>
        <Link href={`/?mes=${mes}`}>← Dashboard</Link>
      </p>
      <div className="topo">
        <div>
          <h1>Neutros</h1>
          <p className="sub">
            {rotuloMes(mes, true)} · {linhas.length} lançament{linhas.length === 1 ? 'o' : 'os'} que não contam como
            receita nem despesa
          </p>
        </div>
      </div>

      <SeletorMes meses={meses} mesSelecionado={mes} caminho="/neutros" />

      <p className="dica">
        Transferência entre contas, investimento e pagamento de fatura não são ganho nem gasto — o dinheiro só mudou de
        lugar, ou já foi contado em outro lugar. Se algo aqui for despesa ou receita de verdade, troque a categoria e ele
        volta a contar nas telas de despesas e receitas.
      </p>

      {grupos.length === 0 ? (
        <p className="vazio">Nenhum lançamento neutro em {rotuloMes(mes, true).toLowerCase()}.</p>
      ) : (
        <section className="lista-grupos">
          {grupos.map((g) => (
            <div className="grupo-categoria" key={g.categoriaId}>
              <div className="grupo-categoria-titulo">
                <span className="ponto-legenda" style={{ background: corDaCategoria(g.categoriaCorSlot) }} />
                {g.categoriaNome}
                <span className="grupo-categoria-total">
                  {g.saidasCentavos > 0 && <>saídas {formatarCentavos(g.saidasCentavos)}</>}
                  {g.saidasCentavos > 0 && g.entradasCentavos > 0 && ' · '}
                  {g.entradasCentavos > 0 && <>entradas {formatarCentavos(g.entradasCentavos)}</>}
                </span>
              </div>
              <div className="rolagem-tabela">
                <table className="tabela">
                  <tbody>
                    {g.linhas.map((l) => (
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
                            ignoradaAtual={l.ignorada}
                            categorias={todasCategorias}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </section>
      )}
    </main>
  )
}
