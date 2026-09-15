/**
 * FASE 0 — Script de descoberta.
 *
 * Responde, com os seus dados reais, as quatro dúvidas que ficaram abertas no
 * doc 07 antes de valer a pena escrever o resto do sistema:
 *
 *   1. Os itens atualizam sozinhos nas credenciais do Meu Pluggy?
 *   2. Qual a convenção de sinal no cartão de crédito? (RN-033)
 *   3. Vem informação de parcelamento? (RN-044)
 *   4. Como vêm as datas de fechamento e vencimento da fatura? (fluxo 6)
 *
 * Uso:
 *   npm run explorar                 -> tenta descobrir os itens sozinho
 *   npm run explorar -- <itemId>...  -> usa os itemIds que você passar
 *
 * Saída: resumo no terminal + data/exploracao.json com tudo cru.
 */
import 'dotenv/config'
import fs from 'node:fs/promises'
import path from 'node:path'
import { PluggyClient } from 'pluggy-sdk'

const API = 'https://api.pluggy.ai'
const CLIENT_ID = process.env.PLUGGY_CLIENT_ID
const CLIENT_SECRET = process.env.PLUGGY_CLIENT_SECRET

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error('Faltam PLUGGY_CLIENT_ID / PLUGGY_CLIENT_SECRET no .env.local')
  process.exit(1)
}

const brl = (n: number | null | undefined) =>
  n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

