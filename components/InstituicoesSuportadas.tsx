import PedirBanco from './PedirBanco'

/** O que os importadores leem hoje — atualizar junto com `lib/importadores/detectar.ts`. */
const INSTITUICOES = [
  { nome: 'Nubank', conta: 'CSV ou XLSX', cartao: 'CSV ou XLSX' },
  { nome: 'Banco do Brasil', conta: null, cartao: 'TXT' },
]

export default function InstituicoesSuportadas() {
  return (
    <div className="rolagem-tabela">
      <table className="tabela">
        <thead>
          <tr>
            <th>Instituição</th>
            <th>Extrato de conta</th>
            <th>Fatura de cartão de crédito</th>
          </tr>
        </thead>
        <tbody>
          {INSTITUICOES.map((i) => (
            <tr key={i.nome}>
              <td>{i.nome}</td>
              <td>{i.conta ? `✓ ${i.conta}` : 'ainda não lê'}</td>
              <td>{i.cartao ? `✓ ${i.cartao}` : 'ainda não lê'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="dica">Outros bancos (Santander, Itaú, Bradesco, Inter…) ainda não são lidos.</p>
      <PedirBanco />
    </div>
  )
}
