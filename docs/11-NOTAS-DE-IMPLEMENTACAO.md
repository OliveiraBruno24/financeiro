# 11 — Notas de implementação (Pluggy SDK)

Verificado em 13/09/2026 contra `pluggy-sdk@0.90.0`, lendo as definições de tipo do
pacote — não a documentação. Complementa o [doc 07](07-INTEGRACAO-PLUGGY.md).

## Três armadilhas no exemplo da documentação

### 1. `createConnectToken` não recebe um objeto

A assinatura real é:

```ts
createConnectToken(itemId?: string, options?: ConnectTokenOptions): Promise<{ accessToken: string }>
```

O exemplo da documentação (`createConnectToken({ clientUserId })`) passa o objeto
**no lugar do itemId**. O token é gerado assim mesmo, então parece que funcionou — mas
o `clientUserId` nunca é aplicado. O correto:

```ts
createConnectToken(undefined, { clientUserId, webhookUrl, avoidDuplicates: true })
```

`ConnectTokenOptions` aceita: `webhookUrl`, `clientUserId`, `oauthRedirectUri`,
`avoidDuplicates`, `connectorSortAlphabetically`.

**`avoidDuplicates: true` implementa a RN-014 de graça** — item duplicado consome em
dobro o limite mensal do Open Finance.

### 2. O componente faz GET numa rota que só aceita POST

O exemplo do widget chama `fetch('/api/connect-token')`, que é um GET, e o exemplo da
rota exporta apenas `POST`. Dá 405. Resolvido exportando os dois.

### 3. O webhook não pode dar `await` antes de responder

O exemplo dá `await handleItemUpdated(...)` e só então retorna 2XX. Buscar contas e
transações leva mais que os 5 segundos permitidos. Usamos `after()` do Next 15:
responde na hora, processa depois.

## Não existe "listar todos os itens"

O SDK não tem `fetchItems()`. **A aplicação é responsável por guardar os `itemId`.**
Perder o id significa reconectar o banco. Por isso `app/api/items` grava o id assim
que o widget conclui — é a rota mais importante do scaffold, apesar de ser a menor.

O script de descoberta ainda tenta o endpoint cru `GET /items`, porque pode funcionar
na conta do Meu Pluggy; se não funcionar, os ids saem do painel.

## Campos que respondem dúvidas abertas dos outros docs

| Campo | Onde | Para que serve |
|---|---|---|
| `item.nextAutoSyncAt` | `Item` | **Responde o risco 1 do doc 07.** Se vier preenchido, a Pluggy sincroniza sozinha e o cron não deve chamar `updateItem` — economiza limite. |
| `item.executionStatus`, `item.statusDetail` | `Item` | Diagnóstico por produto: qual parou de atualizar e por quê (RN-114). |
| `transaction.creditCardMetadata.installmentNumber` · `totalInstallments` · `totalAmount` | `Transaction` | Parcelas futuras da RN-044 sem parsear "03/10" da descrição — **quando a instituição informa**. |
| `transaction.creditCardMetadata.billId` · `purchaseDate` | `Transaction` | Liga a compra à fatura: é a base do fluxo 6 (ciclo do cartão). |
| `transaction.type` (`DEBIT`/`CREDIT`) | `Transaction` | Confere o sinal sem depender só de `amount` (RN-033). |
| `transaction.merchantData` (`name`, `cnpj`, `category`) | `Transaction` | Chave muito melhor que a descrição para as regras de categorização (RN-050). |
| `transaction.paymentData.payer` / `receiver`, com CPF/CNPJ | `Transaction` | **Ouro para o fluxo 3**: identifica transferência entre contas próprias e o PIX de acerto entre pessoas pelo documento, em vez de adivinhar por valor e data (RN-040, RN-064). |
| `account.creditData.balanceCloseDate` · `balanceDueDate` | `Account` | Fechamento e vencimento da fatura, que a projeção precisa (RN-088). |
| `account.bankData.automaticallyInvestedBalance` | `Account` | Saldo em aplicação automática — decidir se entra no caixa (RN-021). |
| `client.fetchCreditCardBills(accountId)` | API | Faturas fechadas e em aberto (RN-045). |
| `client.fetchConsents(itemId)` | API | Data de expiração do consentimento, para os avisos da RN-013. |
| `client.createWebhook(event, url, headers)` | API | Registrar webhook com header próprio — alternativa à URL com segredo. |

## Ajuste a fazer no modelo de dados

`paymentData.payer.documentNumber` e `merchantData.cnpj` merecem colunas próprias na
tabela `transacao` do [doc 04](04-MODELO-DE-DADOS.md). Os dois melhoram exatamente as
duas partes mais difíceis do sistema — o pareamento de transferências (fluxo 3) e a
categorização (fluxo 2). Vale desnormalizar.
