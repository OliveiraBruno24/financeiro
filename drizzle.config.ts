import { defineConfig } from 'drizzle-kit'

// Só gera os arquivos SQL de migração; quem aplica é o wrangler (`npm run db:migrar`).
export default defineConfig({
  dialect: 'sqlite',
  schema: './lib/db/schema.ts',
  out: './lib/db/migracoes',
})
