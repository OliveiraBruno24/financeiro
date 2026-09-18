import { asc } from 'drizzle-orm'
import { db } from '@/lib/db'
import { categoria as categoriaTabela } from '@/lib/db/schema'
import { buscarDespesas, buscarCategoriasDespesa, categoriasSelecionaveisDespesa, agruparPorCategoria } from '@/lib/despesas'
import { buscarPrevistas, mesesPorTransacao, totalPrevisto } from '@/lib/recorrencia'
import { limitesDoMes, resumirOrcamento } from '@/lib/orcamento'
import { resolverMes, rotuloMes } from '@/lib/periodo'
import { formatarCentavos } from '@/lib/formato'
import { corDaCategoria, corDoMedidor } from '@/lib/cores'
import GraficoBarrasCategorias from '@/components/GraficoBarrasCategorias'
import MedidorOrcamento from '@/components/MedidorOrcamento'
import AtalhoCategoria from '@/components/AtalhoCategoria'
import Destaque from '@/components/Destaque'
import GrupoColapsavel from '@/components/GrupoColapsavel'
import LinhaTransacao from '@/components/LinhaTransacao'
import PainelIgnoradas from '@/components/PainelIgnoradas'
import RemoverPrevista from '@/components/RemoverPrevista'
import SeletorMes from '@/components/SeletorMes'

export const dynamic = 'force-dynamic'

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

  const { porCategoria, semCategoria, ignoradas, totalGeralCentavos, totalCartaoCentavos } = agruparPorCategoria(linhas, categoriasDespesa)
  const categoriasSelecionaveis = categoriasSelecionaveisDespesa(todasCategorias)
  // Categoria entra no orçamento se gastou algo, ou se está ativa e tem limite.
  const medidores = porCategoria.filter((p) => {
    const limite = limites.get(p.categoria.id)?.limiteCentavos
    return p.totalCentavos > 0 || (p.categoria.ativa && limite != null)
  })
  // Mesmo conjunto dos medidores: o contador soma exatamente o que está listado abaixo dele.
  const resumo = resumirOrcamento(medidores, limites)
  const restanteCentavos = resumo.limiteTotalCentavos - resumo.gastoOrcadoCentavos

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
            <small className="cartao-nota">
              inclui {formatarCentavos(totalCartaoCentavos)} no cartão, pagos na fatura
            </small>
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
                    </td>
                    <td className="negativo">{formatarCentavos(l.valorCentavos)}</td>
                    <td>
                      <LinhaTransacao
                        id={l.id}
                        categoriaIdAtual={null}
                        ignoradaAtual={false}
                        categorias={categoriasSelecionaveis}
                        recorrencia={{ dataOrigem: l.data, meses: recorrencias.get(l.id) ?? [] }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section id="secao-categorias">
        <h2>Gasto por categoria</h2>
        <GraficoBarrasCategorias
          itens={porCategoria.map((p) => ({
            nome: p.categoria.nome,
            totalCentavos: p.totalCentavos,
            corVar: corDaCategoria(p.categoria.corSlot),
            id: `grafico-${p.categoria.id}`,
            alvoId: `detalhe-${p.categoria.id}`,
          }))}
        />
      </section>

      <section id="secao-orcamento">
        <h2>Orçamento de {rotuloMes(mes)}</h2>
        <p className="dica">Conta o que foi gasto no mês, no débito e no cartão — mesmo o que só será pago na fatura seguinte.</p>

        {resumo.pctUsado != null && (
          <div className="orcamento-resumo">
            <div className="orcamento-numeros">
              <div>
                <span>Orçado</span>
                <strong>{formatarCentavos(resumo.limiteTotalCentavos)}</strong>
              </div>
              <div>
                <span>Já gasto</span>
                <strong className="negativo">{formatarCentavos(resumo.gastoOrcadoCentavos)}</strong>
              </div>
              <div>
                <span>Usado</span>
                <strong style={{ color: corDoMedidor(resumo.pctUsado) }}>{resumo.pctUsado}%</strong>
              </div>
            </div>
            <div
              className="medidor-trilha"
              role="img"
              aria-label={`${resumo.pctUsado}% do orçamento total de ${formatarCentavos(resumo.limiteTotalCentavos)}`}
            >
              <div
                className="medidor-preenchimento"
                style={{ width: `${Math.min(resumo.pctUsado, 100)}%`, background: corDoMedidor(resumo.pctUsado) }}
              />
            </div>
            <p className="orcamento-resumo-nota">
              {restanteCentavos >= 0
                ? `${formatarCentavos(restanteCentavos)} livres`
                : `estourou em ${formatarCentavos(Math.abs(restanteCentavos))}`}
              {resumo.gastoForaCentavos > 0 &&
                ` · ${formatarCentavos(resumo.gastoForaCentavos)} gastos em categoria sem limite, fora desta conta`}
            </p>
          </div>
        )}

        <div className="medidores">
          {medidores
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

      {porCategoria.some((p) => p.transacoes.length > 0) && (
        <section>
          <h2>Detalhe</h2>
          {porCategoria
          .filter((p) => p.transacoes.length > 0)
          .sort((a, b) => b.totalCentavos - a.totalCentavos)
          .map((p) => (
            <GrupoColapsavel
              key={p.categoria.id}
              id={`detalhe-${p.categoria.id}`}
              titulo={
                <>
                  <span className="ponto-legenda" style={{ background: corDaCategoria(p.categoria.corSlot) }} />
                  <AtalhoCategoria
                    alvo={`grafico-${p.categoria.id}`}
                    titulo={`Ir para ${p.categoria.nome} no gráfico`}
                    bloco="center"
                  >
                    {p.categoria.nome}
                  </AtalhoCategoria>
                  {!p.categoria.ativa && <span className="etiqueta">desativada</span>}
                  <span className="grupo-categoria-total">{formatarCentavos(p.totalCentavos)}</span>
                </>
              }
            >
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
                            recorrencia={{ dataOrigem: t.data, meses: recorrencias.get(t.id) ?? [] }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </GrupoColapsavel>
            ))}
        </section>
      )}
    </main>
  )
}