async function apiKey(): Promise<string> {
  const r = await fetch(`${API}/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ clientId: CLIENT_ID, clientSecret: CLIENT_SECRET }),
  })
  if (!r.ok) throw new Error(`/auth respondeu ${r.status}: ${await r.text()}`)
  return (await r.json()).apiKey
}

/**
 * O SDK não expõe "listar todos os itens". Tentamos o endpoint cru: se a sua
 * conta do Meu Pluggy permitir, ele devolve os itens que você já conectou por lá.
 * Se não permitir, o script cai para os ids passados na linha de comando ou
 * salvos em data/itens.json.
 */
async function descobrirItens(key: string, argv: string[]): Promise<string[]> {
  if (argv.length) {
    console.log(`Usando ${argv.length} itemId(s) passados na linha de comando.\n`)
    return argv
  }

  const r = await fetch(`${API}/items`, { headers: { 'X-API-KEY': key } })
  if (r.ok) {
    const dados = await r.json()
    const ids = (dados.results ?? dados ?? []).map((i: { id: string }) => i.id)
    if (ids.length) {
      console.log(`GET /items funcionou: ${ids.length} conexão(ões) encontrada(s).\n`)
      return ids
    }
  } else {
    console.log(`GET /items respondeu ${r.status} — a API não lista itens nesta conta.`)
  }

  try {
    const salvos = JSON.parse(await fs.readFile(path.join(process.cwd(), 'data', 'itens.json'), 'utf8'))
    const ids = salvos.map((i: { itemId: string }) => i.itemId)
    if (ids.length) {
      console.log(`Usando ${ids.length} itemId(s) de data/itens.json.\n`)
      return ids
    }
  } catch {}

  console.log(
    '\nNenhum itemId encontrado.\n' +
      'Pegue os ids no painel do meu.pluggy.ai e rode:\n' +
      '  npm run explorar -- <itemId-1> <itemId-2>\n' +
      'Ou conecte um banco pela aplicação (npm run dev) e rode de novo.\n'
  )
  return []
}

async function main() {
  const key = await apiKey()
  console.log('Autenticado na Pluggy.\n')

  const client = new PluggyClient({ clientId: CLIENT_ID!, clientSecret: CLIENT_SECRET! })
  const ids = await descobrirItens(key, process.argv.slice(2))
  if (!ids.length) return

  const desde = new Date()
  desde.setDate(desde.getDate() - 90)
  const dataDe = desde.toISOString().slice(0, 10)

  const dump: unknown[] = []
  const diagnostico = {
    autoSync: [] as string[],
    semAutoSync: [] as string[],
    sinalBanco: { positivos: 0, negativos: 0 },
    sinalCartao: { positivos: 0, negativos: 0 },
    comParcelamento: 0,
    totalCartao: 0,
    categorizadas: 0,
    total: 0,
    cartoesComDatas: 0,
    cartoesSemDatas: 0,
  }

  for (const id of ids) {
    const item = await client.fetchItem(id)
    const banco = item.connector.name

    console.log('─'.repeat(64))
    console.log(`${banco}  (${item.connector.type})`)
    console.log(`  item          ${item.id}`)
    console.log(`  status        ${item.status}  ·  execução: ${item.executionStatus}`)
    console.log(`  sync auto     ${item.nextAutoSyncAt ?? 'NÃO (precisa chamar updateItem no cron)'}`)
    if (item.statusDetail) console.log(`  detalhe       ${JSON.stringify(item.statusDetail)}`)

    if (item.nextAutoSyncAt) diagnostico.autoSync.push(banco)
    else diagnostico.semAutoSync.push(banco)

    const contas = (await client.fetchAccounts(id)).results
    const contasDump: unknown[] = []

    for (const conta of contas) {
      const ehCartao = conta.type === 'CREDIT'
      console.log(`\n  ▸ ${conta.name}  [${conta.type}/${conta.subtype}]`)
      console.log(`      saldo       ${brl(conta.balance)}`)

      if (ehCartao && conta.creditData) {
        const c = conta.creditData
        console.log(`      fecha em    ${c.balanceCloseDate ?? 'NÃO INFORMADO'}`)
        console.log(`      vence em    ${c.balanceDueDate ?? 'NÃO INFORMADO'}`)
        console.log(`      limite      ${brl(c.creditLimit)}  ·  disponível ${brl(c.availableCreditLimit)}`)
        console.log(`      mínimo      ${brl(c.minimumPayment)}`)
        if (c.balanceCloseDate && c.balanceDueDate) diagnostico.cartoesComDatas++
        else diagnostico.cartoesSemDatas++
      }

      const txs = await client.fetchAllTransactions(conta.id, { dateFrom: dataDe })
      console.log(`      transações  ${txs.length} nos últimos 90 dias`)

      for (const t of txs) {
        diagnostico.total++
        if (t.category) diagnostico.categorizadas++
        const bucket = ehCartao ? diagnostico.sinalCartao : diagnostico.sinalBanco
        if (t.amount >= 0) bucket.positivos++
        else bucket.negativos++
        if (ehCartao) {
          diagnostico.totalCartao++
          if (t.creditCardMetadata?.totalInstallments) diagnostico.comParcelamento++
        }
      }

      // 3 exemplos para inspeção visual do formato
      for (const t of txs.slice(0, 3)) {
        console.log(
          `        ${String(t.date).slice(0, 10)}  ${brl(t.amount).padStart(14)}  ${t.type.padEnd(6)}  ` +
            `${(t.category ?? 'sem categoria').padEnd(24)}  ${t.description.slice(0, 40)}`
        )
      }

      contasDump.push({ conta, transacoes: txs })
    }

    dump.push({ item, contas: contasDump })
    console.log()
  }

  // ── Veredito ───────────────────────────────────────────────────────────
  const d = diagnostico
  console.log('═'.repeat(64))
  console.log('DIAGNÓSTICO — as quatro dúvidas do doc 07\n')

  console.log('1. Sincronização automática')
  console.log(`   com auto-sync:  ${d.autoSync.join(', ') || 'nenhum'}`)
  console.log(`   sem auto-sync:  ${d.semAutoSync.join(', ') || 'nenhum'}`)
  console.log(
    d.semAutoSync.length
      ? '   → o cron de 3h precisa chamar updateItem nesses bancos (RN-110).\n'
      : '   → a Pluggy atualiza sozinha; o cron só precisa ler (economiza limite).\n'
  )

  console.log('2. Convenção de sinal (RN-033)')
  console.log(`   conta bancária:  ${d.sinalBanco.negativos} negativos · ${d.sinalBanco.positivos} positivos`)
  console.log(`   cartão:          ${d.sinalCartao.negativos} negativos · ${d.sinalCartao.positivos} positivos`)
  console.log(
    d.sinalCartao.positivos > d.sinalCartao.negativos
      ? '   → ATENÇÃO: no cartão a despesa vem POSITIVA. Inverter na normalização.\n'
      : '   → cartão segue a mesma convenção da conta. Nada a inverter.\n'
  )

  console.log('3. Parcelamento (RN-044)')
  const pct = d.totalCartao ? Math.round((d.comParcelamento / d.totalCartao) * 100) : 0
  console.log(`   ${d.comParcelamento} de ${d.totalCartao} transações de cartão trazem totalInstallments (${pct}%)`)
  console.log(
    d.comParcelamento === 0
      ? '   → nenhuma. Vai ser preciso extrair o "03/10" da descrição.\n'
      : '   → o dado vem da instituição. Usar direto.\n'
  )

  console.log('4. Datas da fatura (fluxo 6)')
  console.log(`   cartões com as duas datas: ${d.cartoesComDatas} · sem: ${d.cartoesSemDatas}`)
  console.log(
    d.cartoesSemDatas
      ? '   → algum cartão não informa; a projeção vai precisar do dia cadastrado à mão.\n'
      : '   → todos informam. A projeção pode confiar nesses campos.\n'
  )

  console.log('Bônus — categorização da Pluggy')
  const cob = d.total ? Math.round((d.categorizadas / d.total) * 100) : 0
  console.log(`   ${d.categorizadas} de ${d.total} transações vieram com categoria (${cob}%)`)
  console.log(`   → esse é o ponto de partida; o resto depende das suas regras (RN-050).\n`)

  const saida = path.join(process.cwd(), 'data', 'exploracao.json')
  await fs.mkdir(path.dirname(saida), { recursive: true })
  await fs.writeFile(saida, JSON.stringify(dump, null, 2))
  console.log(`Dados crus salvos em ${saida}`)
  console.log('ATENÇÃO: esse arquivo tem o seu extrato completo. Ele já está no .gitignore.')
}

main().catch((e) => {
  console.error('\nFalhou:', e)
  process.exit(1)
})
