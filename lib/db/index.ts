import { drizzle } from 'drizzle-orm/better-sqlite3'
import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'
import * as schema from './schema'

const caminho = (process.env.DATABASE_URL ?? 'file:./data/cofre.db').replace(/^file:/, '')
fs.mkdirSync(path.dirname(caminho), { recursive: true })

const sqlite = new Database(caminho)
sqlite.pragma('journal_mode = WAL')
sqlite.pragma('foreign_keys = ON')

export const db = drizzle(sqlite, { schema })
