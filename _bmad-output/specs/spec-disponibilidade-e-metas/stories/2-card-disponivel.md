---
title: 'Card "disponível este mês"'
type: 'feature'
created: '2026-09-16'
status: 'in-review'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: 'c0f8d5144eb2ddb70def39920ea417ea2b0ac316'
context: ['{project-root}/_bmad-output/specs/spec-disponibilidade-e-metas/SPEC.md', '{project-root}/_bmad-output/specs/spec-disponibilidade-e-metas/schema-changes.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** O dashboard hoje só mostra receitas/despesas/resultado do mês fechado (retrovisor). Mesmo com saldo de conta implementado (história 1), nada combina isso com o orçamento por categoria pra responder "quanto eu ainda posso gastar este mês" — e a edição do saldo (história 1) ainda não tem interface nenhuma.

**Approach:** Um card "disponível este mês" no topo do dashboard = saldo das contas corrente/poupança + soma do que sobra em cada categoria orçada. Junto, uma pequena lista de contas corrente/poupança com edição inline do saldo de referência (o que a história 1 deixou só na API).

## Boundaries & Constraints

**Always:** dinheiro em centavos inteiros; categoria sem `orcamento_mensal` vigente no mês (registro ausente OU `limiteCentavos` nulo) não soma nem subtrai do disponível; categoria estourada (consumido > limite) contribui zero, nunca negativo; conta corrente/poupança sem saldo informado não entra na soma e não trava a página — aparece na lista de contas com um convite claro pra informar o saldo. `lib/disponivel.ts` é o único lugar que lê tanto a visão de caixa quanto a de consumo na mesma função — está descrito assim de propósito (CLAUDE.md separa as duas visões; este card é a exceção documentada porque é exatamente o que agrega as duas).

**Never:** não implementar motor de projeção nem qualquer previsão pro mês seguinte (isso é outra frente, fora do brief atual). Não criar uma tela `/contas` completa — a edição de saldo é uma lista simples embutida no dashboard, sem CRUD de conta (nome/instituição/tipo continuam só via `/importar`).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Nenhuma conta corrente/poupança tem saldo informado | todas com `saldoManualData` nulo | card mostra só a soma do orçamento (contas contribuem 0), com aviso de que nenhuma conta tem saldo | N/A |
| Categoria sem orçamento no mês | sem registro em `orcamento_mensal` para o mês | não soma nem subtrai no disponível | N/A |
| Categoria com orçamento zerado (`limiteCentavos = null` vigente) | registro existe, mas `limiteCentavos` nulo | tratada igual a "sem orçamento" — não soma nem subtrai | N/A |
| Categoria estourada | `consumido > limiteCentavos` | contribui `0` pro agregado (nunca negativo) | N/A |
| Editar saldo de uma conta pela lista | usuário informa valor + data e salva | `PATCH /api/contas/[id]` chamado, página atualiza o card e a lista | mensagem de erro da API exibida inline se a validação falhar (história 1) |

</frozen-after-approval>

## Code Map

- `lib/orcamento.ts` `limitesDoMes(mes)` -- já retorna `Map<categoriaId, {limiteCentavos, definidoEm}>` -- reaproveitar, não duplicar
- `lib/despesas.ts` `buscarDespesas`, `buscarCategoriasDespesa`, `agruparPorCategoria` -- já calculam consumido por categoria -- reaproveitar pro "consumido" de cada categoria orçada
- `lib/saldo.ts` `saldoAtual(contaId)` (história 1) -- soma pro agregado
- `lib/disponivel.ts` (novo) -- `disponivelDoMes(mes)`: agrega saldo das contas `corrente`/`poupanca` (via `saldoAtual`, ignorando `null`) + soma de `max(0, limite - consumido)` por categoria orçada (vigente e com `limiteCentavos` não nulo)
- `app/api/contas/route.ts` -- `GET` já retorna todas as contas -- filtrar por `tipo` no componente/página, não mudar a rota
- `app/page.tsx` -- adicionar card "Disponível este mês" na seção `.cartoes` (primeira posição) e uma nova seção "Contas" listando `corrente`/`poupanca` com saldo atual + edição
- `components/SaldoConta.tsx` (novo, `'use client'`) -- mostra saldo atual (ou "sem saldo informado") de uma conta, com um pequeno formulário inline (valor + data) que chama `PATCH /api/contas/[id]`, no mesmo estilo de `components/LancamentoDinheiro.tsx` (useState/useTransition, erro inline, `router.refresh()` ou `router.push` no sucesso)

## Tasks & Acceptance

**Execution:**
- [x] `lib/disponivel.ts` -- criar `disponivelDoMes(mes)` -- função pura, agrega os dois cálculos
- [x] `components/SaldoConta.tsx` -- criar formulário inline de edição de saldo -- história 1 só tinha a API
- [x] `app/page.tsx` -- card "Disponível este mês" + seção "Contas" com `SaldoConta` por conta `corrente`/`poupanca` -- entrega visível da história
- [x] `npx tsc --noEmit` -- conferir tipos

**Acceptance Criteria:**
- Given uma conta corrente com saldo informado e uma categoria orçada com sobra, when o dashboard carrega, then o card "disponível" mostra a soma correta dos dois.
- Given uma categoria sem `orcamento_mensal` no mês, when `disponivelDoMes` é chamado, then essa categoria não altera o valor agregado.
- Given uma categoria estourada, when `disponivelDoMes` é chamado, then ela contribui exatamente `0` (nunca um valor negativo).
- Given uma conta sem saldo informado, when o usuário preenche valor e data na lista de contas e salva, then o `PATCH` é chamado e o card/lista atualizam com o novo saldo.

## Implementation Notes

- `disponivelDoMes` reaproveita `saldoAtual` (história 1), `limitesDoMes` e `agruparPorCategoria`/`buscarDespesas`/`buscarCategoriasDespesa` sem duplicar lógica, como pedido no Code Map.
- `nenhumaContaComSaldo` só liga quando existe ao menos uma conta corrente/poupança e todas estão sem saldo — uma base sem nenhuma conta desse tipo cai no aviso "nenhuma conta cadastrada" (não confundir os dois avisos).
- `SaldoConta` reaproveita o padrão de `LancamentoDinheiro`/`LinhaTransacao` (useState/useTransition, erro inline, `router.refresh()`).
- Verificado manualmente rodando `npm run dev` contra o `data/cofre.db` real: criada conta de teste, saldo informado (PATCH), orçamento definido e consumo em cima/abaixo do limite (via `/api/orcamentos` e `/api/dinheiro`) — o card bateu com a soma esperada em cada caso, inclusive o caso de categoria estourada contribuindo `0`. Todos os dados de teste foram removidos do banco ao final (conferido: contas, transações e orçamento voltaram a zero).

## Spec Change Log

## Review Triage Log

## Verification

**Commands:**
- `npx tsc --noEmit` -- expected: sem erros de tipo
- `npm run dev` -- expected: dashboard carrega sem erro, card e lista de contas aparecem

**Manual checks (if no CLI):**
- Abrir o dashboard, criar/editar o saldo de uma conta pela nova lista, conferir visualmente que o card "disponível" muda de acordo. Sem test runner no projeto (mesma decisão da história 1) — verificação é manual + visual, já que o Bruno pediu pra rodar e atestar usabilidade.
