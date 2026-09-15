# 05 — Fluxos

Os pontos complicados do sistema, desenhados. Cada diagrama tem embaixo a explicação
em texto, para quem estiver lendo num editor que não renderiza Mermaid.

---

## Fluxo 1 — Conectar um banco

```mermaid
sequenceDiagram
    participant U as Bruno
    participant APP as Painel
    participant API as Servidor
    participant PL as Pluggy
    participant BK as Banco

    U->>APP: "Conectar banco"
    APP->>API: pedir token de conexão
    API->>PL: autentica com clientId + clientSecret
    PL-->>API: apiKey, validade 2h
    API->>PL: criar connectToken, validade 30min
    PL-->>API: connectToken
    API-->>APP: connectToken
    APP->>PL: abre o widget Pluggy Connect
    U->>BK: escolhe o banco e autoriza o consentimento
    BK-->>PL: consentimento concedido
    PL-->>APP: itemId criado
    APP->>API: salvar conexão com esse itemId
    API->>API: grava conexao, status = sincronizando
    PL-->>API: webhook item/updated
    API->>PL: busca contas e transações
    API->>API: ingestão, categorização, pareamento
    API-->>U: "Banco conectado, 312 transações importadas"
```

**Em palavras:** o servidor troca as credenciais permanentes por uma `apiKey` de 2
horas, e dela tira um `connectToken` de 30 minutos que é a única coisa que chega ao
navegador (RN-132). O widget da Pluggy cuida do banco, do MFA e do consentimento — o
sistema nunca vê senha (RN-015). Quando o item fica pronto, a Pluggy avisa por webhook
e o servidor busca os dados. O webhook é só o gatilho: os dados vêm sempre da API
(RN-133).

---

## Fluxo 2 — Ingestão e categorização

```mermaid
flowchart TD
    A["Gatilho: cron de 3h ou webhook"] --> B["Buscar transações novas desde o último cursor"]
    B --> C{"Já existe pelo id da Pluggy?"}
    C -- sim --> D["Atualizar só os campos brutos"]
    C -- não --> E{"Bate com o dedup_hash?"}
    E -- sim --> D
    E -- não --> F["Inserir transação nova"]
    D --> G["Normalizar: centavos, sinal, descrição limpa, estabelecimento"]
    F --> G
    G --> H{"Existe override manual de categoria?"}
    H -- sim --> I["Manter a categoria do humano"]
    H -- não --> J{"Alguma regra do usuário casa?"}
    J -- sim --> K["Aplicar a categoria da regra"]
    J -- não --> L{"A Pluggy mandou categoria?"}
    L -- sim --> M["Traduzir pelo de-para"]
    L -- não --> N["Não categorizado"]
    I --> O["Rodar pareamento de transferências"]
    K --> O
    M --> O
    N --> O
    O --> P{"É compartilhável por regra de categoria ou de conta?"}
    P -- sim --> Q["Criar rateio conforme as cotas do grupo"]
    P -- não --> R["Rateio integral para a pessoa dona"]
    Q --> S["Invalidar agregados do período"]
    R --> S
    S --> T["Avaliar alertas"]
```

**Em palavras:** a ordem dos losangos **é** a regra de precedência da RN-050, e ela
nunca muda. Override do humano ganha de regra do usuário, que ganha da Pluggy, que
ganha de "não categorizado". Nada do que o humano decidiu é pisado por sincronização.

---

## Fluxo 3 — O ponto mais delicado: o que conta como despesa

Este é o fluxo que decide se um lançamento entra ou não nos totais. Errar aqui faz o
sistema contar o mesmo gasto duas vezes — o defeito clássico de app de finanças.

```mermaid
flowchart TD
    A["Transação normalizada"] --> B{"Marcada como Ignorar?"}
    B -- sim --> Z1["Fora de tudo"]
    B -- não --> C{"Está estornada?"}
    C -- sim --> Z1
    C -- não --> D{"A conta é cartão de crédito?"}

    D -- sim --> E{"É pagamento recebido da fatura?"}
    E -- sim --> Z2["Transferência interna: não é receita"]
    E -- não --> Y1["DESPESA na data da compra, na categoria da compra"]

    D -- não --> F{"Existe transação espelho?<br/>valor oposto, mesmo módulo,<br/>até 2 dias, conta do mesmo escopo"}
    F -- não --> G{"Valor positivo?"}
    G -- sim --> Y2["RECEITA"]
    G -- não --> Y3["DESPESA"]

    F -- sim --> H{"A outra ponta é cartão?"}
    H -- sim --> Z3["Pagamento de fatura: não é despesa"]
    H -- não --> I{"A outra ponta é investimento?"}
    I -- sim --> Z4["Aplicação ou resgate: não é despesa nem receita"]
    I -- não --> J{"A outra ponta é de outra pessoa do grupo?"}
    J -- sim --> Z5["Acerto de contas: abate o saldo entre as pessoas"]
    J -- não --> Z6["Transferência entre contas próprias: neutra"]
```

