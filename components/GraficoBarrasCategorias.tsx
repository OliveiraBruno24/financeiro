import { formatarCentavos } from '@/lib/formato'
import AtalhoCategoria from '@/components/AtalhoCategoria'

type Item = {
  nome: string
  totalCentavos: number
  corVar: string
  /** id da linha, pra que outra seção consiga rolar até ela. Opcional. */
  id?: string
  /** Se vier, o nome vira atalho que rola até este id. Opcional. */
  alvoId?: string
}

export default function GraficoBarrasCategorias({
  itens,
  vazioLabel = 'Nenhuma despesa categorizada ainda.',
}: {
  itens: Item[]
  vazioLabel?: string
}) {
  const comValor = itens.filter((i) => i.totalCentavos > 0).sort((a, b) => b.totalCentavos - a.totalCentavos)
  const maior = Math.max(...comValor.map((i) => i.totalCentavos), 1)

  if (comValor.length === 0) {
    return <p className="vazio">{vazioLabel}</p>
  }

  return (
    <div className="grafico-barras">
      {comValor.map((item) => (
        <div className="grafico-barra-linha" id={item.id} key={item.nome}>
          <span className="grafico-barra-rotulo">
            <span className="ponto-legenda" style={{ background: item.corVar }} />
            {item.alvoId ? (
              <AtalhoCategoria alvo={item.alvoId} titulo={`Ir para ${item.nome} no detalhe`}>
                {item.nome}
              </AtalhoCategoria>
            ) : (
              item.nome
            )}
          </span>
          <div className="grafico-barra-trilha">
            <div
              className="grafico-barra-preenchimento"
              style={{ width: `${(item.totalCentavos / maior) * 100}%`, background: item.corVar }}
              title={`${item.nome}: ${formatarCentavos(item.totalCentavos)}`}
            />
          </div>
          <span className="grafico-barra-valor">{formatarCentavos(item.totalCentavos)}</span>
        </div>
      ))}
    </div>
  )
}
