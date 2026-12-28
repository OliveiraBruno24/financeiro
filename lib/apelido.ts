'use client'

/** Nome que a pessoa digita na primeira abertura. Fica só neste computador. */
const CHAVE = 'cofre:apelido'
export const EVENTO_NOME_SALVO = 'cofre:nome-salvo'
export const EVENTO_TROCAR_NOME = 'cofre:trocar-nome'

export function lerApelido(): string | null {
  try {
    const nome = window.localStorage.getItem(CHAVE)?.trim()
    return nome || null
  } catch {
    return null
  }
}

export function salvarApelido(nome: string) {
  try {
    window.localStorage.setItem(CHAVE, nome)
  } catch {
    /* sem persistência: vale só para esta sessão */
  }
  window.dispatchEvent(new CustomEvent(EVENTO_NOME_SALVO, { detail: nome }))
}
