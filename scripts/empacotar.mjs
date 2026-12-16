// Gera o instalador do Cofre para Windows em dist-app/saida. Só entra no pacote
// o que está listado aqui: nada de data/, extratoBank/, .env ou documentação.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
const pacote = JSON.parse(readFileSync('package.json', 'utf8'))
const rodar = (modulo, args, env) =>
  execFileSync(process.execPath, [require.resolve(modulo), ...args], { stdio: 'inherit', env: { ...process.env, ...env } })

// O Next grava no pacote o caminho completo da pasta onde compilou, e o do
// repositório leva o nome de usuário de quem gerou. Por isso o build roda numa
// cópia só do código, numa pasta neutra (que também não tem data/ nem .env).
// Banco em memória: o build abre o banco em vários processos de uma vez.
const limpa = path.join(process.env.PUBLIC ?? tmpdir(), 'cofre-build')
rmSync(limpa, { recursive: true, force: true })
rmSync('dist-app', { recursive: true, force: true })
const FONTES = ['app', 'components', 'lib', 'instrumentation.ts', 'next.config.ts', 'tsconfig.json', 'package.json']
for (const item of FONTES) cpSync(item, path.join(limpa, item), { recursive: true })
// Copiado, não ligado por atalho: atalho resolveria de volta pro caminho original.
const modulos = path.dirname(path.dirname(require.resolve('next/package.json')))
cpSync(modulos, path.join(limpa, 'node_modules'), {
  recursive: true,
  filter: (o) => !/node_modules[\\/](electron|electron-builder|app-builder-[^\\/]+|\.cache)$/.test(o),
})
execFileSync(process.execPath, [path.join(limpa, 'node_modules/next/dist/bin/next'), 'build'], {
  cwd: limpa,
  stdio: 'inherit',
  env: { ...process.env, COFRE_PACOTE: '1', DATABASE_URL: 'file::memory:' },
})

const origem = path.join(limpa, '.next-pacote/standalone')
const servidor = 'dist-app/servidor'
mkdirSync(servidor, { recursive: true })
for (const item of ['server.js', 'package.json', 'node_modules', '.next-pacote']) {
  cpSync(path.join(origem, item), path.join(servidor, item), { recursive: true })
}
cpSync(path.join(limpa, '.next-pacote/static'), path.join(servidor, '.next-pacote/static'), { recursive: true })
cpSync('lib/db/migracoes', path.join(servidor, 'migracoes'), { recursive: true })
cpSync('desktop/iniciar.js', path.join(servidor, 'iniciar.js'))
// O mesmo Node que instalou o better-sqlite3 vai junto: o módulo nativo já serve nele.
cpSync(process.execPath, 'dist-app/node.exe')

mkdirSync('dist-app/janela', { recursive: true })
cpSync('desktop/main.js', 'dist-app/janela/main.js')
writeFileSync(
  'dist-app/janela/package.json',
  JSON.stringify({ name: 'cofre', version: pacote.version, main: 'main.js', description: 'Cofre', author: 'Cofre' })
)

const config = {
  appId: 'br.cofre.app',
  productName: 'Cofre',
  electronVersion: require('electron/package.json').version,
  npmRebuild: false,
  directories: { app: 'dist-app/janela', output: 'dist-app/saida' },
  extraResources: [
    { from: 'dist-app/node.exe', to: 'node.exe' },
    { from: servidor, to: 'servidor', filter: ['**/*'] },
    // Listado à parte porque o electron-builder pula node_modules na cópia geral.
    { from: `${servidor}/node_modules`, to: 'servidor/node_modules' },
  ],
  // Sem assinatura digital: o Windows avisa na primeira abertura.
  win: { target: 'nsis', signAndEditExecutable: false, artifactName: 'Cofre-instalador-${version}.${ext}' },
  nsis: { oneClick: true, perMachine: false, deleteAppDataOnUninstall: false },
}
writeFileSync('dist-app/electron-builder.json', JSON.stringify(config, null, 2))
rodar('electron-builder/cli.js', ['--win', '--config', 'dist-app/electron-builder.json', '--publish', 'never'])
rmSync(limpa, { recursive: true, force: true })
console.log('\nInstalador em dist-app/saida')
