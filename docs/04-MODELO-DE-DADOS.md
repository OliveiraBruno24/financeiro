# 04 — Modelo de dados

> ⚠️ **Parcialmente superado (D11/D12, doc 10).** Este documento descreve o modelo
> pensado para Pluggy/Postgres. O projeto pivotou para CSV + SQLite: as tabelas
> `conexao`, e os campos `pluggy_*`, não existem mais. `transacao` e
> `transacao_override` sobrevivem conceitualmente (bruto vs. humano), mas mais
> simples. **Fonte de verdade do schema real: `lib/db/schema.ts`.**

Postgres. Valores monetários sempre em **centavos** (`bigint`), nunca `float`
(RN-120). Datas em `timestamptz` (UTC), exibidas em `America/Sao_Paulo`.

## Mapa das tabelas

```mermaid
erDiagram
    USUARIO ||--o{ PESSOA : "pode ter (F2)"
    PESSOA ||--o{ CONEXAO : possui
    PESSOA ||--o{ MEMBRO_GRUPO : participa
    GRUPO ||--o{ MEMBRO_GRUPO : tem
    CONEXAO ||--o{ CONTA : agrupa
    CONTA ||--o{ TRANSACAO : registra
    TRANSACAO ||--o| TRANSACAO_OVERRIDE : "editada por"
    TRANSACAO ||--o{ RATEIO : "dividida em"
    RATEIO }o--|| PESSOA : "cabe a"
    CATEGORIA ||--o{ CATEGORIA : "filha de"
    CATEGORIA ||--o{ TRANSACAO : classifica
    REGRA_CATEGORIA }o--|| CATEGORIA : aponta
    TRANSACAO ||--o| PAR_INTERNO : "pareada em"
    RECORRENCIA }o--|| CATEGORIA : prevista
    COMPROMISSO }o--|| CATEGORIA : agendado
```

---

## Identidade e escopo

### `usuario`
Quem faz login. Fase 1: uma linha.

| coluna | tipo | nota |
|---|---|---|
| id | uuid PK | |
| email | text unique | |
| nome | text | |
| senha_hash | text | |
| tfa_secret | text null | |
| criado_em | timestamptz | |

### `pessoa`
A quem o dinheiro pertence (RN-001).

| coluna | tipo | nota |
|---|---|---|
| id | uuid PK | |
| nome | text | "Bruno", "Renata" |
| usuario_id | uuid null FK→usuario | nulo na Fase 1 para quem não tem login (RN-002) |
| criado_por | uuid FK→usuario | |
| reserva_minima_centavos | bigint default 0 | RN-091 |
| meta_poupanca_pct | numeric(5,2) null | |
| meta_poupanca_centavos | bigint null | usar um ou outro |

### `grupo` e `membro_grupo`

`grupo`: `id`, `nome`, `dono_pessoa_id`, `criado_em`.

`membro_grupo`: `grupo_id`, `pessoa_id`, `cota_pct numeric(5,2)`, `papel` (`dono`,
`membro`), `entrou_em`, `saiu_em null`.
Restrição: soma de `cota_pct` dos membros ativos = 100 (RN-005).

---

## Conexões e contas

### `conexao`
Um `item` da Pluggy (RN-010).

| coluna | tipo | nota |
|---|---|---|
| id | uuid PK | |
| pessoa_id | uuid FK | titular (RN-011) |
| pluggy_item_id | text unique | |
| conector_id | int | id do banco na Pluggy |
| conector_nome | text | |
| status | enum | `ativa`, `sincronizando`, `erro_credencial`, `aguardando_mfa`, `consentimento_expirado`, `parcial` (RN-012) |
| consentimento_expira_em | timestamptz null | RN-013 |
| ultimo_sync_em | timestamptz null | |
| ultimo_erro | jsonb null | |

Índice único parcial: `(pessoa_id, conector_id) where status <> 'removida'` — impede
conexão duplicada (RN-014).

### `conta`

| coluna | tipo | nota |
|---|---|---|
| id | uuid PK | |
| conexao_id | uuid FK | |
| pessoa_id | uuid FK | desnormalizado de propósito, para filtro rápido |
| pluggy_account_id | text unique | |
| tipo | enum | `corrente`, `poupanca`, `cartao_credito`, `investimento` (RN-020) |
| nome | text | |
| numero_mascarado | text | |
| saldo_centavos | bigint | |
| limite_centavos | bigint null | cartão |
| fatura_fecha_dia | int null | cartão |
| fatura_vence_dia | int null | cartão |
| eh_reserva | boolean default false | RN-025 |
| pertence_ao_grupo_id | uuid null FK→grupo | conta conjunta de verdade (RN-024) |
| incluir_no_caixa | boolean | derivado do tipo, editável |
| saldo_atualizado_em | timestamptz | RN-026 |

---

## Transações

### `transacao` — camada bruta, **somente escrita pelo sync** (RN-030)

| coluna | tipo | nota |
|---|---|---|
| id | uuid PK | |
| conta_id | uuid FK | |
| pessoa_id | uuid FK | |
| pluggy_transaction_id | text unique | RN-032 |
| dedup_hash | text | `(conta, data, valor, descrição normalizada)` |
| data | date | competência (RN-036) |
| data_compensacao | date null | |
| valor_centavos | bigint | negativo = despesa (RN-033) |
| descricao_original | text | |
| descricao_limpa | text | |
| estabelecimento | text null | chave das regras |
| categoria_pluggy | text null | |
| status | enum | `confirmada`, `pendente`, `estornada` (RN-034/035) |
| parcela_atual | int null | |
| parcela_total | int null | RN-044 |
| moeda_original | text null | |
| valor_original | bigint null | RN-121 |
| payload_bruto | jsonb | o que a Pluggy devolveu, intocado |
| criada_em / atualizada_em | timestamptz | |

