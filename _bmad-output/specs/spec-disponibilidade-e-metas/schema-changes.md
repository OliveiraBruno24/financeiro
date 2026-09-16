# Mudanças de schema e implementação

Detalhe técnico que dá suporte às capabilities do `SPEC.md`. Toda tabela/coluna nova
segue as convenções de `lib/db/schema.ts` (id `text` primary key, dinheiro em
`integer` centavos, datas de competência `text` ISO).

## CAP-1 — Saldo de conta

Colunas novas em `conta` (nullable — conta sem saldo informado continua funcionando
como hoje, só sem o card de disponível considerando ela):

```ts
saldoManualCentavos: integer('saldo_manual_centavos'),
saldoManualData: text('saldo_manual_data'), // 'YYYY-MM-DD'
```

Editável por uma nova rota `PATCH /api/contas/[id]` (ou reaproveitar a existente, se
já aceitar patch parcial — conferir `app/api/contas/route.ts`).

`lib/saldo.ts` (novo): `saldoAtual(contaId)` = `saldoManualCentavos` + soma de
`transacao.valorCentavos` onde `transacao.contaId = contaId` e
`transacao.data > saldoManualData` (estritamente depois — o snapshot já inclui o dia
informado). Conta sem `saldoManualData`: retorna `null` (não entra no agregado do
CAP-2, mesma regra de "não soma nem subtrai" do card).

## CAP-2 — Card "disponível este mês"

`lib/disponivel.ts` (novo), sem tabela nova. Para o mês consultado:

```
disponivel = soma(saldoAtual(conta) para cada conta tipo 'corrente'|'poupanca' com saldo informado)
           + soma(max(0, limiteCentavos - consumidoCentavos) para cada categoria com orcamento_mensal no mês)
```

Reaproveita `limitesDoMes` (`lib/orcamento.ts`) e o agrupamento por categoria de
`lib/despesas.ts` (`agruparPorCategoria`) pro "consumido". Categoria sem
`orcamento_mensal` vigente: não entra na soma (nem soma nem subtrai, conforme risco
nº 5 do brief).

## CAP-3 — Despesa fixa

Uma coluna em `orcamento_mensal`:

```ts
fixo: integer('fixo', { mode: 'boolean' }).notNull().default(false),
```

**Sem lógica de replicação nova.** `orcamento_mensal` já vale do mês em que foi
definido até o próximo registro da mesma categoria (D18) — isso já é o "replica pros
meses seguintes" que o Bruno pediu. `fixo` é só uma etiqueta: marca que aquele limite
é uma despesa certa (aluguel, internet), não um teto discricionário (lazer, por
exemplo). Efeitos:

- Na tela de orçamento, categorias `fixo` aparecem com um indicador visual distinto.
- Uma soma nova, "compromissos certos do mês" = soma de `limiteCentavos` de toda
  categoria com `fixo = true` vigente no mês (usa a mesma função `limitesDoMes`,
  filtrando por `fixo`).

Isso substitui a suposição original do brief (materializar linhas até dezembro) —
mais simples e sem o risco de o fixo "sumir" silenciosamente na virada do ano.

## CAP-4 — Parcelamento de cartão

`lib/importadores/nubank-cartao.ts`: extrair de `descricaoOriginal` o padrão
`/(\d+)\/(\d+)/` (ex.: "Loja X 1/10" → atual 1, total 10). Adicionar ao tipo
`LinhaNormalizada` (ou equivalente do parser de cartão):

```ts
parcelaAtual: number | null
parcelaTotal: number | null
```

Colunas novas em `transacao` (nullable, só populadas pra linhas vindas do importador
de cartão):

```ts
parcelaAtual: integer('parcela_atual'),
parcelaTotal: integer('parcela_total'),
```

Parser isolado em função pura testável (ex.: `extrairParcela(descricao: string)`),
pra ficar fácil de ajustar quando o Bruno confirmar o formato real do CSV.

## CAP-5 — Metona

Duas tabelas novas:

```ts
export const metona = sqliteTable('metona', {
  id: text('id').primaryKey(),
  nome: text('nome').notNull(),
  valorAlvoCentavos: integer('valor_alvo_centavos').notNull(),
  ativa: integer('ativa', { mode: 'boolean' }).notNull().default(true), // D17-like: nunca DELETE
  criadaEm: integer('criada_em', { mode: 'timestamp' }).notNull(),
})

export const metonaAlocacao = sqliteTable(
  'metona_alocacao',
  {
    transacaoId: text('transacao_id').notNull().references(() => transacao.id),
    metonaId: text('metona_id').notNull().references(() => metona.id),
    valorCentavos: integer('valor_centavos').notNull(),
    criadaEm: integer('criada_em', { mode: 'timestamp' }).notNull(),
  },
  (t) => ({ pk: primaryKey({ columns: [t.transacaoId, t.metonaId] }) })
)
```

Regra de validação de aplicação (não constraint de banco, mesma filosofia "menos
peça móvel" do projeto): soma de `metonaAlocacao.valorCentavos` para um
`transacaoId` não pode ultrapassar `abs(transacao.valorCentavos)` dessa transação —
conferir na rota que grava a alocação, não no schema.

Progresso de uma metona = soma de `metonaAlocacao.valorCentavos` onde
`metonaId = X`, exibido como valor e `%` de `valorAlvoCentavos`.

Qualquer transação pode ser escolhida pelo Bruno pra alocar (nenhum filtro
automático por descrição) — na UI, a ação de alocar fica disponível a partir de
qualquer linha do extrato.

## Ordem de migração sugerida

1. `conta.saldoManualCentavos` / `saldoManualData` (CAP-1) — não depende de nada.
2. `orcamento_mensal.fixo` (CAP-3) — não depende de nada.
3. `transacao.parcelaAtual` / `parcelaTotal` (CAP-4) — não depende de nada.
4. `metona` + `metona_alocacao` (CAP-5) — depende de `transacao` já existir (FK).
5. CAP-2 (`lib/disponivel.ts`) — depende de 1 e 2 estarem migrados e com dado.

Uma migração `drizzle-kit` por item é mais seguro que uma única migração grande —
mais fácil de reverter isoladamente se algo der errado.
