import { corDoMedidor } from '@/lib/cores'
import { formatarCentavos } from '@/lib/formato'

type Item = {
  nome: string
  corVar: string
  gastoCentavos: number
  limiteCentavos: number
}

type Props = {
  itens: Item[]
  limiteTotalCentavos: number
  gastoOrcadoCentavos: number
  pctUsado: number | null
}

/**
 * Orçamento do mês só de leitura, pro dashboard. O medidor editável
 * (`MedidorOrcamento`) continua sendo o de `/despesas`: aqui a pergunta é
 * "como estou indo?", e um campo de edição no meio de um painel de gráficos
 * convida a mexer em limite sem estar olhando o gasto que o justifica.
 */
export default function GraficoOrcamento({ itens, limiteTotalCentavos, gastoOrcadoCentavos, pctUsado }: Props) {
  if (pctUsado == null) {
    return <p className="vazio">Nenhuma categoria com limite definido ainda.</p>
  }

  const restanteCentavos = limiteTotalCentavos - gastoOrcadoCentavos

  return (
    <div className="orcamento-resumo">
      <div className="orcamento-numeros">
        <div>
          <span>Orçado</span>
          <strong>{formatarCentavos(limiteTotalCentavos)}</strong>
        </div>
        <div>
          <span>Já gasto</span>
          <strong className="negativo">{formatarCentavos(gastoOrcadoCentavos)}</strong>
        </div>
        <div>
          <span>Usado</span>
          <strong style={{ color: corDoMedidor(pctUsado) }}>{pctUsado}%</strong>
        </div>
      </div>

      <div
        className="medidor-trilha"
        role="img"
        aria-label={`${pctUsado}% do orçamento total de ${formatarCentavos(limiteTotalCentavos)}`}
      >
        <div
          className="medidor-preenchimento"
          style={{ width: `${Math.min(pctUsado, 100)}%`, background: corDoMedidor(pctUsado) }}
        />
      </div>

      <p className="orcamento-resumo-nota">
        {restanteCentavos >= 0
          ? `${formatarCentavos(restanteCentavos)} livres`
          : `estourou em ${formatarCentavos(Math.abs(restanteCentavos))}`}
      </p>

      <div className="medidores-compactos">
        {itens.map((item) => {
          const pct = Math.round((item.gastoCentavos / item.limiteCentavos) * 100)
          return (
            <div className="medidor-compacto" key={item.nome}>
              <div className="medidor-cabecalho">
                <span className="medidor-rotulo">
                  <span className="ponto-legenda" style={{ background: item.corVar }} />
                  {item.nome}
                </span>
                <span className="medidor-compacto-valor">
                  {formatarCentavos(item.gastoCentavos)} <small>de {formatarCentavos(item.limiteCentavos)}</small>
                </span>
              </div>
              <div
                className="medidor-trilha"
                role="img"
                aria-label={`${item.nome}: ${pct}% do limite de ${formatarCentavos(item.limiteCentavos)}`}
              >
                <div
                  className="medidor-preenchimento"
                  style={{ width: `${Math.min(pct, 100)}%`, background: corDoMedidor(pct) }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
