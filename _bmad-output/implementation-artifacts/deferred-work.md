- source_spec: `_bmad-output/specs/spec-disponibilidade-e-metas/stories/1-saldo-de-conta.md`
  summary: Projeto não tem nenhum test runner (nem vitest/jest, nem *.test.ts) — zero cobertura de regressão pra qualquer lib nova.
  evidence: Confirmado por busca no repo inteiro (git log, package.json, scripts/) — pré-existente a esta história, não causado por ela. A própria spec já optou por verificação manual ad-hoc em vez de introduzir tooling de teste nesta rodada.
- source_spec: `_bmad-output/specs/spec-disponibilidade-e-metas/stories/2-card-disponivel.md`
  summary: Não há como "desinformar" o saldo de uma conta pela UI (voltar pra "sem saldo informado") — só cadastrar/editar.
  evidence: A API (PATCH /api/contas/[id], história 1) já suporta enviar saldoManualCentavos e saldoManualData como null juntos; falta só o botão. Os Boundaries desta história restringiram deliberadamente a UI a "sem CRUD de conta", então isso fica pra uma rodada futura, não bloqueia o card nem a edição normal.
