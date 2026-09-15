# 07 — Integração com a Pluggy

> ⚠️ **ABANDONADO (D11, doc 10).** As credenciais pessoais ficaram presas em status
> Trial (só Sandbox); sair disso exige due diligence de empresa/representante legal,
> incompatível com projeto pessoal. O projeto pivotou para importação manual de CSV.
> Este documento fica só como registro histórico do que foi pesquisado e por que não
> deu certo — não implementar nada daqui.

> Pesquisado em 13/09/2026. Preços e limites mudam — reconfirmar antes de implementar.

## Meu Pluggy × plano comercial

Você já usa o **meu.pluggy.ai**, e a boa notícia é que ele não é só um app: ele
**entrega credenciais de API** (`clientId` + `clientSecret`) para você usar nos seus
próprios projetos.

| | Meu Pluggy | Plano comercial |
|---|---|---|
| Custo | **Gratuito, sem prazo de expiração** | A partir de alguns milhares de reais/mês |
| Contas conectadas | Sem limite, **desde que sejam suas** | Conforme contrato |
| Acesso via API | Sim — saldos, extrato, dados de conta | Completo |
| Uso permitido | **Exclusivamente pessoal** | Comercial |
| Proibido | Atender clientes, gerenciar contas de **múltiplos CPFs**, comercializar | — |

### A consequência prática disso para o nosso caso

O uso gratuito é para as **suas próprias** contas. Um sistema em que o Bruno conecta
as contas da segunda pessoa sob as credenciais dele gerencia contas de outro CPF — e isso
cai fora do uso pessoal permitido.

**Solução (RN-011):** cada pessoa tem a própria conta no `meu.pluggy.ai` e as próprias
credenciais. O sistema guarda um par de credenciais **por pessoa** e usa o par certo
para cada conexão. Nada muda na experiência do casal: continua havendo um painel só
com o grupo compartilhado; o que muda é de quem são as credenciais usadas por baixo.

Isso empurra um pedaço da Fase 2 para a Fase 1 (o suporte a credenciais por pessoa),
mas é uma coluna a mais na tabela `pessoa` — barato agora, caro depois.

## Como obter as credenciais

1. Entrar em `meu.pluggy.ai` com a conta que já existe.
2. Ir na área de acesso via API / Dashboard e gerar `clientId` e `clientSecret`.
3. Guardar em variável de ambiente. Nunca no repositório (RN-131).

> O painel do Meu Pluggy tem um período de teste do Dashboard; o acesso à API
> permanece gratuito depois dele. Confirmar na hora de gerar.

## Conceitos da API

| Termo | O que é |
|---|---|
| **Connector** | A instituição. Dois tipos: *Pluggy* (acesso direto) e *Open Finance* (regulado, por consentimento). |
| **Item** | Uma conexão entre uma pessoa e uma instituição. É o `conexao` do nosso modelo. |
| **Account** | Uma conta dentro do item: corrente, poupança, cartão, investimento. |
| **Transaction** | Um lançamento. |
| **apiKey** | Token de servidor obtido de `clientId`+`clientSecret`. Vale **2 horas**. |
| **connectToken** | Token de vida curta (**30 minutos**) entregue ao navegador para abrir o widget. |

## Autenticação — o fluxo correto

```
POST /auth            { clientId, clientSecret }        -> apiKey (2h)
POST /connect_token   header X-API-KEY: apiKey          -> connectToken (30min)
```

O `clientSecret` **nunca** sai do servidor. O navegador só recebe o `connectToken`
(RN-132). Cachear a `apiKey` por, digamos, 100 minutos, para não pedir uma a cada
chamada.

## Endpoints que o sistema usa

| Uso | Endpoint |
|---|---|
| Criar/atualizar conexão | `POST /items`, `PATCH /items/{id}` |
| Estado da conexão | `GET /items/{id}` |
| Contas | `GET /accounts?itemId=` |
| Transações (paginado por cursor) | `GET /transactions` |
| Corrigir categoria | `PATCH /transactions/{id}` |
| Árvore de categorias | `GET /categories` |
| Regras de categoria do cliente | endpoints de *Category Rules* |
| Webhooks | `POST /webhooks` ou `webhookUrl` ao criar o item |

## Webhooks

Eventos de dados disponíveis:

`item/created` · `item/updated` · `item/deleted` · `item/error` ·
`item/waiting_user_input` · `item/waiting_user_action` · `item/login_succeeded` ·
`connector/status_updated` · `transactions/created` · `transactions/updated` ·
`transactions/deleted`

