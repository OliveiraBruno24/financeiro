# 08 — WhatsApp (planejamento, sem prazo)

> Pesquisado em 13/09/2026. Preços da Meta mudam com frequência — reconfirmar.

## O que se quer

1. **Receber alertas**: "fatura do Nubank fecha amanhã: R$ 2.340", "seu saldo
   projetado fica abaixo da reserva em 12/03", "gasto atípico de R$ 890 em Mercado".
2. **Lançar por texto**: "gastei 45 no almoço", "paguei 120 de luz, compartilhado" —
   o sistema interpreta, categoriza, confirma e grava.

O item 2 é o mais valioso: cobre o dinheiro em espécie e os gastos que o Open Finance
não enxerga (dividir a conta no Pix de um amigo, por exemplo). É a peça que fecha o
buraco entre o extrato bancário e a realidade.

## Como a Meta cobra (2026)

Desde janeiro de 2026 a cobrança é **por mensagem**, não mais por conversa de 24h:

| Categoria | Custo aproximado (Brasil) |
|---|---|
| Marketing | ~US$ 0,0625 / mensagem |
| **Utility** (avisos transacionais) | **~US$ 0,0375 / mensagem** |
| Authentication | ~US$ 0,0375 / mensagem |
| **Service** (resposta dentro de 24h de uma mensagem do usuário) | **grátis** |

### O que isso significa no nosso caso

- Alerta que o **sistema inicia** = template *utility* ≈ **R$ 0,21** cada.
  Uns 30 alertas por mês, para duas pessoas: **menos de R$ 15/mês**.
- Conversa que **você inicia** ("gastei 45 no almoço") e o sistema responde em até
  24h = **grátis**. E é justamente o fluxo mais usado.

Ou seja: o custo real do WhatsApp aqui é irrisório. O que custa é o **setup**.

## As três rotas

| Rota | Como é | Custo | Risco |
|---|---|---|---|
| **Cloud API da Meta, direto** | Conta no Meta Business, número dedicado, verificação do negócio, templates aprovados | Só o custo por mensagem | Burocracia de verificação para uso pessoal pode travar |
| **Via BSP** (Twilio, 360dialog, Z-API oficial…) | O provedor cuida do onboarding e da API | Mensagem + mensalidade do provedor (tipicamente R$ 50–200/mês) | Pouco; o mais rápido de pôr de pé |
| **Não oficial** (WhatsApp Web automatizado: Evolution API, Baileys, WPPConnect) | Roda num servidor seu, lê o WhatsApp pessoal | Só a hospedagem | **Viola os termos de uso; o número pode ser banido.** Não recomendado para o número pessoal de ninguém |

**Recomendação:** quando chegar a hora, começar por um **BSP**. O ganho de tempo com
o onboarding e os templates compensa a mensalidade num projeto pessoal, onde o tempo é
o recurso escasso. A rota não oficial parece barata e é a que arrisca o número de
WhatsApp pessoal — mau negócio.

## Arquitetura, quando for a hora

```mermaid
sequenceDiagram
    participant B as Bruno no WhatsApp
    participant W as WhatsApp / BSP
    participant API as Servidor
    participant LLM as Interpretador
    participant DB as Banco

    Note over API: Caminho 1 - alerta iniciado pelo sistema
    API->>API: regra de alerta dispara
    API->>W: template utility, ~R$ 0,21
    W->>B: "Fatura do Nubank fecha amanhã: R$ 2.340"

    Note over B: Caminho 2 - lançamento por texto, grátis
    B->>W: "gastei 45 no almoço, compartilhado"
    W->>API: webhook
    API->>LLM: extrair valor, categoria, escopo, data
    LLM-->>API: {valor: 4500, categoria: Alimentação, grupo: Casa}
    API->>DB: cria transação manual + rateio
    API->>W: "Anotado: R$ 45 em Alimentação, dividido com a Renata. Saldo livre: R$ 3.195"
    W->>B: resposta, dentro da janela de 24h
```

## Regras específicas do canal

- **RN-W01** Lançamento por WhatsApp cria transação de origem `manual`, que **nunca**
  é sobrescrita pelo sync.
- **RN-W02** Toda interpretação de texto passa por **confirmação** antes de gravar
  algo com valor acima de um limite configurável (sugestão: R$ 200).
- **RN-W03** Se o mesmo gasto depois aparecer no extrato bancário, o sistema propõe
  fundir os dois lançamentos (mesmo valor, ±3 dias) em vez de contar duas vezes.
  Esta regra é obrigatória — sem ela, o lançamento manual vira fonte de erro.
- **RN-W04** Só números previamente vinculados a uma pessoa podem lançar. Mensagem de
  número desconhecido é descartada em silêncio.
- **RN-W05** Alertas respeitam a anti-repetição da RN-101 e um horário de silêncio
  (sugestão: 22h–8h), exceto alertas críticos.

## Pré-requisitos antes de começar

- Painel web estável e com dados confiáveis por pelo menos um mês. Alerta baseado em
  número errado é pior do que alerta nenhum.
- Motor de alertas já rodando por e-mail/painel (RN-100). O WhatsApp vira só mais um
  canal de saída do mesmo motor, não um sistema paralelo.
- Um número de telefone dedicado (não o pessoal), se for pela via oficial.

---

**Fontes:** [Preço do WhatsApp Business API no Brasil em 2026 — SocialHub](https://www.socialhub.pro/blog/preco-whatsapp-api-2026-brasil/) ·
[Modelo por mensagem 2026 — Omnifox](https://omnifox.io/blog/whatsapp-business-api-pricing-2026-per-message-model)
