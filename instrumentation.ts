/** Roda uma vez na subida do servidor, antes da primeira tela. */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { prepararBanco } = await import('./lib/db/preparar')
    await prepararBanco()
  }
}