O payload traz `event`, `eventId`, `clientUserId`, `triggeredBy`
(`USER`, `CLIENT`, `SYNC`, `INTERNAL`) e os ids do recurso.

Só aceita **HTTPS**; `localhost` não serve — em desenvolvimento, usar um túnel
(ngrok/cloudflared) ou depender só do cron.

A documentação não descreve assinatura criptográfica do webhook. Por isso a
**RN-133**: tratar o corpo do webhook apenas como *gatilho*, e sempre buscar os dados
de verdade na API autenticada. Complementos: URL de webhook com segredo no caminho, e
`eventId` guardado para descartar reentrega duplicada.

## Limites operacionais do Open Finance — o que dita a frequência de sync

Os limites são **mensais**, por CPF + instituição + produto, e valem para a rede
inteira de Open Finance (não são invenção da Pluggy):

| Produto | Chamadas por mês | Equivale a |
|---|---|---|
| Saldo de conta | 420 | ~14 ×/dia |
| Transações recentes | **240** | **~8 ×/dia** |
| Transações de fatura de cartão | 30 | ~1 ×/dia |
| Limites e transações de cartão | 240 | ~8 ×/dia |
| Saldo e transações de investimento | 120 cada | ~4 ×/dia |
| Identidade, empréstimos | 4 | quase nunca |

**Daí sai a RN-110: sincronizar a cada 3 horas.** São 8 sincronizações por dia, que é
exatamente o teto de transações recentes. O sync manual (RN-111) precisa de trava,
senão um dia de cliques ansiosos queima o mês inteiro.

Ao estourar o limite, o item fica em `PARTIAL_SUCCESS`, com aviso de qual produto
parou de atualizar até o mês seguinte — daí a RN-114, que exige mostrar isso no painel
em vez de deixar o usuário achando que o sistema quebrou.

**Corolário importante (RN-014):** dois itens ativos para a mesma pessoa e mesmo banco
consomem **dobrado** do mesmo limite. Conexão velha tem que ser apagada, não só
ignorada.

## Latência dos dados

Conectores de Open Finance podem levar **até 24 horas** para uma transação nova
aparecer. Isso não é defeito do sistema, e a interface precisa comunicar bem: o carimbo
"atualizado há X" da RN-026 existe exatamente para isso. Um sistema que promete tempo
real e entrega 8 horas de atraso perde a confiança do usuário na primeira semana.

## Categorização da Pluggy

A Pluggy devolve `category` como texto, vindo de um classificador próprio, numa árvore
de até 3 níveis, consultável em `GET /categories`. Dá para corrigir via
`PATCH /transactions/{id}`, e a correção realimenta o modelo deles. Existem também
*Category Rules* por cliente, com correspondência exata e insensível a maiúsculas.

**Mesmo assim, mantemos árvore e regras próprias** (RN-051, RN-054). Motivos: a
taxonomia deles não é a nossa; regras próprias suportam regex e faixa de valor;
categoria compartilhada por grupo é conceito nosso; e o histórico não pode depender de
uma taxonomia externa que pode mudar. A categoria da Pluggy vira **sugestão inicial**,
traduzida pelo de-para.

## Riscos a validar no piloto

1. **Atualização automática nas credenciais do Meu Pluggy.** A documentação distingue
   ambiente de desenvolvimento (sem sync automático) de produção (com sync). Onde o
   Meu Pluggy se encaixa precisa ser testado: se não houver sync automático, o cron
   passa a chamar `PATCH /items/{id}` explicitamente — ainda dentro dos limites acima.
2. **Convenção de sinal no cartão de crédito** (RN-033). Conferir com dados reais
   antes de confiar nos totais.
3. **Dados de parcelamento.** Nem toda instituição informa `parcela_atual` e
   `parcela_total`. Onde faltar, extrair do texto da descrição (`03/10`) e, no pior
   caso, deixar o usuário informar.
4. **Fatura de cartão.** Confirmar como vêm a data de fechamento, a de vencimento e o
   valor da fatura aberta — a projeção depende disso (fluxo 6).

---

**Fontes:** [Meu Pluggy](https://www.pluggy.ai/meu-pluggy) ·
[FAQ da documentação](https://docs.pluggy.ai/page/faq) ·
[Webhooks](https://docs.pluggy.ai/docs/webhooks) ·
[Categorização](https://docs.pluggy.ai/docs/transaction-categories) ·
[Limites operacionais do Open Finance](https://docs.pluggy.ai/docs/rate-limits-of)
