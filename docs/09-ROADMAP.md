# 09 — Roadmap

Fases pensadas para que **cada uma entregue algo utilizável**. Nada de três meses de
encanamento antes da primeira tela.

```mermaid
flowchart LR
    F0["Fase 0<br/>Prova de conceito<br/>~1 semana"] --> F1["Fase 1<br/>Painel que lê<br/>~3 semanas"]
    F1 --> F2["Fase 2<br/>Painel que entende<br/>~2 semanas"]
    F2 --> F3["Fase 3<br/>Painel que prevê<br/>~2 semanas"]
    F3 --> F4["Fase 4<br/>A casa<br/>~2 semanas"]
    F4 --> F5["Fase 5<br/>Login dela"]
    F5 --> F6["Fase 6<br/>WhatsApp"]
```

---

## Fase 0 — Prova de conceito

**Objetivo:** eliminar as incertezas do doc 07 antes de escrever o sistema.

- [ ] Gerar `clientId`/`clientSecret` no Meu Pluggy
- [ ] Script que autentica, lista os itens, contas e 90 dias de transações
- [ ] Despejar tudo em JSON e olhar com calma: como vem o sinal do cartão, se vem
      parcelamento, como vem a fatura, quanto do extrato a categorização deles acerta
- [ ] Testar se os itens atualizam sozinhos ou se precisa chamar `PATCH /items`

**Entrega:** um JSON e um parágrafo de conclusões. Se algo aqui for muito diferente do
previsto, ajustar os docs antes de codar.

---

## Fase 1 — O painel que lê

**Objetivo:** ver todo o dinheiro do Bruno num lugar só.

- [ ] Projeto Next.js + Postgres + Drizzle + autenticação
- [ ] Schema do doc 04 (tabelas de identidade, conexão, conta, transação, override)
- [ ] Fluxo de conexão com o widget da Pluggy (fluxo 1)
- [ ] Ingestão idempotente + normalização (fluxo 2, parte de cima)
- [ ] Cron de 3h + endpoint de webhook
- [ ] **Dashboard**: caixa, receitas, despesas, resultado do período
- [ ] **Extrato**: lista filtrável por período, conta e categoria
- [ ] View `v_transacao_efetiva` desde já

**Entrega:** dá para abrir o painel e ver o mês, sem abrir o app do banco.

---

## Fase 2 — O painel que entende

**Objetivo:** os números ficarem **certos**, não só presentes.

- [ ] Árvore de categorias própria + de-para da Pluggy
- [ ] Edição de categoria, com criação de regra e aplicação retroativa (RN-053)
- [ ] Pareamento de transferências internas e faturas (fluxo 3) — **a fase mais
      importante do projeto**
- [ ] Marcar `Ignorar`, estorno, transação pendente
- [ ] Gráfico por categoria, comparativo mês a mês
- [ ] Auditoria de edições

**Entrega:** o total de despesa do mês bate com a realidade. É aqui que o sistema
ganha ou perde credibilidade.

---

## Fase 3 — O painel que prevê

**Objetivo:** o diferencial do produto.

- [ ] Detecção de recorrências (RN-082) com tela de confirmar/descartar
- [ ] Parcelas futuras de cartão viram compromissos
- [ ] Motor de projeção, com as três faixas de confiança (doc 06)
- [ ] Tela de projeção: 12 meses, saldo mínimo, meses no vermelho
- [ ] **Simulador**, com veredito e sugestões automáticas
- [ ] Reserva mínima, meta de poupança, data de atingimento

**Entrega:** a pergunta "se eu gastar X, o que acontece?" tem resposta em 1 segundo.

---

## Fase 4 — A casa

**Objetivo:** o casal, ainda dentro de um login só.

- [ ] Pessoas, grupos e cotas
- [ ] Credenciais Meu Pluggy por pessoa (RN-011) e conexão das contas dela
- [ ] Seletor de escopo: Bruno / Ela / Casa
- [ ] Marcar transação como compartilhada; regras automáticas por categoria e conta
- [ ] Rateio e acerto de contas líquido (fluxo 5)
- [ ] Detecção do PIX de acerto (RN-064)
- [ ] Projeção no escopo do grupo

**Entrega:** "quem deve quanto a quem" responde sozinho, e o caixa da casa aparece
consolidado.

---

## Fase 5 — Login dela

- [ ] Convite e vínculo `pessoa.usuario_id`
- [ ] Regras de visibilidade no servidor (RN-070 a RN-073)
- [ ] Ela conecta os bancos dela com as credenciais dela
- [ ] Revisar cada consulta para garantir que nada vaza fora do grupo

---

## Fase 6 — WhatsApp

Conforme o doc 08, quando fizer sentido. Pré-requisito: um mês de painel confiável.

---

## Melhorias que podem entrar quando quiser

Orçamento por categoria com alerta de estouro · exportar CSV/Excel · modo escuro ·
PWA para instalar no celular · sazonalidade na projeção · metas por objetivo ·
relatório mensal automático por e-mail · anexar comprovante a uma transação.

## Sequência que **não** funciona

Fazer Fase 3 antes da Fase 2. Projeção construída sobre despesas contadas em dobro
(fatura + compras) produz números errados com aparência de precisão — o pior tipo de
erro, porque parece confiável. O pareamento vem antes da previsão, sempre.
