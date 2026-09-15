import fs from 'node:fs/promises'
import path from 'node:path'

/**
 * ARMAZENAMENTO TEMPORÁRIO — Fase 0/1a apenas.
 *
 * Guarda os itemIds num JSON local só para o projeto andar antes do Postgres.
 * A Fase 1 do roadmap substitui isto pelas tabelas do doc 04. Não construa nada
 * em cima deste arquivo: ele existe para não travar o início.
 *
 * Isto também resolve um detalhe da API da Pluggy: **não existe endpoint para
 * listar todos os seus itens**. Quem guarda os itemIds é você. Perder o itemId
 * significa ter que reconectar o banco.
 */

const DIR = path.join(process.cwd(), 'data')
const FILE = path.join(DIR, 'itens.json')

export type ItemSalvo = {
  itemId: string
  conectorNome: string
  pessoa: string
  criadoEm: string
  ultimoEventoEm?: string
  ultimoStatus?: string
}

async function ler(): Promise<ItemSalvo[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, 'utf8'))
  } catch {
    return []
  }
}

async function gravar(itens: ItemSalvo[]) {
  await fs.mkdir(DIR, { recursive: true })
  await fs.writeFile(FILE, JSON.stringify(itens, null, 2))
}

export async function listarItens() {
  return ler()
}

export async function salvarItem(item: ItemSalvo) {
  const itens = await ler()
  const i = itens.findIndex((x) => x.itemId === item.itemId)
  if (i >= 0) itens[i] = { ...itens[i], ...item }
  else itens.push(item)
  await gravar(itens)
  return item
}

export async function marcarEvento(itemId: string, status: string) {
  const itens = await ler()
  const i = itens.findIndex((x) => x.itemId === itemId)
  if (i < 0) return
  itens[i].ultimoEventoEm = new Date().toISOString()
  itens[i].ultimoStatus = status
  await gravar(itens)
}
