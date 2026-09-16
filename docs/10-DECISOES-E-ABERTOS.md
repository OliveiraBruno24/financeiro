# 10 — Decisões e pontos em aberto

## Decisões tomadas

| # | Decisão | Por quê | Data |
|---|---|---|---|
| D1 | Um login na Fase 1, com pessoas etiquetadas; modelo já separa `usuario` de `pessoa` | Entrega valor rápido sem fechar a porta do multiusuário | 13/09/26 |
| D2 | Pluggy via Meu Pluggy | Gratuito para uso pessoal, sem prazo | 13/09/26 |
| D3 | Credenciais de API **por pessoa** já na Fase 1 | O uso gratuito é restrito às contas do próprio titular (doc 07) | 13/09/26 |
| D4 | Dado bruto imutável + camada de override | Sem isso, o sync apaga o trabalho manual e o sistema apodrece | 13/09/26 |
| D5 | Árvore de categorias própria, com de-para da Pluggy | Histórico não pode depender de taxonomia externa | 13/09/26 |
| D6 | Sync a cada 3 horas | É o teto dos limites do Open Finance: 240 leituras/mês | 13/09/26 |
| D7 | Projeção e simulação = mesma função pura | Impede que os números das duas telas divirjam | 13/09/26 |
| D8 | Mediana, não média, para gasto variável | Uma viagem não pode contaminar 12 meses de projeção | 13/09/26 |
| D9 | Monorepo Next.js, sem fila e sem microserviços | Menos peça móvel = projeto pessoal que sobrevive | 13/09/26 |
| D10 | WhatsApp fora do MVP | Custo é irrisório, mas o setup consome tempo que falta agora | 13/09/26 |
| D11 | **Abandonado o Open Finance/Pluggy. Pivô para importação manual de CSV.** | As credenciais pessoais (`dashboard.pluggy.ai`) vieram em status **Trial**, restrito a conectores Sandbox (`TRIAL_CLIENT_ITEM_CREATE_NOT_ALLOWED`). Sair do Trial exige due diligence de **empresa e representante legal** — fluxo de plataforma B2B, incompatível com projeto pessoal. O Meu Pluggy (app de consumidor) funciona para o Bruno olhar os próprios extratos, mas usa credenciais internas da Pluggy, não as credenciais pessoais da API — não dá pra automatizar por ali. | 15/09/26 |
| D12 | Banco de dados: **SQLite local**, não Postgres/Neon | Sem Open Finance não há mais motivo pra hospedar na nuvem desde já; zero custo e zero configuração para uso pessoal na própria máquina. Fácil migrar pra Postgres depois se um dia precisar acessar de fora do localhost. | 15/09/26 |
| D13 | Importação de extrato é **upload manual de CSV pela tela**, não sync automático | Não existe mais conexão bancária ativa; o usuário exporta o extrato no app do banco e sobe pelo painel. O `Identificador` que o Nubank já inclui no CSV vira a chave de dedup (papel que era do `pluggy_transaction_id`). | 15/09/26 |
| D16 | Dinheiro físico = conta `dinheiro` com lançamentos manuais (`transacao.origem = 'manual'`), cada um com sua `importacao` de trilha | Dinheiro em espécie não aparece em extrato; manter `importacao_id` NOT NULL evita rebuild arriscado da tabela no SQLite | 15/09/26 |
| D17 | Excluir categoria = desativar | Histórico não pode perder a categoria que já tinha | 15/09/26 |
| D18 | Período = mês cheio; orçamento por mês (`orcamento_mensal`), herdando o limite do último mês definido | Gasto de um mês não pode consumir a meta do outro; e não precisa redigitar limite todo mês | 15/09/26 |
| D19 | Categoria neutra não conta como receita/despesa | Saque + entrada em dinheiro físico, transferências e investimentos não são gasto | 15/09/26 |
| D20 | Compra no cartão mantém a data real, mas sai do caixa no vencimento da fatura (`fatura`, `transacao.fatura_id`) | Compra de janeiro é paga em fevereiro; o dashboard tem que mostrar quando o dinheiro sai de fato | 15/09/26 |
| D21 | Pagamento de fatura (na conta e no CSV do cartão) vira categoria neutra automaticamente | Sem isso a fatura conta duas vezes: pelas compras e pelo débito do pagamento | 15/09/26 |
| D22 | Orçamento conta o consumo do mês (débito + cartão), com a parte do cartão destacada | A meta tem que avisar que estourou quando o gasto acontece, não um mês depois | 15/09/26 |
| D23 | Tipo do CSV é escolhido pelo usuário e conferido pelo cabeçalho | Evita importar fatura como extrato (e o contrário), que bagunçaria caixa e dedup | 15/09/26 |

