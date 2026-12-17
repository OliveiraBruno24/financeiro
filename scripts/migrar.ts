import { config } from 'dotenv'
config({ path: '.env.local' })

import { prepararBanco } from '../lib/db/preparar'

prepararBanco().then(() => console.log('Banco pronto em', process.env.DATABASE_URL ?? 'data/cofre.db'))
