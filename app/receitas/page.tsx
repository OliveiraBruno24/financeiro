import Link from 'next/link'
import { db } from '@/lib/db'
import { categoria as categoriaTabela } from '@/lib/db/schema'
import { asc } from 'drizzle-orm'
import { buscarReceitas, buscarCategoriasReceita } from '@/lib/receitas'
import { agruparPorCategoria } from '@/lib/despesas'
import { resolverMes, rotuloMes } from '@/lib/periodo'
import { formatarCentavos } from '@/lib/formato'
import { corDaCategoria } from '@/lib/cores'
import GraficoBarrasCategorias from '@/components/GraficoBarrasCategorias'
import LinhaTransacao from '@/components/LinhaTransacao'
import PainelIgnoradas from '@/components/PainelIgnoradas'
import SeletorMes from '@/components/SeletorMes'

export const dynamic = 'force-dynamic'

export default async function Receitas({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes, meses } = await resolverMes((await searchParams).mes)
  const [linhas, categoriasReceita, todasCategorias] = await Promise.all([
    buscarReceitas(mes),
    buscarCategoriasReceita(),
    db.select().from(categoriaTabela).orderBy(asc(categoriaTabela.nome)),
  ])

  const { porCategoria, semCategoria, ignoradas, totalGeralCentavos } = agruparPorCategoria(linhas, categoriasReceita)

  return (
    <main>
      <p>
        <Link href={`/?mes=${mes}`}>← Dashboard</Link>
      </p>
      <div className="topo">
        <div>
          <h1>Receitas</h1>
          <p className="sub">
            {rotuloMes(mes, true)} · {formatarCentavos(totalGeralCentavos)} recebidos
            {semCategoria.length > 0 &&
              ` — ${semCategoria.length} transaç${semCategoria.length === 1 ? 'ão' : 'ões'} sem categoria`}
          </p>
        </div>
        <PainelIgnoradas itens={ignoradas} rotuloMes={rotuloMes(mes)} tipoLabel="receita" />
      </div>

      <SeletorMes meses={meses} mesSelecionado={mes} caminho="/receitas" />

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
                    </td>
                    <td className="positivo">{formatarCentavos(l.valorCentavos)}</td>
                    <td>
                      <LinhaTransacao id={l.id} categoriaIdAtual={null} ignoradaAtual={false} categorias={todasCategorias} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section>
        <h2>Receita por categoria</h2>
        <GraficoBarrasCategorias
          itens={porCategoria.map((p) => ({
            nome: p.categoria.nome,
            totalCentavos: p.totalCentavos,
            corVar: corDaCategoria(p.categoria.corSlot),
          }))}
          vazioLabel="Nenhuma receita categorizada ainda."
        />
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
                        <td className="descricao">{t.descricaoOriginal}</td>
                        <td>{t.contaNome}</td>
                        <td className="positivo">{formatarCentavos(t.valorCentavos)}</td>
                        <td>
                          <LinhaTransacao
                            id={t.id}
                            categoriaIdAtual={t.categoriaId}
                            ignoradaAtual={t.ignorada}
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
    </main>
  )
}
