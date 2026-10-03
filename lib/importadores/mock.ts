import type { LinhaNormalizada } from './nubank-conta'
import type { TipoArquivo } from './detectar'

/**
 * Importação de demonstração: em vez de ler o arquivo enviado, devolve um
 * conjunto fixo de lançamentos de exemplo. Os identificadores são determinísticos,
 * então importar de novo cai no dedup normal (0 novas) — o mesmo comportamento
 * de reimportar um extrato real.
 *
 * Quando o parser real voltar a valer (IMPORTACAO_MOCK desligada), nada aqui é usado.
 */

type Modelo = { dia: number; descricao: string; reais: number }

const EXTRATO: Modelo[] = [
  { dia: 5, descricao: 'Transferência recebida pelo Pix - EMPRESA EXEMPLO LTDA', reais: 6500 },
  { dia: 6, descricao: 'Transferência enviada pelo Pix - IMOBILIARIA CENTRAL', reais: -1800 },
  { dia: 8, descricao: 'Compra no débito - SUPERMERCADO BOM PRECO', reais: -312.48 },
  { dia: 10, descricao: 'Compra no débito - POSTO IPIRANGA', reais: -180 },
  { dia: 12, descricao: 'Transferência enviada pelo Pix - ACADEMIA FORMA', reais: -99.9 },
  { dia: 14, descricao: 'Compra no débito - RESTAURANTE SABOR CASEIRO', reais: -87.5 },
  { dia: 15, descricao: 'Pagamento de fatura', reais: -1245.3 },
  { dia: 18, descricao: 'Compra no débito - FARMACIA SAUDE', reais: -64.2 },
  { dia: 20, descricao: 'Transferência recebida pelo Pix - MARIA SILVA (reembolso)', reais: 150 },
  { dia: 25, descricao: 'Compra no débito - PADARIA PAO QUENTE', reais: -23.4 },
  { dia: 27, descricao: 'Débito automático - ENERGIA ELETRICA', reais: -168.75 },
  { dia: 28, descricao: 'Débito automático - INTERNET FIBRA', reais: -119.9 },
]

// "Parcela N/T" é o formato que vira previsão automática nos meses seguintes (D25).
const FATURA: Modelo[] = [
  { dia: 3, descricao: 'NETFLIX.COM', reais: 55.9 },
  { dia: 5, descricao: 'IFOOD *RESTAURANTE', reais: 74.3 },
  { dia: 7, descricao: 'MERCADO LIVRE - Parcela 3/6', reais: 189.9 },
  { dia: 9, descricao: 'AMAZON BR - Parcela 1/3', reais: 129 },
  { dia: 11, descricao: 'UBER *TRIP', reais: 23.5 },
  { dia: 13, descricao: 'UBER *TRIP', reais: 23.5 },
  { dia: 14, descricao: 'FARMACIA SAUDE', reais: 58.7 },
  { dia: 16, descricao: 'POSTO IPIRANGA', reais: 150 },
  { dia: 19, descricao: 'CINEMARK', reais: 62 },
  { dia: 22, descricao: 'SUPERMERCADO BOM PRECO', reais: 276.15 },
  { dia: 25, descricao: 'SPOTIFY', reais: 21.9 },
]

const centavos = (reais: number) => Math.round(reais * 100)
const doisDigitos = (n: number) => String(n).padStart(2, '0')

function mesAnterior(ano: number, mes: number): [number, number] {
  return mes === 1 ? [ano - 1, 12] : [ano, mes - 1]
}

/**
 * Extrato de conta: o mês corrente e o anterior, pra dar assunto a duas abas.
 * Fatura de cartão: as compras do mês anterior ao vencimento informado.
 */
export function gerarLinhasMock(tipo: TipoArquivo, vencimento: string | null, hoje: Date): LinhaNormalizada[] {
  if (tipo === 'cartao') {
    const [ano, mes] = mesAnterior(Number(vencimento!.slice(0, 4)), Number(vencimento!.slice(5, 7)))
    const ocorrencias = new Map<string, number>()
    return FATURA.map((m) => {
      const data = `${ano}-${doisDigitos(mes)}-${doisDigitos(m.dia)}`
      const valorCentavos = -centavos(m.reais)
      const base = `${data}|${m.descricao}|${valorCentavos}`
      const n = (ocorrencias.get(base) ?? 0) + 1
      ocorrencias.set(base, n)
      return {
        data,
        valorCentavos,
        identificadorExterno: `mock-cartao:${base}#${n}`,
        descricaoOriginal: m.descricao,
        payloadBruto: { mock: 'true', title: m.descricao },
      }
    })
  }

  const atual: [number, number] = [hoje.getFullYear(), hoje.getMonth() + 1]
  return [mesAnterior(...atual), atual].flatMap(([ano, mes]) =>
    EXTRATO.map((m, i) => {
      const data = `${ano}-${doisDigitos(mes)}-${doisDigitos(m.dia)}`
      return {
        data,
        valorCentavos: centavos(m.reais),
        identificadorExterno: `mock-conta:${ano}-${doisDigitos(mes)}#${i}`,
        descricaoOriginal: m.descricao,
        payloadBruto: { mock: 'true', Descrição: m.descricao },
      }
    })
  )
}
