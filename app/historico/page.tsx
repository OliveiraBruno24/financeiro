import Link from 'next/link'
import { buscarHistorico } from '@/lib/finalizacao'
import { formatarCentavos } from '@/lib/formato'
import { rotuloMes } from '@/lib/mes'
import ReabrirMes from '@/components/ReabrirMes'

export const dynamic = 'force-dynamic'

export default async function Historico() {
  const meses = await buscarHistorico()

  return (
    <main>
      <div className="topo">
        <div>
          <h1>Histórico</h1>
          <p className="sub">
            {meses.length === 0
              ? 'Nenhum mês finalizado ainda'
              : `${meses.length} ${meses.length === 1 ? 'mês finalizado' : 'meses finalizados'}`}
          </p>
        </div>
      </div>

      <p className="dica">
        Mês finalizado sai das abas da tela principal, mas continua inteiro aqui. &quot;Reavaliar&quot; devolve ele pra
        tela principal — nada foi apagado ao finalizar.
      </p>

      {meses.length === 0 ? (
        <p className="vazio">
          Quando você finalizar um mês no <Link href="/detalhamento">detalhamento</Link>, ele aparece aqui.
        </p>
      ) : (
        <div className="rolagem-tabela">
          <table className="tabela">
            <thead>
              <tr>
                <th>Mês</th>
                <th>Lançamentos</th>
                <th>Receitas</th>
                <th>Despesas</th>
                <th>Finalizado em</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {meses.map((m) => (
                <tr key={m.mes}>
                  <td>
                    <Link href={`/detalhamento?mes=${m.mes}`}>{rotuloMes(m.mes, true)}</Link>
                  </td>
                  <td>{m.transacoes}</td>
                  <td className="positivo">{formatarCentavos(m.receitasCentavos)}</td>
                  <td className="negativo">{formatarCentavos(m.despesasCentavos)}</td>
                  <td>{m.finalizadoEm.toLocaleDateString('pt-BR')}</td>
                  <td>
                    <ReabrirMes mes={m.mes} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}
