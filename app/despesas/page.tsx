import { asc } from 'drizzle-orm'
import { db } from '@/lib/db'
import { categoria as categoriaTabela } from '@/lib/db/schema'
import { buscarDespesas, buscarCategoriasDespesa, categoriasSelecionaveisDespesa, agruparPorCategoria } from '@/lib/despesas'
import { buscarPrevistas, mesesPorTransacao, totalPrevisto } from '@/lib/recorrencia'
import { limitesDoMes, maiorGasto, montarOrcamento, resumirOrcamento } from '@/lib/orcamento'
import { resolverMes, rotuloMes } from '@/lib/periodo'
import { formatarCentavos } from '@/lib/formato'
import { corDaCategoria } from '@/lib/cores'
import LinhaOrcamento from '@/components/LinhaOrcamento'
import ResumoOrcamento from '@/components/ResumoOrcamento'
import Destaque from '@/components/Destaque'
import LinhaTransacao from '@/components/LinhaTransacao'
import PainelIgnoradas from '@/components/PainelIgnoradas'
import DetalheCartao from '@/components/DetalheCartao'
import RemoverPrevista from '@/components/RemoverPrevista'
import SeletorMes from '@/components/SeletorMes'

export const dynamic = 'force-dynamic'

/**
 * Parcela prevista não é linha de `transacao` (D32): não dá pra categorizar nem
 * ignorar aqui. Quem manda é a parcela real — mudar a categoria dela vale
 * daquele mês em diante (D31), inclusive pra esta.
 */
function ParcelaPrevistaNota({ dataOrigem }: { dataOrigem: string }) {
  return <small className="nota-prevista">segue a parcela de {rotuloMes(dataOrigem.slice(0, 7))}</small>
}

