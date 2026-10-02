import type { Db } from './index'

type Comando = Parameters<Db['batch']>[0][number]

/**
 * Roda os comandos numa única chamada atômica — é o que substitui `db.transaction`,
 * que o D1 não tem. Tudo ou nada: se um falhar, nenhum fica gravado.
 */
export async function executarLote(db: Db, comandos: Comando[]) {
  if (comandos.length === 0) return
  await db.batch(comandos as [Comando, ...Comando[]])
}

/**
 * O D1 aceita no máximo 100 parâmetros por consulta. Um INSERT de várias linhas
 * gasta (colunas × linhas), então o volume é quebrado em fatias.
 */
export function emFatias<T>(itens: T[], tamanho: number): T[][] {
  const fatias: T[][] = []
  for (let i = 0; i < itens.length; i += tamanho) fatias.push(itens.slice(i, i + tamanho))
  return fatias
}
