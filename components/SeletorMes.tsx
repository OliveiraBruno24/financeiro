import Link from 'next/link'
import { rotuloMes, type Mes } from '@/lib/mes'

type Props = {
  meses: Mes[]
  mesSelecionado: Mes
  /** Caminho da página atual, ex: '/despesas'. */
  caminho: string
}

/** Abas de mês. Cada aba é um link `?mes=YYYY-MM` — a tela inteira recalcula no servidor. */
export default function SeletorMes({ meses, mesSelecionado, caminho }: Props) {
  return (
    <nav className="seletor-mes" aria-label="Período">
      {meses.map((m) => (
        <Link
          key={m}
          href={`${caminho}?mes=${m}`}
          className={m === mesSelecionado ? 'aba-mes aba-mes-ativa' : 'aba-mes'}
          aria-current={m === mesSelecionado ? 'page' : undefined}
        >
          {rotuloMes(m)}
        </Link>
      ))}
    </nav>
  )
}
