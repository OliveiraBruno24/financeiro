---
title: "Product Brief: Cofre — Disponibilidade real e projeção de gasto certo"
status: draft
created: 2026-09-16
updated: 2026-09-16
---

# Product Brief: Cofre — Disponibilidade real e projeção de gasto certo

## Resumo executivo

O Cofre já resolve bem o registro do passado: importa extrato e fatura, categoriza, e mostra orçamento por categoria com o que já foi consumido no mês. O que falta é a pergunta que o Bruno faz todo mês na cabeça, sem o painel responder: **"quanto eu realmente tenho livre agora, e quanto do mês que vem já está comprometido?"** — e, num horizonte mais longo, **"como estão indo os meus objetivos grandes?"**

Esse brief formaliza quatro frentes de melhoria, nascidas de uma sessão de análise do estado atual do produto seguida de duas correções de rumo pelo Bruno. A primeira separou dois conceitos que eu tinha tratado como um só:

- **Meta mensal** = o orçamento por categoria já existente (`orcamento_mensal`, D18/D22) — "não posso passar de R$1.000 em alimentação". Controle de curto prazo, já implementado, sem mudança.
- **Metona** = objetivo grande e nomeado (viagem, bem de grande valor). Conceito novo, tratado na frente 4 abaixo.

As quatro frentes:

1. **Disponível real** — agregar o orçamento por categoria (a meta mensal) num total único, e cruzar com o saldo de fato das contas — hoje inexistente no sistema.
2. **Despesas fixas com replicação automática** — uma flag simples que evita recadastrar aluguel, internet e outras contas fixas todo mês.
3. **Parcelamento de cartão reconhecido automaticamente** — ler `1/10`, `2/10` etc. da descrição da compra para saber o que ainda vai vencer nos próximos meses.
4. **Metonas** — objetivos grandes de poupança, alimentados manualmente a partir dos aportes que já aparecem no extrato importado.

Nenhuma depende do motor de projeção completo (doc 06) — são extensões do que já existe (`orcamento_mensal`, `conta`, `fatura`, os importadores de CSV) mais uma tabela nova pequena para metona.

## O problema

O Bruno (e a segunda pessoa, no escopo compartilhado) hoje fecham o mês olhando o Cofre, mas pra saber **se dá pra gastar algo agora** ainda abrem o app do banco mentalmente ou fazem conta de cabeça, porque:

- O dashboard mostra receitas/despesas/resultado do mês **fechado** — é retrovisor, não "posso gastar hoje".
- A tela de despesas mostra o orçamento **categoria por categoria**, mas não um número único de "quanto ainda posso gastar no total este mês".
- Nenhuma conta guarda saldo absoluto — só o fluxo do mês. A carteira de dinheiro físico é a única exceção, porque nasce em zero por definição.
- Uma despesa fixa (aluguel, internet, streaming) precisa ser categorizada todo mês manualmente, mesmo sendo sempre o mesmo valor.
- Uma compra parcelada no cartão hoje "desaparece" depois que a fatura atual fecha — nada avisa que ela ainda vai pesar nos próximos N meses.
- O dinheiro guardado pra um objetivo grande (viagem, carro, casa) só existe na cabeça do Bruno — no extrato ele aparece genérico, tipo "Aplicação RDB", sem dizer pra qual objetivo aquele valor foi.

O custo de não resolver isso: o painel continua sendo um extrato bonito, não a ferramenta de decisão do dia a dia que motivou o projeto.

## A solução

### 1 — Disponível real (agregação + saldo de conta)

- Um card único, visível no topo do dashboard: **"Disponível este mês"** = soma do que sobra em cada categoria com orçamento definido (`orcamento_mensal` menos consumido, nunca negativo somado) + saldo em conta que não tem categoria/orçamento atrelado.
- Pré-requisito que hoje não existe: **saldo real de conta corrente/poupança** (risco nº 2, abaixo).
- A carteira de dinheiro físico já resolve isso hoje (nasce em zero); o padrão novo é estender esse raciocínio pra conta corrente com um saldo de referência em vez de nascer em zero.

### 2 — Despesas fixas com flag

- Uma flag booleana `fixo`, recomendada no **orçamento por categoria** — não no lançamento individual — já que o Bruno quer replicar um **valor esperado** (ex.: aluguel de valor fixo em Moradia), não uma transação já ocorrida (risco nº 3, abaixo).
- Quando marcado fixo, o valor é replicado automaticamente para os meses seguintes **até dezembro** (risco nº 4, abaixo — o critério exato da virada de ano ainda não está confirmado).

### 3 — Parcelamento de cartão

