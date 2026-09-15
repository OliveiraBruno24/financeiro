# 01 — Visão e escopo

## O problema

Bruno e a segunda pessoa dividem apartamento e todas as contas. Hoje o dinheiro dos dois
está espalhado em bancos e cartões diferentes, e as perguntas que importam não têm
resposta rápida:

- Quanto realmente sobrou este mês, já descontando o que ainda vai cair?
- Para onde foi o dinheiro, por categoria, sem ter que catalogar na mão?
- Quem pagou o quê do que é do casal, e quem deve para quem?
- **Se eu gastar R$ X agora, o que isso faz com este mês, com os próximos e com a
  minha reserva?**

O último item é o coração do produto. Todo app de finanças mostra o passado; poucos
respondem bem sobre o futuro. É aí que o Cofre se diferencia.

## A visão em uma frase

> Um painel que sabe o saldo real de hoje, entende os compromissos já assumidos, e
> responde na hora o que acontece se você gastar mais.

## Os três escopos

O sistema sempre é visto por uma lente (um *escopo*):

| Escopo | O que mostra |
|---|---|
| **Bruno** | Contas, cartões, receitas e despesas só do Bruno. |
| **Pessoa 2** | O mesmo, só dela. |
| **Casa (grupo)** | Soma das pessoas do grupo: o caixa junta os saldos, os débitos juntam as despesas, e as despesas compartilhadas aparecem rateadas. |

O grupo é uma entidade de verdade, com membros que podem entrar e sair — não é um
"modo casal" fixo. Dá para criar um segundo grupo depois (viagem, obra, república)
sem mudar o modelo.

## As quatro telas do MVP

1. **Dashboard** — período selecionável (mês corrente, mês passado, últimos 3/6/12
   meses, intervalo livre). Caixa, receitas, despesas, resultado, taxa de poupança,
   evolução do saldo, top categorias.
2. **Extrato / Detalhamento** — lista de transações com filtro por período, conta,
   pessoa, categoria. Editar categoria, marcar como compartilhada, dividir, ignorar,
   anotar.
3. **Projeção** — linha do tempo de saldo projetado para os próximos 12 meses, com
   os compromissos já conhecidos (fixos, parcelas, faturas) separados do que é
   estimativa de gasto variável.
4. **Simulador** — campo de "e se": valor, data, parcelas, categoria. Resposta
   imediata: impacto no mês, nos próximos meses, na reserva, e um veredito
   (verde / amarelo / vermelho) com o motivo.

## Fora do escopo (por enquanto)

- Iniciação de pagamento (pagar boleto/PIX pelo sistema). A Pluggy suporta, mas
  aumenta muito a superfície de risco. Fica para depois, se fizer sentido.
- Investimentos com análise de carteira. Fase 1 lê o saldo de investimentos apenas
  como parte do patrimônio/reserva.
- Multi-moeda. Só BRL.
- App nativo. O painel é web responsivo; o celular é atendido pelo navegador e,
  depois, pelo WhatsApp.
- Uso comercial / outros usuários fora do círculo pessoal. Isso mudaria o plano da
  Pluggy e o enquadramento de LGPD.

## Critérios de sucesso do MVP

- Todas as contas dos dois conectadas e sincronizando sozinhas.
- Menos de 10% das transações do mês precisando de correção manual de categoria
  depois do primeiro mês de aprendizado de regras.
- A resposta do simulador sai em menos de 1 segundo.
- Bruno abre o painel e confia no número do caixa sem conferir no app do banco.