Índices: `(pessoa_id, data desc)`, `(conta_id, data desc)`, `(estabelecimento)`,
`dedup_hash`.

### `transacao_override` — camada humana, **nunca tocada pelo sync** (RN-031)

| coluna | tipo | nota |
|---|---|---|
| transacao_id | uuid PK FK | 1:1 |
| categoria_id | uuid null FK | correção manual, precedência máxima (RN-050) |
| descricao | text null | apelido dado pelo usuário |
| compartilhada_com_grupo_id | uuid null FK | RN-060 |
| tipo_rateio | enum null | `igual`, `cotas`, `percentual`, `valor` (RN-061) |
| ignorada | boolean default false | RN-055 |
| observacao | text null | |
| editado_por | uuid FK→usuario | |
| editado_em | timestamptz | |

### `rateio`
Uma linha por pessoa que arca com um pedaço da transação.

`transacao_id`, `pessoa_id`, `valor_centavos`, `origem` (`automatico`, `manual`).
Restrição: soma dos `valor_centavos` = valor da transação (RN-061, RN-122).

### `par_interno`
Transferência interna ou pagamento de fatura pareado (RN-040 a RN-046).

`id`, `transacao_saida_id`, `transacao_entrada_id`, `tipo` (`transferencia`,
`pagamento_fatura`, `aplicacao`, `resgate`, `acerto_entre_pessoas`), `confianca`
(0–1), `confirmado_por_usuario boolean`.

Transação que aparece em um `par_interno` é excluída de todos os agregados de receita
e despesa.

---

## Categorias

### `categoria`
Árvore de 2 níveis, própria do sistema (RN-051).

`id`, `nome`, `pai_id null`, `tipo` (`despesa`, `receita`, `neutra`), `cor`, `icone`,
`escopo_pessoa_id null`, `escopo_grupo_id null`, `arquivada boolean`, `eh_sistema boolean`.

### `de_para_categoria_pluggy`
`categoria_pluggy text PK`, `categoria_id uuid FK`. Tabela semeada uma vez e ajustável.

### `regra_categoria` (RN-053, RN-054)
`id`, `escopo_pessoa_id null`, `escopo_grupo_id null`, `tipo_match`
(`estabelecimento_igual`, `descricao_contem`, `regex`, `valor_entre`), `padrao text`,
`categoria_id`, `prioridade int`, `ativa boolean`, `criada_em`.

---

## Compromissos, recorrências e projeção

### `recorrencia` (RN-082)
Padrão detectado ou cadastrado à mão.

`id`, `pessoa_id`, `grupo_id null`, `descricao`, `categoria_id`, `valor_medio_centavos`,
`dia_do_mes int`, `periodicidade` (`mensal`, `semanal`, `anual`), `confianca`,
`status` (`sugerida`, `confirmada`, `descartada`), `ativa_desde`, `ativa_ate null`.

### `compromisso`
Tudo que já se sabe que vai sair/entrar numa data futura (RN-081, primeira faixa).

`id`, `pessoa_id`, `conta_id null`, `categoria_id`, `descricao`, `valor_centavos`,
`data_prevista date`, `origem` (`parcela_cartao`, `fatura`, `recorrencia`,
`manual`, `simulacao_planejada`), `transacao_origem_id null`, `grupo_id null`,
`confianca` (`certo`, `previsto`, `estimado`).

### `simulacao` (RN-087 — só grava se o usuário mandar)
`id`, `pessoa_id`, `titulo`, `valor_centavos`, `data`, `parcelas int`, `categoria_id`,
`conta_id null`, `grupo_id null`, `resultado jsonb`, `criada_em`, `status`
(`rascunho`, `planejada`, `descartada`).

---

## Operacional

### `sync_log` (RN-113)
`id`, `conexao_id`, `iniciado_em`, `terminado_em`, `gatilho` (`cron`, `webhook`,
`manual`), `novas int`, `atualizadas int`, `removidas int`, `erro jsonb null`.

### `alerta` (RN-100, RN-101)
`id`, `escopo_pessoa_id null`, `escopo_grupo_id null`, `tipo`, `severidade`,
`titulo`, `corpo`, `dados jsonb`, `criado_em`, `lido_em null`, `enviado_em null`,
`chave_antirrepeticao text` + índice único em `(chave_antirrepeticao, dia)`.

### `auditoria` (RN-056)
`id`, `usuario_id`, `entidade`, `entidade_id`, `acao`, `antes jsonb`, `depois jsonb`,
`criado_em`.

---

## Consultas que precisam ser rápidas

1. **Caixa do escopo** — soma de `conta.saldo_centavos` onde `incluir_no_caixa` e a
   pessoa está no escopo. Trivial.
2. **Despesas por categoria no período** — join `transacao` + `transacao_override` +
   `categoria`, excluindo o que está em `par_interno` e o que está `ignorada`.
   Índice em `(pessoa_id, data)` resolve.
3. **Extrato do escopo pessoal com rateio** — quando a transação é compartilhada, o
   valor exibido vem de `rateio` daquela pessoa, não de `transacao.valor_centavos`
   (RN-065). Vale criar uma **view** `v_transacao_efetiva` que já resolve override,
   rateio e pareamento — e fazer todo o resto do sistema ler dessa view, nunca da
   tabela crua. É a peça que evita bug de número divergente entre telas.
4. **Acerto de contas** — agregação de `rateio` cruzada com quem pagou (RN-063).