- O importador de cartão passa a extrair `parcela_atual` / `parcela_total` da descrição da compra, via padrão regex tipo `\d+/\d+` (ex.: "Loja X 1/10") — formato ainda não confirmado num CSV real (risco nº 1, abaixo — **bloqueante**).
- Com isso capturado, uma compra parcelada passa a gerar automaticamente a expectativa das parcelas futuras (mesma categoria, valor da parcela, uma por fatura seguinte) — base para qualquer visão futura de "quanto já está comprometido no mês que vem", sem exigir o motor de projeção completo.

### 4 — Metonas (objetivos grandes de poupança)

- Uma `metona` é cadastrada manualmente: nome (ex.: "Viagem", "Trocar de carro") e valor-alvo.
- O aporte continua vindo do extrato normal — a "caixinha" do Nubank entra como transação neutra (ex.: "Aplicação RDB"), como qualquer outra transferência (D19).
- O Bruno **aloca manualmente** cada aporte entre uma ou mais metonas: um depósito de R$5.000 pode virar R$3.000 pra "Viagem" e R$2.000 pra "Carro". A soma das alocações de uma transação não precisa fechar o valor total — a sobra fica "não alocada" (risco nº 8, abaixo).
- Progresso de cada metona = soma de tudo que já foi alocado a ela, mostrado como valor e %. Sem prazo, sem taxa de poupança projetada — isso é o motor de projeção (doc 06), fora de escopo aqui.

## Quem isso serve

- **Bruno**, no dia a dia: decidir na hora "dá pra gastar isso agora" sem abrir o extrato do banco.
- **Pessoa 2**, no escopo compartilhado (Fase 4 do roadmap, ainda não implementada): mesma pergunta, para as contas da casa.

## Critérios de sucesso

- O Bruno consegue responder "quanto posso gastar hoje" olhando um único número no dashboard, sem abrir o app do banco.
- Uma despesa fixa cadastrada uma vez aparece nos meses seguintes sem recadastro manual.
- Uma compra parcelada no cartão aparece automaticamente como compromisso dos meses seguintes, sem lançamento manual.
- O Bruno cadastra uma metona (ex.: "Viagem") e aloca parte de um aporte da caixinha pra ela, vendo o progresso acumulado sem fazer conta de cabeça.

## Escopo

**Dentro desta rodada:**
- Card agregado de disponível no dashboard.
- Saldo de conta informado manualmente (snapshot editável).
- Flag `fixo` com replicação automática até dezembro.
- Extração de parcela da descrição do cartão (Nubank).
- Metona: cadastro (nome + valor-alvo) e alocação manual de aportes entre metonas.

**Fora desta rodada (fica pro roadmap, docs 09/10):**
- Motor de projeção completo e simulador (doc 06) — só faz sentido depois que os itens acima estiverem validados com dado real.
- Detecção automática de recorrência (sem o usuário marcar a flag).
- Data-alvo, ritmo de aporte necessário ou qualquer projeção sobre a metona — v1 só soma o que já foi alocado.
- Tratamento de resgate/retirada da caixinha (risco nº 7, abaixo).
- Escopo compartilhado com a segunda pessoa (Fase 4) — este brief assume uso só pelo Bruno por enquanto.

## Riscos e suposições em aberto

| # | Suposição/risco | Como resolver |
|---|---|---|
| 1 | Formato da parcela na descrição do CSV do cartão (`1/10`) | Bruno confirma olhando o CSV real local antes da implementação — **bloqueante** |
| 2 | Saldo de conta: manual vs. capturado do CSV | Confirmar se o CSV de conta corrente do Nubank traz coluna de saldo |
| 3 | Flag `fixo`: no orçamento por categoria ou no lançamento? | Decisão de modelagem — recomendação: orçamento por categoria |
| 4 | Replicação "até dezembro": ano corrente só, ou contínua? | Confirmar com o Bruno antes de implementar a repetição |
| 5 | Card "disponível" pode ficar enganoso se nem toda categoria tem orçamento definido | Definir regra clara: categoria sem orçamento não soma nem subtrai do disponível, e a interface avisa isso |
| 6 | Como o sistema sabe que uma transação neutra é um aporte de caixinha (ex.: "Aplicação RDB") e não outra transferência qualquer? | Confirmar se dá pra usar a descrição padrão do Nubank como identificador, no mesmo padrão já usado pra "Pagamento de fatura" (D21) |
| 7 | Resgate/retirada da caixinha: reduz o progresso já alocado numa metona? | Fora de escopo na v1 — só soma aportes; a interface deve deixar claro que resgate não é tratado ainda |
| 8 | Alocação parcial de um aporte: a sobra fica "não alocada" pra sempre, ou o Bruno é lembrado de completar? | v1: só mostrar o valor não alocado, sem lembrete ativo |

## Próximos passos sugeridos

PRD ou spec técnica detalhando os cinco itens do escopo, com o arquiteto (Winston) decidindo a modelagem da flag `fixo`, do saldo de conta e da tabela de alocação de metona antes de virar história de implementação.
