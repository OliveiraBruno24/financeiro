import { formatarCentavos } from '@/lib/formato'

type Item = {
  nome: string
  totalCentavos: number
  corVar: string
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
        <div className="grafico-barra-linha" key={item.nome}>
          <span className="grafico-barra-rotulo">
            <span className="ponto-legenda" style={{ background: item.corVar }} />
            {item.nome}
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
