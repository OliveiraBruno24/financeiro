import { formatarCentavos } from '@/lib/formato'
import { rotuloMes } from '@/lib/mes'
import type { FaturaDoMes } from '@/lib/fatura'

function dataBR(iso: string) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('pt-BR')
}

/** Faturas que vencem no mês: o total entra como despesa de caixa; as compras ficam no detalhe. */
export default function FaturasDoMes({ faturas }: { faturas: FaturaDoMes[] }) {
  if (faturas.length === 0) return null

  return (
    <section>
      <h2>Faturas a pagar</h2>
      <div className="faturas">
        {faturas.map((f) => {
          const meses = [...new Set(f.compras.map((c) => c.data.slice(0, 7)))].sort()
          const consideradas = f.compras.filter((c) => !c.ignorada && !c.neutra)
          return (
            <details className="fatura" key={f.id}>
              <summary>
                <span className="fatura-titulo">
                  <strong>{f.contaNome}</strong>
                  <small>
                    vence {dataBR(f.vencimento)} · {consideradas.length} compra{consideradas.length === 1 ? '' : 's'}
                    {meses.length > 0 && ` de ${meses.map((m) => rotuloMes(m)).join(', ')}`}
                  </small>
                </span>
                <strong className={f.totalCentavos <= 0 ? 'negativo' : 'positivo'}>
                  {formatarCentavos(f.totalCentavos)}
                </strong>
              </summary>
              <div className="rolagem-tabela">
                <table className="tabela">
                  <tbody>
                    {f.compras.map((c) => (
                      <tr key={c.id} className={c.ignorada || c.neutra ? 'ignorada' : ''}>
                        <td>{dataBR(c.data)}</td>
                        <td className="descricao">{c.descricaoOriginal}</td>
                        <td>{c.categoriaNome ?? <span className="vazio">sem categoria</span>}</td>
                        <td className={c.valorCentavos >= 0 ? 'positivo' : 'negativo'}>
                          {formatarCentavos(c.valorCentavos)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="dica">
                Categorize e ignore as compras na data em que foram feitas (aba {meses.map((m) => rotuloMes(m)).join(', ')}).
                Linhas apagadas não entram no total.
              </p>
            </details>
          )
        })}
      </div>
    </section>
  )
}
