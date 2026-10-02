import { mkdirSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { CATEGORIAS_PADRAO } from '../lib/db/categorias-padrao'

/**
 * Gera o SQL que semeia as categorias padrão num banco NOVO. Num único comando
 * com a guarda `NOT EXISTS`, avaliada uma vez: se o banco já tem categoria
 * (renomeada, recolorida, desativada), nada é recriado.
 *
 * Saída em .wrangler/semear.sql — rode com `npm run db:semear` (local) ou
 * `wrangler d1 execute <banco> --remote --file .wrangler/semear.sql`.
 */
const aspas = (t: string) => `'${t.replace(/'/g, "''")}'`
const linhas = CATEGORIAS_PADRAO.map(
  (c) => `(${aspas(randomUUID())}, ${aspas(c.nome)}, ${aspas(c.tipo)}, ${c.corSlot}, 1)`
)
const sql = `WITH novas(id, nome, tipo, cor_slot, ativa) AS (VALUES\n  ${linhas.join(',\n  ')}\n)\nINSERT INTO categoria (id, nome, tipo, cor_slot, ativa)\nSELECT id, nome, tipo, cor_slot, ativa FROM novas\nWHERE NOT EXISTS (SELECT 1 FROM categoria);\n`

mkdirSync('.wrangler', { recursive: true })
writeFileSync('.wrangler/semear.sql', sql)
console.log('SQL de seed em .wrangler/semear.sql')
