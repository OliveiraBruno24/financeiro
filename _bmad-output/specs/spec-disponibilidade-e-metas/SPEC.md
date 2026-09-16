---
id: SPEC-disponibilidade-e-metas
companions: [schema-changes.md]
sources: [../../planning-artifacts/briefs/brief-Cofre-2026-09-16/brief.md]
---

> **Canonical contract.** This SPEC and the files in `companions:` are the complete, preservation-validated contract for what to build, test, and validate.

# Cofre — Disponibilidade real, gasto fixo, parcelamento e metona

## Why

O Cofre registra e categoriza bem o passado, mas não responde três perguntas que motivaram o produto: quanto o Bruno tem agora, quanto ainda pode gastar este mês, e como estão indo os objetivos grandes de poupança (metonas). É uma dor a resolver — cada uma dessas respostas hoje exige abrir o app do banco ou fazer conta de cabeça.

## Capabilities

- **CAP-1 — Saldo de conta**
  - **intent:** Bruno registra e mantém um saldo de referência por conta (corrente/poupança), pra saber quanto tem de fato a qualquer momento.
  - **success:** Informado um saldo numa data, o saldo atual exibido soma corretamente as transações da conta a partir dessa data.

- **CAP-2 — Card "disponível este mês"**
  - **intent:** Bruno vê, num único número no dashboard, quanto ainda pode gastar este mês, combinando o saldo real das contas com o que sobra do orçamento por categoria.
  - **success:** O valor exibido bate com a soma manual de saldo das contas + soma do que sobra em cada categoria orçada (uma categoria estourada contribui zero, nunca negativo).

- **CAP-3 — Despesa fixa**
  - **intent:** Bruno marca uma categoria orçada como despesa certa (fixa), e ela passa a ser tratada como compromisso garantido nos meses seguintes sem precisar recadastrar o valor todo mês.
  - **success:** Uma categoria marcada fixo aparece destacada como despesa certa e entra na soma de "compromissos certos" de qualquer mês seguinte, enquanto o orçamento dessa categoria não for redefinido.

- **CAP-4 — Parcelamento de cartão**
  - **intent:** O sistema reconhece automaticamente quando uma compra no cartão é parcelada, a partir da própria descrição já presente no extrato.
  - **success:** Uma compra importada com o padrão de parcela na descrição tem a parcela atual e o total de parcelas registrados; sem o padrão, a importação segue normal, sem quebrar.

- **CAP-5 — Metona**
  - **intent:** Bruno cadastra objetivos grandes de poupança (metona) e aloca manualmente partes de qualquer transação de aporte já importada entre uma ou mais metonas, acompanhando o progresso de cada uma.
  - **success:** Criada uma metona e alocada parte de uma transação a ela, o progresso mostrado (valor e %) reflete a soma de tudo que já foi alocado a essa metona.

## Constraints

- Todo valor monetário em centavos inteiros; datas de competência em ISO (`YYYY-MM-DD`) sem fuso.
- Mudança de schema só via migração do drizzle-kit (SQLite) — nunca `ALTER` manual.
- Nenhuma tabela nova introduz `DELETE` físico onde o projeto já usa "desativar" como padrão (categoria, D17) — metona segue o mesmo padrão.
- Nenhuma heurística automática decide qual transação é um "aporte de caixinha" elegível pra metona — a alocação é sempre um ato manual do usuário sobre a transação que ele escolher.
- O dado de parcela extraído na importação é camada bruta, como o resto do payload importado — não é editável pela camada de override humano (RN-030/031).

## Non-goals

- Motor de projeção completo e simulador (doc 06).
- Detecção automática de recorrência (sem o usuário marcar `fixo`).
- Prazo, data-alvo ou taxa de poupança projetada em metona — v1 só soma o que já foi alocado.
- Tratamento de resgate/retirada da caixinha — não reduz o progresso já alocado.
- Escopo compartilhado com a segunda pessoa (Fase 4 do roadmap).

## Success signal

Bruno olha o dashboard e responde, sem abrir o app do banco: quanto tem agora, quanto ainda pode gastar este mês, e quanto do mês que vem já está garantido pelos fixos e parcelas em andamento. Quando guarda dinheiro pra um objetivo grande, vê o progresso de cada metona sem fazer conta de cabeça.

## Assumptions

- O formato da parcela na descrição do CSV do cartão (`N/M`) não foi confirmado num arquivo real — Bruno confirma localmente antes de considerar o parser (CAP-4) validado em produção; o parser fica isolado e fácil de ajustar caso o formato real seja diferente.
- CAP-3 revisa uma suposição do brief de origem: `orcamento_mensal` (D18) já herda o valor pro futuro até o próximo registro da mesma categoria, então `fixo` não precisa materializar linhas até dezembro nem tratar virada de ano — é só uma coluna de classificação. Ver `schema-changes.md`.

## Open Questions

- Metona atingida (alocado ≥ valor-alvo): o sistema marca como concluída automaticamente (sai da lista ativa) ou fica sempre aberta e editável?
