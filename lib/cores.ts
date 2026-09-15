export function corDaCategoria(corSlot: number | null | undefined) {
  return corSlot ? `var(--serie-${corSlot})` : 'var(--sem-categoria)'
}
