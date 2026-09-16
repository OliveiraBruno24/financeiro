---
title: 'Saldo de conta corrente/poupança'
type: 'feature'
created: '2026-09-16'
status: 'in-review'
route: 'dispatch'
review_loop_iteration: 0
baseline_commit: '9ba016c2de97a7033f67d1a2906b10033d057ef4'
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
- [x] `lib/db/schema.ts` -- adicionar as duas colunas nullable em `conta` -- pré-requisito de tudo
- [x] rodar `npm run db:gerar` -- gera a migração -- nunca escrever SQL de migração à mão
- [x] `lib/saldo.ts` -- criar `saldoAtual(contaId)` -- função pura, testável isoladamente
- [x] `app/api/contas/[id]/route.ts` -- `PATCH` com validação (inteiro, conta existe) -- única via de escrita do saldo nesta história

**Acceptance Criteria:**
- Given uma conta sem saldo informado, when `saldoAtual(contaId)` é chamado, then retorna `null`.
- Given uma conta com saldo informado numa data e transações estritamente posteriores, when `saldoAtual(contaId)` é chamado, then retorna o saldo somado corretamente às transações.
- Given um `PATCH /api/contas/[id]` com `saldoManualCentavos` não inteiro, when a rota processa, then responde 400 sem alterar o banco.

## Implementation Notes

- `saldoManualCentavos`/`saldoManualData` adicionadas a `conta` (migração `0004_pretty_veda.sql`, gerada por `npm run db:gerar`).
- `lib/saldo.ts`: `saldoAtual(contaId)` — `null` sem saldo informado; senão soma `valorCentavos` de `transacao` com `data > saldoManualData` (filtro `>` estrito, agregado via `sql\`coalesce(sum(...), 0)\`` para não quebrar quando não há transações depois).
- `app/api/contas/[id]/route.ts` (novo): `PATCH` aceita `saldoManualCentavos`/`saldoManualData` parcialmente; 404 se a conta não existe, 400 se `saldoManualCentavos` não for inteiro (ou null) ou `saldoManualData` não for `YYYY-MM-DD` (ou null); não altera `nome`/`instituicao`/`tipo`. `POST /api/contas` e os importadores não foram tocados.
- Efeito colateral necessário: `app/api/dinheiro/route.ts` construía a conta "Dinheiro físico" com um literal que agora precisa incluir `saldoManualCentavos: null, saldoManualData: null` para bater com o tipo de `conta` (o `select` anterior já retorna as colunas novas) — sem isso `npx tsc --noEmit` quebrava. Comportamento não muda (carteira de dinheiro nunca tinha saldo manual mesmo).
- Verificado com script ad-hoc via `npx tsx` (criado e removido, não commitado) cobrindo os 4 cenários da matriz: sem saldo → `null`; saldo sem transações depois → valor exato; saldo + transações depois → soma correta; transação na mesma data do snapshot → não entra na soma. Os três `console.log` bateram com o esperado.

## Spec Change Log

## Review Triage Log

- **high** — `lib/saldo.ts` `saldoAtual()` soma `transacao.valorCentavos` sem join em `transacao_override`/filtro `ignorada`, inconsistente com `saldoDinheiroAte` (`lib/extrato.ts`), que exclui ignoradas explicitamente. Verificado lendo os dois arquivos lado a lado. → **patch**.
- **medium** — `app/api/contas/[id]/route.ts`: `saldoManualCentavos` e `saldoManualData` podem ser setados independentemente, criando meio-estado (um non-null, outro null) que `saldoAtual` silenciosamente trata como "sem saldo". Verificado no código da rota. → **patch**.
- **medium** — `app/api/contas/[id]/route.ts`: PATCH aceita qualquer `conta.tipo`, incluindo `cartao_credito` (quebra o modelo de fatura/vencimento, D20-D22) e `dinheiro` (contradiz D16, carteira nasce em zero). Verificado: nenhuma checagem de tipo na rota. → **patch**.
- **medium** — `app/api/contas/[id]/route.ts`: `await req.json()` sem try/catch (JSON malformado → 500 não tratado) e `'x' in corpo` lança `TypeError` se `corpo` for `null`/primitivo. Mesma classe de defeito (corpo não validado antes de uso), agrupados. Verificado no código. → **patch**.
- **medium** — `app/api/contas/[id]/route.ts`: `DATA_ISO` só confere o formato (`\d{4}-\d{2}-\d{2}`), aceitando datas inválidas tipo `2026-13-40`, que corrompem silenciosamente a comparação `gt()` em `saldoAtual`. Verificado no regex e no uso posterior. → **patch**.
- **low** — `docs/10-DECISOES-E-ABERTOS.md` (A7) segue redigido como pergunta aberta mesmo esta história já tendo escolhido e implementado a opção manual; `CLAUDE.md` "Estado atual" ainda marca o item como não implementado. Verificado lendo os dois arquivos. → **patch** (aplicado diretamente, edição de documentação).
- **defer** — Ausência de qualquer test runner no projeto (nenhum `*.test.ts`, nenhum runner em `package.json`) significa zero cobertura de regressão pra `saldoAtual`/rota nova. Pré-existente ao projeto inteiro (confirmado por busca do próprio revisor de verification-gap) e a própria spec desta história já optou conscientemente por verificação manual via script ad-hoc no lugar de introduzir um framework de teste — não é problema desta história. → registrado em `deferred-work.md`.
- **rejeitado** — Achado de que as Acceptance Criteria da história não cobrem o contrato da rota PATCH: o fix seria editar esta própria spec, o que a triagem rejeita por regra explícita.

## Verification

**Commands:**
- `npm run db:gerar` -- expected: gera um novo arquivo de migração sem erros; `meta/_journal.json` ganha entrada com `when` maior que a anterior
- `npm run db:migrar` -- expected: aplica a migração num banco local sem erro
- `npx tsc --noEmit` -- expected: sem erros de tipo

**Manual checks (if no CLI):**
- Não há test runner no projeto ainda (nenhum `*.test.ts` existe) e introduzir um é fora do escopo desta história -- verificar `saldoAtual` rodando um script ad-hoc via `npx tsx` contra os cenários da matriz acima, sem commitar o script.