**Em palavras, as quatro armadilhas:**

1. **Compra no cartão + pagamento da fatura.** Só a compra é despesa. O pagamento é
   dinheiro saindo da conta para quitar um passivo que já foi contado (RN-042, RN-043).
2. **PIX entre as suas próprias contas.** Parece uma despesa numa conta e uma receita
   na outra. Não é nem uma coisa nem outra (RN-040).
3. **Aplicação em investimento.** O dinheiro não sumiu, mudou de bolso. Só o
   rendimento é receita (RN-046).
4. **PIX do acerto de contas entre você e ela.** Não é despesa nova: é o pagamento de
   uma dívida que o próprio sistema calculou. Ele zera o saldo em vez de somar
   (RN-064).

---

## Fluxo 4 — Projeção e simulação

```mermaid
flowchart LR
    subgraph Entradas
        A1["Caixa de hoje"]
        A2["Compromissos certos:<br/>parcelas, faturas,<br/>recorrentes confirmados"]
        A3["Recorrentes previstos"]
        A4["Gasto variável estimado:<br/>mediana de 6 meses<br/>por categoria"]
        A5["Receitas previstas"]
    end

    A1 --> M["Motor de projeção<br/>função pura"]
    A2 --> M
    A3 --> M
    A4 --> M
    A5 --> M

    M --> S1["Linha do tempo base<br/>12 meses"]

    SIM["Simulação:<br/>valor, data, parcelas,<br/>categoria, escopo"] --> M2["Mesmo motor,<br/>com um evento a mais"]
    A1 --> M2
    A2 --> M2
    A3 --> M2
    A4 --> M2
    A5 --> M2
    M2 --> S2["Linha do tempo simulada"]

    S1 --> D["Comparação"]
    S2 --> D
    D --> R1["Menor saldo do período<br/>e em que dia"]
    D --> R2["Impacto na taxa<br/>de poupança"]
    D --> R3["Atraso da meta<br/>de reserva"]
    D --> R4["Veredito<br/>verde, amarelo ou vermelho"]
```

**Em palavras:** a projeção e a simulação são o **mesmo código**. A simulação é a
projeção rodada de novo com um evento extra na entrada, e o resultado é a diferença
entre as duas curvas. Isso garante que o número da simulação nunca discorde do número
do painel — e é a razão de o motor ser uma função pura, sem tocar no banco (RN-087).

---

## Fluxo 5 — Escopos, compartilhamento e acerto de contas

```mermaid
flowchart TD
    T["Despesa: mercado, R$ 400<br/>paga pelo Bruno"] --> C{"Categoria ou conta<br/>marcada como compartilhada?"}
    C -- não --> P1["Rateio: Bruno 400"]
    C -- sim --> R["Aplicar cotas do grupo Casa<br/>50 por cento cada"]
    R --> P2["Rateio: Bruno 200, Renata 200"]

    P2 --> V1["Visão Bruno:<br/>despesa de 200"]
    P2 --> V2["Visão Renata:<br/>despesa de 200"]
    P2 --> V3["Visão Casa:<br/>despesa de 400"]

    P2 --> AC["Acerto: quem pagou 400 mas deve 200<br/>tem 200 a receber"]
    AC --> SAL["Saldo líquido entre Bruno e Renata"]
    SAL --> PIX{"Entrou um PIX de 200<br/>da Renata para o Bruno?"}
    PIX -- sim --> ZER["Abate o saldo, não vira despesa"]
    PIX -- não --> PEND["Continua pendente no painel"]
```

**Em palavras:** a mesma despesa aparece com **valores diferentes** conforme a lente
(RN-065) — 200 na visão de cada um, 400 na visão da casa. Somar as três seria contar
800. O acerto de contas é sempre exibido pelo **líquido** entre o par de pessoas, não
por uma lista de dívidas individuais (RN-063).

---

## Fluxo 6 — Ciclo do cartão de crédito

Por que uma compra de hoje pode não pesar no caixa por mais de 40 dias:

```mermaid
flowchart LR
    A["1 de outubro<br/>compra de R$ 300"] --> B["Entra como DESPESA<br/>de outubro"]
    A --> C["28 de outubro<br/>fatura fecha"]
    C --> D["10 de novembro<br/>fatura vence"]
    D --> E["Sai do CAIXA<br/>em novembro"]
    B -.->|"despesa e caixa<br/>em meses diferentes"| E
```

**Em palavras:** despesa e saída de caixa acontecem em momentos diferentes, e o
sistema precisa dos dois. O dashboard de gastos usa a data da compra; a projeção de
saldo usa a data de vencimento da fatura (RN-042, RN-045, RN-088). Se uma compra
simulada cair depois do fechamento, ela só pesa no caixa no mês **seguinte** — e o
simulador precisa acertar isso, senão dá falso alarme.