---

## Em aberto — precisam de decisão do Bruno

### A1 — Quanto o grupo mostra do caixa de cada um (RN-072)

No escopo "Casa", o caixa aparece como:

- **(a) total consolidado** — "a casa tem R$ 12.400", sem abrir por pessoa;
- **(b) aberto por pessoa** — "Bruno R$ 8.900 · Renata R$ 3.500".

(a) é mais discreto, (b) é mais útil para decidir quem paga o quê. Dá para deixar
configurável por grupo, mas a configuração precisa ser acordada entre as duas pessoas,
não imposta por quem criou o grupo.

### A2 — Cota padrão de rateio

50/50 ou proporcional à renda? O modelo suporta os dois (RN-005, RN-061); é uma
combinação de vocês, não uma questão técnica. Vale só decidir o padrão inicial.

### A3 — Reserva mínima e meta de poupança

Os dois números que mandam no veredito do simulador (RN-086). Precisam de um valor
inicial para a Fase 3 fazer sentido. Sugestão comum: reserva = 3 a 6 meses de despesa
fixa; meta = 20% da receita. Mas o número é seu.

### A4 — Onde hospedar

Vercel + Neon no plano gratuito atendem folgadamente. A alternativa é um VPS barato
com Docker, que dá mais controle e mais manutenção. Só decidir na Fase 1.

### A5 — Histórico inicial

Quantos meses puxar na primeira carga? Quanto mais, melhor para a projeção (a mediana
de 6 meses precisa de 6 meses). O limite é o que cada instituição disponibiliza —
tipicamente 12 meses no Open Finance. Puxar o máximo disponível na primeira carga.

### A6 — Dinheiro em espécie e contas fora do Open Finance

Vale-refeição, dinheiro vivo, conta de investimento não integrada. Entram como conta
manual com lançamento na mão, ou ficam fora do sistema? Sugestão: uma conta manual
"Carteira" resolve, e a Fase 6 (WhatsApp) torna o lançamento indolor.

### A7 — Saldo de conta corrente/poupança: manual (implementado)

Hoje nenhuma conta guarda saldo absoluto, só o fluxo do mês (RN implícita: a carteira
de dinheiro físico é a única exceção, porque nasce em zero por definição — D16). Sem
saldo, o painel não responde "quanto eu tenho". Decidido: opção (a) — valor informado
manualmente pelo Bruno, um snapshot numa data, editável via `PATCH /api/contas/[id]`
(`conta.saldoManualCentavos`/`saldoManualData`, migração `0004_pretty_veda`). A opção
(b) (capturar do CSV, se o Nubank trouxer coluna de saldo) fica em aberto pra depois,
sem necessidade — a manual já resolve. `saldoAtual()` (`lib/saldo.ts`) soma esse
snapshot com as transações posteriores; só vale pra conta `corrente`/`poupanca`, nunca
`cartao_credito` (tem fatura própria, D20-D22) ou `dinheiro` (nasce em zero, D16).
Formalizado em `_bmad-output/planning-artifacts/briefs/brief-Cofre-2026-09-16/brief.md`
e `_bmad-output/specs/spec-disponibilidade-e-metas/`. Falta a UI de edição (história 2,
junto do card "disponível").

