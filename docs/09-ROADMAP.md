# 09 — Roadmap

> Reescrito em 15/09/2026 após o pivô (D11, doc 10): sem Pluggy/Open Finance, entrada
> de dado por CSV importado manualmente. Fases pensadas para que **cada uma entregue
> algo utilizável**.

```mermaid
flowchart LR
    F1["Fase 1<br/>Painel que lê<br/>em andamento"] --> F2["Fase 2<br/>Painel que entende"]
    F2 --> F3["Fase 3<br/>Painel que prevê"]
    F3 --> F4["Fase 4<br/>A casa"]
    F4 --> F5["Fase 5<br/>Login dela"]
    F5 --> F6["Fase 6<br/>WhatsApp"]
```

---

## Fase 1 — O painel que lê

**Objetivo:** ver o dinheiro do Bruno num lugar só, a partir do extrato importado.

- [x] Projeto Next.js + SQLite (Drizzle) — sem autenticação ainda, uso local
- [x] Schema mínimo: `conta`, `transacao` (bruta), `transacao_override`, `categoria`, `importacao`
- [x] Upload de CSV pela tela (`/importar`), com dedup pelo `Identificador` do Nubank
- [x] **Dashboard**: receitas, despesas, resultado
- [x] **Extrato**: lista com categoria editável e "ignorar" por linha
- [ ] Importador do CSV de **cartão de crédito** do Nubank (hoje só conta corrente)
- [ ] Importador do **Santander** (formato ainda não levantado)
- [ ] Filtro do extrato por período/conta/categoria (hoje mostra tudo)
- [ ] Autenticação (nem que seja só uma senha), já que o painel abre em `localhost`

**Entrega:** dá para abrir o painel e ver o mês, sem abrir o app do banco — falta
automatizar a entrada de mais bancos e formatos.

---

## Fase 2 — O painel que entende

**Objetivo:** os números ficarem **certos**, não só presentes.

- [ ] `regra_categoria`: corrigir uma vez, aplicar retroativamente e nas próximas
      importações (RN-053, ainda vale)
- [ ] Pareamento de transferências internas (ex: Pix entre Nubank e Santander do
      próprio Bruno) — sem Pluggy, isso vira **heurística sobre descrição + valor +
      data próxima entre CSVs de contas diferentes**, não mais ligação por
      `pluggy_transaction_id`
- [ ] Pagamento de fatura de cartão pareado com a fatura importada
- [ ] Gráfico por categoria, comparativo mês a mês
- [ ] Auditoria de edições
- [ ] Saldo de conta corrente/poupança (snapshot manual editável) — hoje só existe
      fluxo do mês, sem saldo absoluto (exceto a carteira de dinheiro físico, que
      nasce em zero por definição)
- [ ] Card "disponível este mês": agrega o que sobra em cada categoria com
      orçamento definido (D18/D22) + saldo de conta, num único número — sem isso o
      orçamento só existe categoria por categoria, nunca como total
- [ ] Metona (objetivo grande de poupança — trocar de carro, viagem, casa, etc.,
      distinto da meta mensal por categoria): cadastro de nome + valor-alvo, e
      alocação manual dos aportes que já aparecem no extrato (ex.: "Aplicação RDB"
      da caixinha do Nubank) entre metonas existentes. Progresso = soma alocada,
      sem prazo nem projeção (ver doc 10, A10)

**Entrega:** o total de despesa do mês bate com a realidade, dá pra responder
"quanto eu tenho livre agora" olhando um único número, e os objetivos grandes têm
progresso visível sem conta de cabeça.

---

## Fase 3 — O painel que prevê

- [ ] Flag `fixo` no orçamento por categoria: replica o valor esperado pros meses
      seguintes até dezembro (critério exato da virada de ano em aberto — ver doc
      10). Precursor manual, mais simples que detecção automática de recorrência
- [ ] Detecção de recorrências (assinatura, conta fixa) por padrão no histórico
      importado
- [ ] Parcelas de cartão (campo `parcela_atual`/`parcela_total`; o CSV do Nubank
      provavelmente traz isso na própria descrição, formato tipo `1/10` — a
      confirmar num CSV real, ver doc 10) viram compromissos futuros
- [ ] Motor de projeção (doc 06 — a lógica em si não dependia de Pluggy)
- [ ] Simulador

**Entrega:** "se eu gastar X, o que acontece?" tem resposta — dentro do que o
histórico importado permite prever.

> Formalizado em `_bmad-output/planning-artifacts/briefs/brief-Cofre-2026-09-16/brief.md`.

---

## Fase 4 — A casa

- [ ] Pessoas, grupos e cotas
- [ ] Cada pessoa importa os próprios CSVs (substitui "credenciais Meu Pluggy por
      pessoa" do plano antigo — não existe mais conexão automática)
- [ ] Seletor de escopo: Bruno / Pessoa 2 / Casa
- [ ] Rateio e acerto de contas líquido

---

## Fase 5 — Login dela

- [ ] Convite e login próprio
- [ ] Regras de visibilidade no servidor

---

## Fase 6 — WhatsApp

Conforme doc 08, quando fizer sentido.

---

## O que ficou pra trás com o pivô (D11)

Sync automático, webhook, cron de 3h, conexão OAuth com o banco, limites de Open
Finance — nada disso existe mais. A desvantagem é o usuário ter que exportar e subir
o CSV manualmente de vez em quando; a vantagem é zero dependência de terceiro, zero
custo, zero burocracia de compliance.
