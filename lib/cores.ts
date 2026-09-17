export function corDaCategoria(corSlot: number | null | undefined) {
  return corSlot ? `var(--serie-${corSlot})` : 'var(--sem-categoria)'
}

/** Verde/amarelo/vermelho conforme quanto do limite já foi consumido. */
export function corDoMedidor(pct: number) {
  if (pct > 100) return 'var(--status-critico)'
  if (pct >= 75) return 'var(--status-alerta)'
  return 'var(--status-bom)'
}