export default async function Despesas({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; destaque?: string }>
}) {
  const parametros = await searchParams
  const { mes, meses } = await resolverMes(parametros.mes)
  const [linhas, categoriasDespesa, todasCategorias, limites, previstas] = await Promise.all([
    buscarDespesas(mes),
    buscarCategoriasDespesa(),
    db.select().from(categoriaTabela).orderBy(asc(categoriaTabela.nome)),
    limitesDoMes(mes),
    buscarPrevistas(mes),
  ])
  // Uma consulta só pros dois usos: o seletor nas linhas do mês e o "×" dos previstos.
  const recorrencias = await mesesPorTransacao([
    ...new Set([...linhas.map((l) => l.id), ...previstas.map((p) => p.transacaoId)]),
  ])
  const previstoCentavos = totalPrevisto(previstas)

  const { porCategoria, semCategoria, ignoradas, totalGeralCentavos, totalCartaoCentavos, noCartao } = agruparPorCategoria(
    linhas,
    categoriasDespesa
  )
  // Mesmo array da soma do card: o painel lista exatamente o que compõe "inclui R$ X no cartão".
  const categoriaPorId = new Map(categoriasDespesa.map((c) => [c.id, c]))
  const itensCartao = noCartao.map((l) => {
    const cat = l.categoriaId ? categoriaPorId.get(l.categoriaId) : undefined
    return {
      id: l.id,
      data: l.data,
      descricao: l.descricaoOriginal,
      valorCentavos: l.valorCentavos,
      contaNome: l.contaNome,
      categoriaNome: cat?.nome ?? null,
      corVar: cat ? corDaCategoria(cat.corSlot) : null,
      prevista: l.prevista !== null,
      faturaVencimento: l.faturaVencimento ?? null,
    }
  })
  const categoriasSelecionaveis = categoriasSelecionaveisDespesa(todasCategorias)
  // Uma lista só: gráfico de gasto por categoria e medidor de limite são a mesma linha.
  const itens = montarOrcamento(porCategoria, limites)
  const escalaCentavos = maiorGasto(itens)
  // Mesmo conjunto das linhas: o contador soma exatamente o que está listado abaixo dele.
  const resumo = resumirOrcamento(itens, limites)

  return (
    <main>
      <Destaque alvo={parametros.destaque} />

      <div className="topo">
        <div>
          <h1>Despesas</h1>
          <p className="sub">
            {rotuloMes(mes, true)}
            {semCategoria.length > 0 &&
              ` — ${semCategoria.length} transaç${semCategoria.length === 1 ? 'ão' : 'ões'} sem categoria`}
          </p>
        </div>
        <PainelIgnoradas itens={ignoradas} rotuloMes={rotuloMes(mes)} />
      </div>

      <SeletorMes meses={meses} mesSelecionado={mes} caminho="/despesas" />

      <section className="cartoes">
        <div className="cartao" id="cartao-gastos">
          <span>Gastos</span>
          <strong className="negativo">{formatarCentavos(totalGeralCentavos)}</strong>
          {totalCartaoCentavos > 0 && (
            <DetalheCartao itens={itensCartao} totalCentavos={totalCartaoCentavos} rotuloMes={rotuloMes(mes)} />
          )}
        </div>
        <div className="cartao" id="cartao-previstos">
          <span>Previstos</span>
          <strong className="valor-previsto">{formatarCentavos(previstoCentavos)}</strong>
          {previstas.length > 0 && (
            <small className="cartao-nota">
              {previstas.length} despesa{previstas.length === 1 ? '' : 's'} recorrente
              {previstas.length === 1 ? '' : 's'} ainda por cair
            </small>
          )}
        </div>
      </section>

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
                      {l.prevista && <span className="etiqueta">a importar</span>}
                    </td>
                    <td className="negativo">{formatarCentavos(l.valorCentavos)}</td>
                    <td>
                      {l.prevista ? (
                        <ParcelaPrevistaNota dataOrigem={l.prevista.dataOrigem} />
                      ) : (
                        <LinhaTransacao
                          id={l.id}
                          categoriaIdAtual={null}
                          ignoradaAtual={false}
                          categorias={categoriasSelecionaveis}
                          recorrencia={{ dataOrigem: l.data, meses: recorrencias.get(l.id) ?? [] }}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section id="secao-orcamento">
        <h2>Orçamento de {rotuloMes(mes)}</h2>
        <p className="dica">Conta o que foi gasto no mês, no débito e no cartão — mesmo o que só será pago na fatura seguinte.</p>

        <ResumoOrcamento {...resumo} />

        {itens.length === 0 ? (
          <p className="vazio">Nenhuma despesa categorizada em {rotuloMes(mes)}.</p>
        ) : (
          <div className="orcamento-lista">
            {itens.map((p) => (
              <LinhaOrcamento
                key={`${p.categoria.id}-${mes}`}
                categoriaId={p.categoria.id}
                nome={p.categoria.nome}
                corVar={corDaCategoria(p.categoria.corSlot)}
                ativa={p.categoria.ativa}
                gastoCentavos={p.totalCentavos}
                cartaoCentavos={p.cartaoCentavos}
                limiteCentavos={p.limite?.limiteCentavos ?? null}
                definidoEm={p.limite?.definidoEm ?? null}
                mes={mes}
                maiorGastoCentavos={escalaCentavos}
              >
                {p.transacoes.length > 0 ? (
                  <div className="rolagem-tabela">
                    <table className="tabela">
                      <tbody>
                        {p.transacoes.map((t) => (
                          <tr key={t.id}>
                            <td>{new Date(t.data + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                            <td className="descricao">
                              {t.descricaoOriginal}
                              {t.noCartao && <span className="etiqueta etiqueta-cartao">cartão</span>}
                              {t.prevista && <span className="etiqueta">a importar</span>}
                            </td>
                            <td>{t.contaNome}</td>
                            <td className="negativo">{formatarCentavos(t.valorCentavos)}</td>
                            <td>
                              {t.prevista ? (
                                <ParcelaPrevistaNota dataOrigem={t.prevista.dataOrigem} />
                              ) : (
                                <LinhaTransacao
                                  id={t.id}
                                  categoriaIdAtual={t.categoriaId}
                                  ignoradaAtual={t.ignorada}
                                  categorias={categoriasSelecionaveis}
                                  recorrencia={{ dataOrigem: t.data, meses: recorrencias.get(t.id) ?? [] }}
                                />
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </LinhaOrcamento>
            ))}
          </div>
        )}
      </section>

      {previstas.length > 0 && (
        <section>
          <h2>Previstos</h2>
          <p className="dica">
            Despesas marcadas como recorrentes que são esperadas em {rotuloMes(mes)}. Não é dinheiro que saiu: fica
            fora do total gasto e do orçamento até o extrato do mês ser importado.
          </p>
          <div className="rolagem-tabela">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Quando</th>
                  <th>Descrição</th>
                  <th>Conta</th>
                  <th>Valor</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {previstas.map((p) => (
                  <tr key={p.transacaoId} className="prevista">
                    <td>dia {p.diaEsperado}</td>
                    <td className="descricao">
                      {p.categoriaNome && (
                        <span className="ponto-legenda" style={{ background: corDaCategoria(p.categoriaCorSlot) }} />
                      )}
                      {p.descricao}
                      <span className="etiqueta">previsto</span>
                    </td>
                    <td>{p.contaNome}</td>
                    <td className="negativo">{formatarCentavos(p.valorCentavos)}</td>
                    <td>
                      <RemoverPrevista
                        id={p.transacaoId}
                        mes={mes}
                        meses={recorrencias.get(p.transacaoId) ?? []}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="total-previsto">
            Total previsto em {rotuloMes(mes)}: <strong>{formatarCentavos(previstoCentavos)}</strong>
          </p>
        </section>
      )}
    </main>
  )
}
