import Link from 'next/link'
import { asc } from 'drizzle-orm'
import { db } from '@/lib/db'
import { categoria as categoriaTabela } from '@/lib/db/schema'
import { buscarDespesas, buscarCategoriasDespesa, categoriasSelecionaveisDespesa, agruparPorCategoria } from '@/lib/despesas'
import { limitesDoMes } from '@/lib/orcamento'
import { resolverMes, rotuloMes } from '@/lib/periodo'
import { formatarCentavos } from '@/lib/formato'
import { corDaCategoria } from '@/lib/cores'
import GraficoBarrasCategorias from '@/components/GraficoBarrasCategorias'
import MedidorOrcamento from '@/components/MedidorOrcamento'
import LinhaTransacao from '@/components/LinhaTransacao'
import PainelIgnoradas from '@/components/PainelIgnoradas'
import SeletorMes from '@/components/SeletorMes'

export const dynamic = 'force-dynamic'

export default async function Despesas({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes, meses } = await resolverMes((await searchParams).mes)
  const [linhas, categoriasDespesa, todasCategorias, limites] = await Promise.all([
    buscarDespesas(mes),
    buscarCategoriasDespesa(),
    db.select().from(categoriaTabela).orderBy(asc(categoriaTabela.nome)),
    limitesDoMes(mes),
  ])

  const { porCategoria, semCategoria, ignoradas, totalGeralCentavos, totalCartaoCentavos } = agruparPorCategoria(linhas, categoriasDespesa)
  const categoriasSelecionaveis = categoriasSelecionaveisDespesa(todasCategorias)

  return (
    <main>
      <p>
        <Link href={`/?mes=${mes}`}>← Dashboard</Link>
      </p>
      <div className="topo">
        <div>
          <h1>Despesas</h1>
          <p className="sub">
            {rotuloMes(mes, true)} · {formatarCentavos(totalGeralCentavos)} gastos
            {totalCartaoCentavos > 0 && ` (${formatarCentavos(totalCartaoCentavos)} no cartão, pagos na fatura)`}
            {semCategoria.length > 0 &&
              ` — ${semCategoria.length} transaç${semCategoria.length === 1 ? 'ão' : 'ões'} sem categoria`}
          </p>
        </div>
        <PainelIgnoradas itens={ignoradas} rotuloMes={rotuloMes(mes)} />
      </div>

      <SeletorMes meses={meses} mesSelecionado={mes} caminho="/despesas" />

      {semCategoria.length > 0 && (
        <section>
          <h2>
            <span className="ponto-atencao" /> Precisam de categoria
          </h2>
          <div className="rolagem-tabela">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Descrição</th>
                  <th>Valor</th>
                  <th>Categoria</th>
                </tr>
              </thead>
              <tbody>
                {semCategoria.map((l) => (
                  <tr key={l.id}>
                    <td>{new Date(l.data + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                    <td className="descricao">
                      <span className="ponto-atencao" /> {l.descricaoOriginal}
                      {l.noCartao && <span className="etiqueta etiqueta-cartao">cartão</span>}
                    </td>
                    <td className="negativo">{formatarCentavos(l.valorCentavos)}</td>
                    <td>
                      <LinhaTransacao id={l.id} categoriaIdAtual={null} ignoradaAtual={false} categorias={categoriasSelecionaveis} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section>
        <h2>Gasto por categoria</h2>
        <GraficoBarrasCategorias
          itens={porCategoria.map((p) => ({
            nome: p.categoria.nome,
            totalCentavos: p.totalCentavos,
            corVar: corDaCategoria(p.categoria.corSlot),
          }))}
        />
      </section>

      <section>
        <h2>Orçamento de {rotuloMes(mes)}</h2>
        <p className="dica">Conta o que foi gasto no mês, no débito e no cartão — mesmo o que só será pago na fatura seguinte.</p>
        <div className="medidores">
          {porCategoria
            .filter((p) => {
              const limite = limites.get(p.categoria.id)?.limiteCentavos
              return p.totalCentavos > 0 || (p.categoria.ativa && limite != null)
            })
            .map((p) => {
              const limite = limites.get(p.categoria.id)
              return (
                <MedidorOrcamento
                  key={`${p.categoria.id}-${mes}`}
                  categoriaId={p.categoria.id}
                  nome={p.categoria.nome}
                  corVar={corDaCategoria(p.categoria.corSlot)}
                  gastoCentavos={p.totalCentavos}
                  cartaoCentavos={p.cartaoCentavos}
                  limiteCentavos={limite?.limiteCentavos ?? null}
                  definidoEm={limite?.definidoEm ?? null}
                  mes={mes}
                />
              )
            })}
        </div>
      </section>

      <section>
        <h2>Detalhe</h2>
        {porCategoria
          .filter((p) => p.transacoes.length > 0)
          .sort((a, b) => b.totalCentavos - a.totalCentavos)
          .map((p) => (
            <div className="grupo-categoria" key={p.categoria.id}>
              <div className="grupo-categoria-titulo">
                <span className="ponto-legenda" style={{ background: corDaCategoria(p.categoria.corSlot) }} />
                {p.categoria.nome}
                {!p.categoria.ativa && <span className="etiqueta">desativada</span>}
                <span className="grupo-categoria-total">{formatarCentavos(p.totalCentavos)}</span>
              </div>
              <div className="rolagem-tabela">
                <table className="tabela">
                  <tbody>
                    {p.transacoes.map((t) => (
                      <tr key={t.id}>
                        <td>{new Date(t.data + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                        <td className="descricao">
                          {t.descricaoOriginal}
                          {t.noCartao && <span className="etiqueta etiqueta-cartao">cartão</span>}
                        </td>
                        <td>{t.contaNome}</td>
                        <td className="negativo">{formatarCentavos(t.valorCentavos)}</td>
                        <td>
                          <LinhaTransacao
                            id={t.id}
                            categoriaIdAtual={t.categoriaId}
                            ignoradaAtual={t.ignorada}
                            categorias={categoriasSelecionaveis}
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
    </main>
  )
}
