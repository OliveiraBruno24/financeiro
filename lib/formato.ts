export function formatarCentavos(centavos: number) {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/**
 * Só o número, sem "R$". Usado no par gasto/limite do orçamento
 * (`R$ 1.187,81/2.000,00`): repetir a moeda dos dois lados da barra só
 * atrapalha a leitura do que é um valor contra o outro.
 */
export function formatarCentavosSemMoeda(centavos: number) {
  return (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
