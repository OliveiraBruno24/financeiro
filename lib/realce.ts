'use client'

/** Precisa bater com a duração da animação `.realce` no globals.css. */
const DURACAO_REALCE_MS = 1600

let temporizador: number | undefined

/**
 * Rola até um elemento e pisca o fundo nele. É o mesmo efeito em dois usos:
 * o atalho entre gráfico e detalhe dentro de uma tela, e a chegada vinda do
 * dashboard (`?destaque=`) — em ambos o problema é o mesmo, a informação que
 * o usuário clicou está no meio de uma página longa e precisa se apresentar.
 */
export function realcar(alvoId: string, bloco: ScrollLogicalPosition = 'start') {
  const elemento = document.getElementById(alvoId)
  if (!elemento) return

  // Grupo fechado se abre pra receber quem chegou pelo atalho.
  elemento.dispatchEvent(new CustomEvent('cofre:realce'))

  const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  elemento.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: bloco })

  // Tira e recoloca (com um reflow no meio) pra animação reiniciar em cliques seguidos.
  elemento.classList.remove('realce')
  void elemento.offsetWidth
  elemento.classList.add('realce')

  window.clearTimeout(temporizador)
  temporizador = window.setTimeout(() => elemento.classList.remove('realce'), DURACAO_REALCE_MS)
}
