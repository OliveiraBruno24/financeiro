// Sobe o `next dev` na rede (0.0.0.0) e, quando ele fica pronto, mostra os dois
// jeitos de abrir o painel: localhost e o IP desta máquina na rede local. O Next
// imprime o próprio "Network", mas com 0.0.0.0 não diz qual IP usar no outro PC.
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { networkInterfaces } from 'node:os'

const args = process.argv.slice(2)
const iPorta = args.findIndex((a) => a === '-p' || a === '--port')
const porta = iPorta >= 0 ? args[iPorta + 1] : process.env.PORT ?? '3000'

// Com o nome do adaptador: a máquina costuma ter vários (VPN, WSL, Hyper-V), e
// só o da rede de casa ("Ethernet", "Wi-Fi") abre do celular ou de outro PC.
const ips = Object.entries(networkInterfaces()).flatMap(([nome, lista]) =>
  (lista ?? [])
    .filter((i) => i.family === 'IPv4' && !i.internal)
    .map((i) => ({ nome, endereco: i.address })),
)

const next = createRequire(import.meta.url).resolve('next/dist/bin/next')
const filho = spawn(process.execPath, [next, 'dev', '-H', '0.0.0.0', ...args], {
  stdio: ['inherit', 'pipe', 'inherit'],
  // Com stdout em pipe o Next acha que não é terminal e tira as cores.
  env: { ...process.env, FORCE_COLOR: '1' },
})

let avisou = false
filho.stdout.on('data', (pedaco) => {
  process.stdout.write(pedaco)
  if (avisou || !pedaco.toString().includes('Ready')) return
  avisou = true
  console.log('\n  Acesse o Cofre:')
  console.log(`    Local:  http://localhost:${porta}`)
  for (const ip of ips) console.log(`    Rede:   http://${ip.endereco}:${porta}  (${ip.nome})`)
  console.log('')
})

filho.on('exit', (codigo) => process.exit(codigo ?? 0))
for (const sinal of ['SIGINT', 'SIGTERM']) process.on(sinal, () => filho.kill(sinal))
