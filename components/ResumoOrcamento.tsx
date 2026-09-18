import { corDoMedidor } from '@/lib/cores'
import { formatarCentavos } from '@/lib/formato'
import type { ResumoOrcamento as Resumo } from '@/lib/orcamento'

/**
 * Contador do orçamento do mês: total orçado, total gasto e quanto disso já foi.
 * O mesmo bloco no dashboard e em `/despesas` — o número é o mesmo nas duas
 * telas (D29), então o desenho também é.
 *
 * Sem limite nenhum definido não há denominador, e um contador sem denominador
 * não diz nada: a seção segue só com as barras por categoria.
 */
export default function ResumoOrcamento({
  limiteTotalCentavos,
  gastoOrcadoCentavos,
  gastoForaCentavos,
  pctUsado,
}: Resumo) {
  if (pctUsado == null) return null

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
        {gastoForaCentavos > 0 &&
          ` · ${formatarCentavos(gastoForaCentavos)} gastos em categoria sem limite, fora desta conta`}
      </p>
    </div>
  )
}
