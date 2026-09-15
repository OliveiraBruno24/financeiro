# 03 — Arquitetura

> ⚠️ **Parcialmente superado (D11/D12, doc 10).** Tudo que envolve Pluggy, webhook,
> cron de sync e Postgres/Vercel abaixo é histórico — o projeto pivotou para
> importação manual de CSV com SQLite local. O **princípio central continua valendo**
> (dado bruto imutável + camada de override por cima), só a origem do dado bruto
> mudou: era sync da Pluggy, agora é o CSV que o usuário importa. Fonte de verdade
> do schema atual: `lib/db/schema.ts`.

## Princípio que governa tudo

> **Dado bruto é imutável. Interpretação é uma camada por cima.**

A Pluggy entrega fatos (esta transação, neste valor, nesta data). O sistema guarda
esses fatos intocados e constrói acima deles uma camada de interpretação: categoria,
dono, compartilhamento, rateio, "isso aqui é transferência interna, não despesa".
Quando o sync roda de novo, ele reescreve só a camada bruta. A interpretação humana
sobrevive. Isso é a **RN-030 / RN-031** e é o motivo pelo qual a maioria dos apps de
finanças caseiros apodrece depois de dois meses.

## Visão geral

```mermaid
flowchart TB
    subgraph Externo
        PLUGGY[Pluggy API<br/>Open Finance]
        WIDGET[Pluggy Connect<br/>Widget]
        WPP[WhatsApp<br/>fase 2]
    end

    subgraph App["Aplicação web - Next.js"]
        UI[Painel<br/>dashboard, extrato,<br/>projeção, simulador]
        API[Rotas de API<br/>+ regras de acesso]
        HOOK[Endpoint de webhook]
    end

    subgraph Núcleo["Núcleo de domínio"]
        ING[Ingestão e<br/>normalização]
        CAT[Motor de<br/>categorização]
        DEDUP[Pareamento de<br/>transferências]
        PROJ[Motor de<br/>projeção e simulação]
        RAT[Rateio e<br/>acerto de contas]
    end

    subgraph Dados
        DB[(PostgreSQL)]
        CACHE[(Cache de<br/>agregados)]
    end

    CRON[Agendador<br/>a cada 3h] --> ING
    WIDGET -->|item criado| PLUGGY
    PLUGGY -->|evento| HOOK
    HOOK --> ING
    ING --> PLUGGY
    ING --> DB
    ING --> CAT --> DB
    ING --> DEDUP --> DB
    UI <--> API
    API --> DB
    API --> PROJ
    API --> RAT
    PROJ --> CACHE
    WPP -.fase 2.-> API
```

## Stack recomendada

| Camada | Escolha | Por quê |
|---|---|---|
| Front + back | **Next.js 15 (App Router) + TypeScript** | Um repositório só, rotas de API no mesmo lugar do painel, server components deixam o cálculo pesado no servidor. |
| Banco | **PostgreSQL** (Neon ou Supabase) | Relacional é o modelo certo aqui. Janelas e CTEs recursivas resolvem projeção e séries temporais sem gambiarra. |
| Acesso a dados | **Drizzle ORM** | Tipado, migrations em SQL legível, sem mágica escondida. |
| Autenticação | **Auth.js** (ou o Auth do Supabase, se o banco for lá) | Login por e-mail + 2FA, pronto. |
| Agendamento | **Vercel Cron** (ou GitHub Actions, se auto-hospedar) | Uma chamada HTTP a cada 3 horas resolve a RN-110. |
| UI | **Tailwind + shadcn/ui** | Componentes acessíveis, sem escrever design system do zero. |
| Gráficos | **Recharts** ou **visx** | Séries temporais e barras empilhadas, que é 90% do que o painel precisa. |
| Hospedagem | **Vercel** (plano gratuito basta) | Sem servidor para cuidar. |

**Alternativa se preferir separar:** back-end em NestJS ou FastAPI + front em React.
Vale a pena só se o WhatsApp e os jobs crescerem muito. Para o MVP, o monorepo
Next.js é menos peça móvel — e menos peça móvel é o que faz um projeto pessoal
sobreviver.

## As camadas do núcleo

### 1. Ingestão
Puxa da Pluggy, normaliza e grava. Sempre idempotente (RN-112). Ordem fixa:
conexão → contas → transações (por cursor, desde o último sync) → recálculo dos
agregados afetados.

### 2. Normalização
Converte para o formato interno: centavos, sinal padronizado (RN-033), descrição
limpa (remove sufixos tipo `*PARC 03/10`, códigos de terminal, espaços duplos) e
extrai o **estabelecimento** para servir de chave das regras de categorização.

### 3. Categorização
Cascata de precedência da RN-050. É a parte que o usuário mais vai tocar, então a
regra de ouro é: **a máquina sugere, o humano decide, e a decisão do humano ganha
para sempre**.

### 4. Pareamento
Encontra transferências internas e pagamentos de fatura (RN-040 a RN-046). Roda depois
da ingestão de todas as contas do escopo, porque precisa ver os dois lados.

### 5. Projeção
Puro cálculo, sem efeito colateral. Recebe o estado atual e devolve a linha do tempo.
Por ser função pura, o simulador é o mesmo motor com uma transação a mais na entrada —
não é código duplicado. Ver doc 06.

### 6. Rateio
Aplica as regras de compartilhamento e calcula o acerto de contas líquido entre as
pessoas do grupo.

## Ambientes

| Ambiente | Para quê |
|---|---|
| **local** | Desenvolvimento, com banco local e conector sandbox da Pluggy. |
| **produção** | O sistema de verdade, com as contas reais. |

Não vale a pena um terceiro ambiente num projeto de duas pessoas.

## Decisões conscientes de simplicidade

- **Sem fila de mensagens.** Os volumes são de dezenas de transações por dia. Job
  agendado + webhook bastam. Fila entra se e quando o WhatsApp chegar.
- **Sem microserviços.** Um processo.
- **Cache de agregados só onde doer.** Começa calculando tudo no SQL; materializa
  mês fechado só se o painel ficar lento.
- **Sem multi-tenant de verdade no MVP.** Mas as tabelas já carregam `pessoa_id` e
  `grupo_id` desde o dia um, então virar multiusuário é adicionar checagem de acesso,
  não refazer o schema (RN-002).
