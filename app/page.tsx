import Link from 'next/link'
import { agruparPorCategoria, buscarCategoriasDespesa, buscarDespesas } from '@/lib/despesas'
import { buscarCategoriasReceita, buscarReceitas } from '@/lib/receitas'
import { buscarPrevistas, totalPrevisto } from '@/lib/recorrencia'
import { carteiraDoMes } from '@/lib/extrato'
import { limitesDoMes, resumirOrcamento } from '@/lib/orcamento'
import { corDaCategoria } from '@/lib/cores'
import { formatarCentavos } from '@/lib/formato'
import { resolverMes, rotuloMes } from '@/lib/periodo'
import GraficoBarrasCategorias from '@/components/GraficoBarrasCategorias'
import GraficoOrcamento from '@/components/GraficoOrcamento'
import SeletorMes from '@/components/SeletorMes'

export const dynamic = 'force-dynamic'

/**
 * Dashboard: só os gráficos do mês, e cada pedaço é um atalho pra tela que
 * explica aquele número. O detalhe linha a linha mudou de endereço — vive em
 * `/detalhamento`, junto do extrato e do lançamento de dinheiro físico.
 *
 * Tudo aqui é a visão de CONSUMO (D22), a mesma de `/despesas`: é ela que o
 * clique abre, e dois totais diferentes com o mesmo rótulo em duas telas
 * seguidas seria o jeito mais rápido de perder a confiança no painel.
 */
export default async function Dashboard({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes, meses } = await resolverMes((await searchParams).mes)
  const [despesas, categoriasDespesa, receitas, categoriasReceita, previstas, carteira, limites] = await Promise.all([
    buscarDespesas(mes),
    buscarCategoriasDespesa(),
    buscarReceitas(mes),
    buscarCategoriasReceita(),
    buscarPrevistas(mes),
    carteiraDoMes(mes),
    limitesDoMes(mes),
  ])

  const gastos = agruparPorCategoria(despesas, categoriasDespesa)
  const entradas = agruparPorCategoria(receitas, categoriasReceita)
  const previstoCentavos = totalPrevisto(previstas)
  // A sobra em espécie dos meses anteriores é dinheiro que ele tem na mão agora,
  // mas não é receita deste mês — por isso entra somada e discriminada embaixo.
  const entrouCentavos = entradas.totalGeralCentavos + carteira.transportado

  const orcados = gastos.porCategoria
    .filter((p) => limites.get(p.categoria.id)?.limiteCentavos != null)
    .map((p) => ({
      nome: p.categoria.nome,
      corVar: corDaCategoria(p.categoria.corSlot),
      gastoCentavos: p.totalCentavos,
      limiteCentavos: limites.get(p.categoria.id)!.limiteCentavos!,
    }))
    .sort((a, b) => b.gastoCentavos / b.limiteCentavos - a.gastoCentavos / a.limiteCentavos)
  const resumo = resumirOrcamento(
    gastos.porCategoria.filter((p) => p.totalCentavos > 0 || (p.categoria.ativa && limites.get(p.categoria.id)?.limiteCentavos != null)),
    limites
  )

  return (
    <main>
      <div className="topo">
        <div>
          <h1>Cofre</h1>
          <p className="sub">{rotuloMes(mes, true)}</p>
        </div>
      </div>

      <SeletorMes meses={meses} mesSelecionado={mes} caminho="/" />

      <section className="cartoes">
        <Link href={`/receitas?mes=${mes}`} className="cartao cartao-link">
          <span>Entrou</span>
          <strong className="positivo">{formatarCentavos(entrouCentavos)}</strong>
          {carteira.transportado > 0 && (
            <small className="cartao-nota">
              inclui {formatarCentavos(carteira.transportado)} em dinheiro que sobrou de meses anteriores
            </small>
          )}
        </Link>

        <Link href={`/despesas?mes=${mes}&destaque=cartao-gastos`} className="cartao cartao-link">
          <span>Saiu</span>
          <strong className="negativo">{formatarCentavos(gastos.totalGeralCentavos)}</strong>
          {gastos.totalCartaoCentavos > 0 && (
            <small className="cartao-nota">
              inclui {formatarCentavos(gastos.totalCartaoCentavos)} no cartão, pagos na fatura
            </small>
          )}
        </Link>

        <Link href={`/despesas?mes=${mes}&destaque=cartao-previstos`} className="cartao cartao-link">
          <span>Ainda vai sair</span>
          <strong className="valor-previsto">{formatarCentavos(previstoCentavos)}</strong>
          <small className="cartao-nota">
            {previstas.length === 0
              ? 'nenhuma despesa recorrente prevista'
              : `${previstas.length} despesa${previstas.length === 1 ? '' : 's'} recorrente${
                  previstas.length === 1 ? '' : 's'
                } ainda por cair`}
          </small>
        </Link>
      </section>

      <section>
        <Link href={`/despesas?mes=${mes}&destaque=secao-categorias`} className="bloco-link">
          <h2 className="titulo-secao">
            Gasto por categoria <span className="bloco-link-nota">ver em Despesas →</span>
          </h2>
          <GraficoBarrasCategorias
            itens={gastos.porCategoria.map((p) => ({
              nome: p.categoria.nome,
              totalCentavos: p.totalCentavos,
              corVar: corDaCategoria(p.categoria.corSlot),
            }))}
            vazioLabel={`Nenhuma despesa categorizada em ${rotuloMes(mes)}.`}
          />
        </Link>
      </section>

      <section>
        <Link href={`/despesas?mes=${mes}&destaque=secao-orcamento`} className="bloco-link">
          <h2 className="titulo-secao">
            Orçamento de {rotuloMes(mes)} <span className="bloco-link-nota">ver em Despesas →</span>
          </h2>
          <GraficoOrcamento
            itens={orcados}
            limiteTotalCentavos={resumo.limiteTotalCentavos}
            gastoOrcadoCentavos={resumo.gastoOrcadoCentavos}
            pctUsado={resumo.pctUsado}
          />
        </Link>
      </section>
    </main>
  )
}
