import { defineConfig } from 'drizzle-kit'
import { config } from 'dotenv'

config({ path: '.env.local' })

export default defineConfig({
  dialect: 'sqlite',
  schema: './lib/db/schema.ts',
  out: './lib/db/migracoes',
  dbCredentials: {
    url: (process.env.DATABASE_URL ?? 'file:./data/cofre.db').replace(/^file:/, ''),
  },
})
