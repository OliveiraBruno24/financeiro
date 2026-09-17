/** Funções puras de período — seguras pra usar em componente client. */

/** Mês de competência no formato 'YYYY-MM'. O período é sempre o mês cheio (dia 01 ao último dia). */
export type Mes = string

const NOMES_MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** Nome curto do mês pelo número (1-12): 'jan', 'fev', … */
export function nomeMesCurto(numero: number): string {
  return NOMES_MES[numero - 1]
}

export function mesValido(valor: unknown): valor is Mes {
  return typeof valor === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor)
}

/** Mês atual no fuso de São Paulo — o servidor pode estar em UTC. */
export function mesAtual(): Mes {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' })
    .formatToParts(new Date())
  const ano = partes.find((p) => p.type === 'year')!.value
  const mes = partes.find((p) => p.type === 'month')!.value
  return `${ano}-${mes}`
}

export function hojeISO(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}

export function proximoMes(mes: Mes): Mes {
  const [ano, m] = mes.split('-').map(Number)
  return m === 12 ? `${ano + 1}-01` : `${ano}-${String(m + 1).padStart(2, '0')}`
}

/** Quantos meses de `de` até `ate` (negativo se `ate` for anterior). */
export function mesesEntre(de: Mes, ate: Mes): number {
  const [anoDe, mesDe] = de.split('-').map(Number)
  const [anoAte, mesAte] = ate.split('-').map(Number)
  return (anoAte - anoDe) * 12 + (mesAte - mesDe)
}

/** Intervalo [inicio, fim) em datas ISO — `data >= inicio AND data < fim`. */
export function intervaloDoMes(mes: Mes) {
  return { inicio: `${mes}-01`, fim: `${proximoMes(mes)}-01` }
}

/**
 * Ordem das abas: o mês atual primeiro, depois os seguintes pra direita, e por
 * último os passados do mais recente pro mais antigo. Cronológico puro deixaria
 * o mês de hoje perdido no meio da fila.
 */
export function ordenarMesesParaAbas(meses: Mes[], atual: Mes = mesAtual()): Mes[] {
  const futuros = meses.filter((m) => m > atual).sort()
  const passados = meses.filter((m) => m < atual).sort().reverse()
  const hoje = meses.filter((m) => m === atual)
  return [...hoje, ...futuros, ...passados]
}

export function rotuloMes(mes: Mes, longo = false) {
  const [ano, m] = mes.split('-').map(Number)
  if (longo) {
    const nome = new Date(ano, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long' })
    return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} de ${ano}`
  }
  return `${NOMES_MES[m - 1]}/${ano}`
}

