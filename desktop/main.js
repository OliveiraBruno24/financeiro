// Casca do executável: sobe o servidor do Cofre só nesta máquina, mostra numa
// janela e encerra tudo quando a janela fecha.
const { app, BrowserWindow, Menu, dialog } = require('electron')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const net = require('node:net')
const path = require('node:path')

app.setName('Cofre')
// Permite apontar pra outra pasta de dados em teste, sem tocar nos dados reais.
if (process.env.COFRE_DADOS) app.setPath('userData', path.resolve(process.env.COFRE_DADOS))

/** Porta fixa sempre que der: é a "origem" onde o navegador guarda as preferências. */
const PORTA_PREFERIDA = 47831

let servidor = null
let janela = null

function portaLivre(porta) {
  return new Promise((resolve) => {
    const s = net.createServer()
    s.once('error', () => resolve(porta ? portaLivre(0) : null))
    s.listen(porta, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => resolve(port))
    })
  })
}

async function esperar(url) {
  for (let i = 0; i < 120; i++) {
    if (servidor.exitCode !== null) break
    try {
      if ((await fetch(url)).ok) return
    } catch {
      /* ainda subindo */
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error('o servidor interno não respondeu')
}

function subirServidor(porta) {
  const recursos = process.resourcesPath
  const dados = app.getPath('userData')
  fs.mkdirSync(dados, { recursive: true })
  const registro = fs.openSync(path.join(dados, 'cofre.log'), 'w')

  return spawn(path.join(recursos, 'node.exe'), [path.join(recursos, 'servidor', 'iniciar.js')], {
    // O stdin fica em pipe de propósito: se esta janela morrer de qualquer jeito,
    // o pipe fecha e o servidor se encerra sozinho (ver iniciar.js).
    stdio: ['pipe', registro, registro],
    windowsHide: true,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      HOSTNAME: '127.0.0.1',
      PORT: String(porta),
      DATABASE_URL: `file:${path.join(dados, 'cofre.db')}`,
      COFRE_MIGRACOES: path.join(recursos, 'servidor', 'migracoes'),
    },
  })
}

async function abrir() {
  Menu.setApplicationMenu(null)
  janela = new BrowserWindow({ width: 1200, height: 820, title: 'Cofre', backgroundColor: '#101216' })
  janela.on('closed', () => (janela = null))
  await janela.loadURL('data:text/html;charset=utf-8,<body style="background:%23101216;color:%23ddd;font:16px sans-serif;padding:32px">Abrindo o Cofre…</body>')

  const porta = await portaLivre(PORTA_PREFERIDA)
  const origem = `http://127.0.0.1:${porta}`
  servidor = subirServidor(porta)
  await esperar(origem)

  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  janela.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(`${origem}/`)) e.preventDefault()
  })
  await janela.loadURL(origem)
}

// Uma instância só: abrir de novo traz a janela que já existe pra frente.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!janela) return
    if (janela.isMinimized()) janela.restore()
    janela.focus()
  })
  app.whenReady().then(() =>
    abrir().catch((e) => {
      if (janela) {
        dialog.showErrorBox('Não foi possível abrir o Cofre', `${e.message}\nDetalhes em ${path.join(app.getPath('userData'), 'cofre.log')}`)
      }
      app.quit()
    })
  )
  app.on('window-all-closed', () => app.quit())
  app.on('will-quit', () => servidor?.kill())
}