### A8 — Flag `fixo`: onde vive e até quando repete

Ideia do Bruno: uma flag booleana `fixo` evita recadastrar aluguel, internet etc. todo
mês — quando marcada, o valor se replica automaticamente pros meses seguintes. Dois
pontos em aberto: (1) a flag fica no **orçamento por categoria** (`orcamento_mensal`)
ou no lançamento individual? A leitura do caso de uso (valor esperado, não transação
ocorrida) aponta pro orçamento por categoria. (2) "replica até dezembro" é dezembro do
ano corrente (para e precisa ser renovada na virada do ano) ou contínuo até
desmarcar? Formalizado no mesmo brief do A7.

### A9 — Formato da parcela na descrição do CSV do cartão

O Bruno acredita que o CSV de cartão do Nubank traz a parcela na própria descrição da
compra, no padrão `1/10`, `2/10` etc. — ainda não confirmado num CSV real (o arquivo
de exemplo vive só na máquina local do Bruno, em `extratoBank/credit-card/`, fora do
git). **Bloqueia** a extração automática de `parcela_atual`/`parcela_total` da Fase 3
até ser confirmado.

### A10 — Metona: identificação do aporte e resgate

Metona (objetivo grande de poupança) é conceito distinto de meta mensal (que é o
orçamento por categoria, D18/D22, sem mudança). A ideia do Bruno: o dinheiro guardado
numa caixinha do Nubank entra no extrato como transação neutra (ex.: "Aplicação
RDB"), e ele aloca manualmente partes desse valor entre metonas cadastradas (nome +
valor-alvo) — uma transação pode ser dividida entre várias metonas, e a soma alocada
não precisa fechar o valor total. Pontos em aberto:

- Como diferenciar uma transação de aporte de caixinha ("Aplicação RDB") de outra
  transferência neutra qualquer — mesmo padrão de identificação por descrição já
  usado em D21 (Pagamento de fatura)?
- Resgate/retirada da caixinha não é tratado na v1 — reduz o progresso já alocado a
  uma metona, ou fica fora de escopo por enquanto?
- V1 não tem prazo nem taxa de poupança projetada por metona — progresso é só a soma
  do que já foi alocado. Isso amarra com o motor de projeção (doc 06) só depois.

Formalizado em `_bmad-output/planning-artifacts/briefs/brief-Cofre-2026-09-16/brief.md`.

---

## Riscos conhecidos

| Risco | Impacto | Mitigação |
|---|---|---|
| Meu Pluggy mudar a política do uso gratuito | Alto — seria preciso pagar ou trocar de agregador | Camada de ingestão isolada por interface, para trocar de provedor sem refazer o sistema |
| Item sem atualização automática nas credenciais gratuitas | Médio | Cron chama `PATCH /items` explicitamente |
| Consentimento de Open Finance expirando sem aviso | Médio — dados param em silêncio | RN-013: avisos em 30/7/1 dia |
| Contar despesa em dobro (fatura + compras) | **Alto — destrói a confiança no sistema** | Fluxo 3 do doc 05, e testes automatizados dessa lógica especificamente |
| Categorização automática ruim no começo | Médio — cansa o usuário | RN-053: corrigir uma vez cria regra e aplica retroativamente |
| Projeção parecer mais precisa do que é | Médio — decisão financeira ruim com base em chute | As três faixas de confiança sempre visualmente separadas |
| Dado financeiro do casal num sistema caseiro | Alto | Backup diário, 2FA, credenciais só em variável de ambiente, nada de terceiros |

---

## Como manter este documento vivo

Toda decisão nova entra na tabela de cima com data e motivo. Item resolvido dos
"abertos" migra para "decisões". Quando uma regra de negócio mudar, ela muda no doc 02
e o `CLAUDE.md` é atualizado. Documento que não acompanha o código vira mentira — e
mentira documentada é pior do que documentação nenhuma.
