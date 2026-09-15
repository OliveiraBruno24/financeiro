# Memória do projeto — Sistema Financeiro (codinome: **Cofre**)

> Este arquivo é a memória de contexto do projeto. Qualquer sessão nova do Claude
> deve ler este arquivo primeiro, depois `docs/README.md`.
> Última atualização: 2026-09-15

## Quem é quem

- **Bruno** — dono do projeto, usuário principal.
- **Pessoa 2** — divide as contas com o Bruno. Na Fase 1 ela é
  apenas uma *pessoa* etiquetada dentro da conta do Bruno; na Fase 2 ela vira um
  *usuário* com login próprio.

## O que é o produto

Painel web de controle financeiro pessoal e de casal, alimentado por **extratos
CSV importados manualmente** (não mais Open Finance — ver D11), com:

1. **Dashboard por período** — caixa, receitas, despesas, evolução.
2. **Detalhamento categorizado** — categoria automática, sempre editável pelo usuário.
3. **Projeção e simulação** — "se eu gastar X, como fica este mês, os próximos e a
   minha poupança?".
4. **Escopos**: `Bruno`, `Pessoa 2`, `Compartilhado (grupo)` — o grupo soma as contas
   e saldos de quem estiver dentro dele.
5. **WhatsApp** (futuro, sem prazo) — alertas e lançamento de gastos por texto.

## Decisões já tomadas (não reabrir sem motivo)

| # | Decisão |
|---|---------|
| D1 | Fase 1 = **um único login (Bruno)** com perfis etiquetados; o modelo de dados já separa `usuario` de `pessoa` para virar multiusuário real sem migração dolorosa. |
| D4 | A verdade bruta vem da importação; **toda edição humana vive em tabela de override** e nunca é sobrescrita por uma reimportação. |
| D5 | WhatsApp fica fora do MVP — só planejamento. |
| D11 | **Abandonado o Open Finance/Pluggy.** Credenciais pessoais ficaram em status Trial (só Sandbox); sair disso exige due diligence de empresa/representante legal — fluxo de plataforma B2B, incompatível com projeto pessoal. Pivô para **importação manual de CSV**. Ver `docs/10` para o detalhe e `docs/07` (histórico, não implementar). |
| D12 | Banco de dados = **SQLite local** (arquivo `data/cofre.db`, fora do git), não Postgres. Sem Open Finance não há mais motivo pra hospedar na nuvem desde já. |
| D13 | Importação = **upload manual de CSV pela tela** (`/importar`). O `Identificador` que o Nubank inclui no CSV é a chave de dedup. |

## Estado atual

- [x] Documentação de arquitetura, regras de negócio, modelo de dados e fluxos (parte hoje histórica — ver avisos ⚠️ nos docs 02/03/04/07/09)
- [x] Pivô decidido e documentado (D11–D13)
- [x] Schema SQLite (`lib/db/schema.ts`): `conta`, `transacao`, `transacao_override`, `categoria`, `importacao`
- [x] Importador do CSV de **conta corrente do Nubank** (`Data,Valor,Identificador,Descrição`), com dedup
- [x] Upload pela tela (`/importar`) + criação de conta inline
- [x] Dashboard com totais (receitas/despesas/resultado) + extrato editável (categoria, ignorar)
- [ ] Importador do CSV de **cartão de crédito** do Nubank
- [ ] Importador do **Santander**
- [ ] Filtro do extrato por período
- [ ] Autenticação (o painel roda local, sem login ainda)
- [ ] Regras de categorização automática (`regra_categoria`) — hoje a categoria é só manual por linha

## Convenções para próximas sessões

- Idioma de tudo (docs, código, commits, UI): **português do Brasil**.
- Dinheiro em **centavos (inteiro)**, nunca float. Moeda sempre BRL.
- Datas de competência (`transacao.data`) como texto ISO `YYYY-MM-DD`, sem fuso — são calendário, não instante.
- Regras de negócio são numeradas `RN-XXX` em `docs/02-REGRAS-DE-NEGOCIO.md`. A seção B (conexão bancária) está obsoleta (D11); o resto ainda vale como referência.
- **Fonte de verdade do schema real é `lib/db/schema.ts`**, não o doc 04 (que descreve o modelo Pluggy/Postgres pré-pivô).
- Extratos CSV reais (pasta `extratoBank/`) e o banco (`data/`) nunca vão pro git — já no `.gitignore`. Contêm dado financeiro real (nomes, CPFs parciais, números de conta de terceiros em Pix).
- Nunca commitar segredos. Só variável de ambiente (`.env.local`, fora do git).

## Estrutura

```
financeiro/
├── CLAUDE.md                    ← você está aqui
├── app/
│   ├── page.tsx                   dashboard + extrato
│   ├── importar/page.tsx          upload de CSV
│   └── api/
│       ├── contas/route.ts
│       ├── importar/route.ts
│       └── transacoes/[id]/override/route.ts
├── components/LinhaTransacao.tsx  edição inline de categoria/ignorar
├── lib/
│   ├── db/                        schema Drizzle + conexão SQLite
│   ├── importadores/              um parser por formato de CSV (hoje só Nubank conta)
│   └── extrato.ts                 query + cálculo de totais
├── scripts/migrar.ts              roda migrações + semeia categorias padrão
└── docs/
    ├── README.md                  índice
    ├── 01-VISAO-E-ESCOPO.md
    ├── 02-REGRAS-DE-NEGOCIO.md    ⚠️ seção B obsoleta
    ├── 03-ARQUITETURA.md         ⚠️ parcialmente superado
    ├── 04-MODELO-DE-DADOS.md     ⚠️ parcialmente superado — use lib/db/schema.ts
    ├── 05-FLUXOS.md
    ├── 06-MOTOR-DE-PROJECAO.md
    ├── 07-INTEGRACAO-PLUGGY.md   ⚠️ abandonado, só histórico
    ├── 08-WHATSAPP.md
    ├── 09-ROADMAP.md              reescrito pós-pivô
    └── 10-DECISOES-E-ABERTOS.md   D11-D13 = o pivô
```
