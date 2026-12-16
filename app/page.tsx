import Link from 'next/link'
import { db } from '@/lib/db'
import { transacao } from '@/lib/db/schema'
import InstituicoesSuportadas from '@/components/InstituicoesSuportadas'
import { agruparPorCategoria, buscarCategoriasDespesa, buscarDespesas } from '@/lib/despesas'
import { buscarCategoriasReceita, buscarReceitas } from '@/lib/receitas'
import { buscarPrevistas, totalPrevisto } from '@/lib/recorrencia'
import { carteiraDoMes } from '@/lib/extrato'
import { limitesDoMes, maiorGasto, montarOrcamento, resumirOrcamento } from '@/lib/orcamento'
import { corDaCategoria } from '@/lib/cores'
import { formatarCentavos } from '@/lib/formato'
import { resolverMes, rotuloMes } from '@/lib/periodo'
import LinhaOrcamento from '@/components/LinhaOrcamento'
import ResumoOrcamento from '@/components/ResumoOrcamento'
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
  // Primeira abertura: painel zerado não explica nada. Mostra o que dá pra importar.
  if ((await db.select({ id: transacao.id }).from(transacao).limit(1)).length === 0) {
    return (
      <main>
        <h1>Boas-vindas ao Cofre</h1>
        <p className="sub">
          Exporte o extrato da sua conta ou a fatura do cartão de crédito no app do banco, importe aqui e o Cofre
          organiza os gastos por categoria. Seus dados ficam só neste computador.
        </p>
        <section>
          <h2>Instituições que o Cofre já lê</h2>
          <InstituicoesSuportadas />
        </section>
        <section>
          <Link href="/importar" className="botao">
            Importar meu primeiro extrato
          </Link>
        </section>
      </main>
    )
  }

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

  // Mesma lista de `/despesas` (D29): gasto por categoria e orçamento são um bloco só.
  const itens = montarOrcamento(gastos.porCategoria, limites)
  const escalaCentavos = maiorGasto(itens)
  const resumo = resumirOrcamento(itens, limites)
  const semCategoria = gastos.semCategoria.length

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

      {semCategoria > 0 && (
        <p className="aviso-cartao">
          {semCategoria === 1 ? '1 gasto ainda está' : `${semCategoria} gastos ainda estão`} sem categoria.{' '}
          <Link href={`/despesas?mes=${mes}`}>Categorizar agora →</Link>
        </p>
      )}

      <section>
        <Link href={`/despesas?mes=${mes}&destaque=secao-orcamento`} className="bloco-link">
          <h2 className="titulo-secao">
            Orçamento de {rotuloMes(mes)} <span className="bloco-link-nota">ver em Despesas →</span>
          </h2>
          <ResumoOrcamento {...resumo} />
          {itens.length === 0 ? (
            <p className="vazio">Nenhuma despesa categorizada em {rotuloMes(mes)}.</p>
          ) : (
            <div className="orcamento-lista">
              {itens.map((p) => (
                <LinhaOrcamento
                  key={p.categoria.id}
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
                  interativo={false}
                />
              ))}
            </div>
          )}
        </Link>
      </section>

    </main>
  )
}
