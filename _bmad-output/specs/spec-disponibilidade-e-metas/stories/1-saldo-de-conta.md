---
title: 'Saldo de conta corrente/poupança'
type: 'feature'
created: '2026-09-16'
status: 'draft'
route: 'dispatch'
review_loop_iteration: 0
context: ['{project-root}/_bmad-output/specs/spec-disponibilidade-e-metas/SPEC.md', '{project-root}/_bmad-output/specs/spec-disponibilidade-e-metas/schema-changes.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Nenhuma conta corrente/poupança guarda saldo absoluto hoje — só o fluxo (receitas/despesas) do mês. O Bruno não consegue ver "quanto eu tenho" sem abrir o app do banco.

**Approach:** Adicionar um saldo de referência manual e editável por conta (valor em centavos + data), e uma função pura que soma esse saldo com as transações da conta estritamente posteriores a essa data.

## Boundaries & Constraints

**Always:** dinheiro em centavos inteiros; data em ISO (`YYYY-MM-DD`) sem fuso; mudança de schema só via `npm run db:gerar` (drizzle-kit), nunca SQL de migração escrito à mão; conta sem saldo informado continua funcionando exatamente como hoje (nada quebra em telas existentes).

**Never:** não criar tela de gestão de contas nesta história — a edição do saldo é só via API por ora; a UI de edição entra na história 2, junto do card "disponível", que é onde o valor passa a aparecer pro usuário. Não alterar `POST /api/contas` nem os importadores.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Saldo nunca informado | conta com `saldoManualData` nulo | `saldoAtual()` retorna `null` | N/A |
| Saldo informado, sem transações depois | `saldoManualCentavos=100000`, `saldoManualData='2026-09-01'`, sem transações após | retorna `100000` | N/A |
| Saldo informado, com transações depois | mesmo saldo acima + transações somando `-5000` após a data | retorna `95000` | N/A |
| Transação na mesma data do snapshot | `transacao.data == saldoManualData` | NÃO soma essa transação (snapshot já reflete o dia) — filtro `>` estrito | N/A |
| PATCH com `saldoManualCentavos` não inteiro | body inválido | rota rejeita | 400 com mensagem |
| PATCH em conta inexistente | `id` não existe em `conta` | rota rejeita | 404 |

</frozen-after-approval>

## Code Map

- `lib/db/schema.ts` -- tabela `conta`: adicionar `saldoManualCentavos` (integer, nullable) e `saldoManualData` (text, nullable) -- base de tudo
- `lib/db/migracoes/` -- migração gerada por `npm run db:gerar`, nunca escrita à mão -- convenção do projeto (CLAUDE.md)
- `lib/saldo.ts` (novo) -- `saldoAtual(contaId)`: lê a conta; se `saldoManualData` nulo retorna `null`; senão `saldoManualCentavos + soma(transacao.valorCentavos where contaId e data > saldoManualData)`
- `app/api/contas/route.ts` -- padrão de rota existente (GET/POST) a seguir para a nova rota; não alterar
- `app/api/contas/[id]/route.ts` (novo) -- `PATCH` valida e persiste `saldoManualCentavos`/`saldoManualData`

## Tasks & Acceptance

**Execution:**
- [ ] `lib/db/schema.ts` -- adicionar as duas colunas nullable em `conta` -- pré-requisito de tudo
- [ ] rodar `npm run db:gerar` -- gera a migração -- nunca escrever SQL de migração à mão
- [ ] `lib/saldo.ts` -- criar `saldoAtual(contaId)` -- função pura, testável isoladamente
- [ ] `app/api/contas/[id]/route.ts` -- `PATCH` com validação (inteiro, conta existe) -- única via de escrita do saldo nesta história

**Acceptance Criteria:**
- Given uma conta sem saldo informado, when `saldoAtual(contaId)` é chamado, then retorna `null`.
- Given uma conta com saldo informado numa data e transações estritamente posteriores, when `saldoAtual(contaId)` é chamado, then retorna o saldo somado corretamente às transações.
- Given um `PATCH /api/contas/[id]` com `saldoManualCentavos` não inteiro, when a rota processa, then responde 400 sem alterar o banco.

## Implementation Notes

## Spec Change Log

## Review Triage Log

## Verification

**Commands:**
- `npm run db:gerar` -- expected: gera um novo arquivo de migração sem erros; `meta/_journal.json` ganha entrada com `when` maior que a anterior
- `npm run db:migrar` -- expected: aplica a migração num banco local sem erro
- `npx tsc --noEmit` -- expected: sem erros de tipo

**Manual checks (if no CLI):**
- Não há test runner no projeto ainda (nenhum `*.test.ts` existe) e introduzir um é fora do escopo desta história -- verificar `saldoAtual` rodando um script ad-hoc via `npx tsx` contra os cenários da matriz acima, sem commitar o script.
