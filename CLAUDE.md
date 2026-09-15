# Memória do projeto — Sistema Financeiro (codinome: **Cofre**)

> Este arquivo é a memória de contexto do projeto. Qualquer sessão nova do Claude
> deve ler este arquivo primeiro, depois `docs/README.md`.
> Última atualização: 2026-09-13

## Quem é quem

- **Bruno** — dono do projeto, usuário principal. Já conectou as contas dele no `meu.pluggy.ai`.
- **Pessoa 2** — divide as contas com o Bruno. Na Fase 1 ela é
  apenas uma *pessoa* etiquetada dentro da conta do Bruno; na Fase 2 ela vira um
  *usuário* com login próprio e conexões bancárias próprias.

## O que é o produto

Painel web de controle financeiro pessoal e de casal, alimentado por Open Finance
(Pluggy), com:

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
| D2 | Agregador = **Pluggy**, via **Meu Pluggy** (gratuito, uso pessoal). Não usar plano comercial enquanto for uso próprio. |
| D3 | As contas de cada pessoa ficam sob as **credenciais Meu Pluggy dela** — o uso gratuito é restrito a contas do próprio titular (ver `docs/07`). |
| D4 | A verdade bruta vem da Pluggy; **toda edição humana vive em tabela de override** e nunca é sobrescrita pelo sync. |
| D5 | WhatsApp fica fora do MVP — só planejamento. |
| D6 | Entrega atual = **documentação de arquitetura**, sem código ainda. |

## Estado atual

- [x] Descoberta e pesquisa técnica (Pluggy, limites de Open Finance, WhatsApp)
- [x] Documentação de arquitetura, regras de negócio, modelo de dados e fluxos
- [ ] Credenciais de API do Meu Pluggy obtidas
- [ ] Scaffold do projeto (nada de código escrito ainda)

## Convenções para próximas sessões

- Idioma de tudo (docs, código, commits, UI): **português do Brasil**.
- Dinheiro em **centavos (inteiro)**, nunca float. Moeda sempre BRL.
- Datas em UTC no banco, exibidas em `America/Sao_Paulo`.
- Regras de negócio são numeradas `RN-XXX` em `docs/02-REGRAS-DE-NEGOCIO.md`.
  Ao implementar, cite o número da regra no código/commit.
- Nunca commitar `clientId`/`clientSecret` da Pluggy. Só variável de ambiente.

## Estrutura

```
financeiro/
├── CLAUDE.md                    ← você está aqui
└── docs/
    ├── README.md                  índice
    ├── 01-VISAO-E-ESCOPO.md
    ├── 02-REGRAS-DE-NEGOCIO.md    ← leitura rápida, em tópicos
    ├── 03-ARQUITETURA.md
    ├── 04-MODELO-DE-DADOS.md
    ├── 05-FLUXOS.md               ← fluxogramas
    ├── 06-MOTOR-DE-PROJECAO.md
    ├── 07-INTEGRACAO-PLUGGY.md
    ├── 08-WHATSAPP.md
    ├── 09-ROADMAP.md
    └── 10-DECISOES-E-ABERTOS.md
```
