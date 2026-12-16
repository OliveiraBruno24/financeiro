// Sobe o servidor do Next empacotado e morre junto com quem o chamou.
process.stdin.on('end', () => process.exit(0))
process.stdin.on('error', () => process.exit(0))
process.stdin.resume()
require('./server.js')
