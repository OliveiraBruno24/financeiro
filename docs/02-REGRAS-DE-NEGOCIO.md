# 02 — Regras de negócio

Lista seca, em tópicos, para leitura rápida. Cada regra tem um código `RN-XXX`.
Ao implementar, cite o código no commit ou no comentário do código.

Legenda: **[MVP]** entra na primeira versão · **[F2]** fica para a fase 2 ·
**[?]** depende de decisão em aberto (ver doc 10).

---

## A. Pessoas, usuários e grupos

- **RN-001** **[MVP]** Existem duas entidades separadas: **usuário** (quem faz login)
  e **pessoa** (a quem o dinheiro pertence). Na Fase 1 há 1 usuário e 2 pessoas.
- **RN-002** **[F2]** Uma pessoa pode ser promovida a usuário, ganhando login próprio,
  sem migrar dados: basta vincular `pessoa.usuario_id`.
- **RN-003** **[MVP]** Toda conta bancária, cartão e transação pertence a exatamente
  **uma** pessoa. Não existe transação "sem dono".
- **RN-004** **[MVP]** Um **grupo** tem um nome, um dono e N membros (pessoas). Uma
  pessoa pode estar em vários grupos.
- **RN-005** **[MVP]** Cada membro do grupo tem uma **cota de rateio padrão**
  (percentual). A soma das cotas de um grupo deve ser exatamente 100%.
- **RN-006** **[MVP]** O escopo ativo da interface é sempre uma pessoa OU um grupo.
  Nunca uma mistura arbitrária.
- **RN-007** **[F2]** Entrar num grupo exige convite aceito pela pessoa convidada.
  Sair do grupo não apaga o histórico: os rateios passados permanecem.

## B. Conexões bancárias

> ⚠️ **Seção obsoleta (D11, doc 10).** Não existe mais conexão automática via
> Pluggy/Open Finance — o dado entra por CSV importado manualmente. RN-010 a RN-015
> ficam como histórico.

- **RN-010** **[MVP]** Uma **conexão** representa um vínculo pessoa ↔ instituição
  (é o `item` da Pluggy) e pertence à pessoa titular das contas.
- **RN-011** **[MVP]** As credenciais de API (Meu Pluggy) usadas para uma conexão são
  as do **titular das contas**, nunca as de outra pessoa. Isso é exigência do uso
  gratuito e também o correto em privacidade.
- **RN-012** **[MVP]** Uma conexão pode estar em: `ativa`, `sincronizando`,
  `erro_credencial`, `aguardando_mfa`, `consentimento_expirado`, `parcial`.
- **RN-013** **[MVP]** Consentimento de Open Finance **expira** (tipicamente 12 meses,
  ou antes se o usuário revogar). O sistema avisa com 30, 7 e 1 dia de antecedência
  e marca a conexão como `consentimento_expirado` quando cair.
- **RN-014** **[MVP]** Nunca criar mais de uma conexão ativa para a mesma
  pessoa + instituição: isso consome duas vezes o limite mensal de chamadas do Open
  Finance. Conexão substituída deve ser apagada, não abandonada.
- **RN-015** **[MVP]** O sistema **nunca** armazena senha, token ou credencial de
  banco. Isso vive na Pluggy.

## C. Contas e saldos

- **RN-020** **[MVP]** Contas são de tipo `corrente`, `poupanca`, `cartao_credito`,
  `investimento`.
- **RN-021** **[MVP]** **Caixa** = soma dos saldos das contas `corrente` + `poupanca`
  do escopo ativo. Investimento e cartão **não** entram no caixa.
- **RN-022** **[MVP]** Cartão de crédito entra como **passivo**: fatura em aberto e
  limite disponível, nunca como saldo positivo.
- **RN-023** **[MVP]** **Patrimônio líquido** = caixa + investimentos − fatura aberta
  de cartões − parcelas futuras já contratadas.
- **RN-024** **[MVP]** No escopo de grupo, o caixa é a soma dos caixas das pessoas do
  grupo. Não há "conta do grupo" própria — a menos que exista uma conta real marcada
  como `pertence_ao_grupo`.
- **RN-025** **[MVP]** Uma conta pode ser marcada como **reserva de emergência**.
  Contas de reserva contam no patrimônio, mas são excluídas do "saldo livre".
- **RN-026** **[MVP]** Saldo exibido sempre acompanha o carimbo "atualizado há X".
  Acima de 24h sem sincronizar, o número aparece com aviso visual.

## D. Transações — ingestão e normalização

- **RN-030** **[MVP]** A fonte de verdade dos dados brutos é a Pluggy. O sistema
  guarda o payload original da transação e nunca o altera.
- **RN-031** **[MVP]** Toda edição feita por humano vive numa camada de **override**,
  separada do dado bruto. O sync **jamais** sobrescreve um override.
- **RN-032** **[MVP]** Identidade de transação = `id` da Pluggy. Se o banco reemitir
  um id, a deduplicação secundária é a tupla
  `(conta, data, valor, hash da descrição normalizada)`.
- **RN-033** **[MVP]** Sinal normalizado do sistema: despesa é **negativa**, receita é
  **positiva**, independente da convenção que a instituição usar. A normalização é
  feita por tipo de conta na camada de ingestão. **[?]** validar a convenção real da
  Pluggy para cartão no piloto.
- **RN-034** **[MVP]** Transação `pendente` (não compensada) é exibida, mas com marca
  visual, e entra na projeção — não no saldo realizado.
- **RN-035** **[MVP]** Transação estornada/cancelada é marcada como `estornada` e sai
  dos totais de despesa, mantendo o registro.
- **RN-036** **[MVP]** Datas: usa-se sempre a **data da transação** (competência) para
  categorizar e somar; a data de compensação fica guardada para conciliação de caixa.

## E. Transferências internas e faturas de cartão

> Esta seção é a que mais causa número errado em app de finanças. Ver o fluxograma 5
> em [05-FLUXOS.md](05-FLUXOS.md).

- **RN-040** **[MVP]** **Transferência entre contas próprias não é despesa nem
  receita.** Pareamento automático: duas transações de contas diferentes, do mesmo
  escopo, com valores opostos e iguais em módulo, com diferença de data ≤ 2 dias, e
  descrição compatível com transferência (PIX/TED/DOC/aplicação/resgate).
- **RN-041** **[MVP]** Um par identificado vira uma única `transferencia_interna`.
  Ela some dos totais de receita e despesa e do gráfico de categorias, mas continua
  visível no extrato com marcação própria.
- **RN-042** **[MVP]** O gasto no cartão de crédito é contabilizado **na data da
  compra**, na categoria da compra.
- **RN-043** **[MVP]** **O pagamento da fatura não é despesa.** É uma transferência
  interna entre a conta corrente e o cartão. Contabilizar os dois seria contar o
  mesmo gasto duas vezes.
- **RN-044** **[MVP]** Compra parcelada gera **N parcelas futuras** como compromissos
  a partir dos dados de parcelamento da instituição. Cada parcela entra na projeção
  do mês em que cai.
- **RN-045** **[MVP]** Fatura em aberto do mês corrente é um **compromisso** da data de
  vencimento, não uma despesa do mês (as despesas já foram contadas nas compras).
- **RN-046** **[MVP]** Aplicação e resgate de investimento seguem a mesma lógica de
  transferência interna (RN-040). Rendimento, esse sim, é receita.

## F. Categorização

- **RN-050** **[MVP]** A categoria de uma transação é resolvida na seguinte ordem de
  precedência, parando na primeira que acertar:
  1. **Override manual** daquela transação específica.
  2. **Regra do usuário** (ex.: descrição contém "UBER" → Transporte).
  3. **Categoria da Pluggy**, traduzida para a árvore de categorias do sistema.
  4. `Não categorizado`.
- **RN-051** **[MVP]** A árvore de categorias é **própria do sistema** (2 níveis:
  categoria e subcategoria), com uma tabela de-para para as categorias da Pluggy.
  Assim mudanças no agregador não quebram os históricos.
- **RN-052** **[MVP]** O usuário pode criar, renomear, mesclar e arquivar categorias.
  Arquivar não apaga: as transações antigas continuam apontando para ela.
- **RN-053** **[MVP]** Ao corrigir a categoria de uma transação, o sistema oferece
  criar uma regra ("sempre que a descrição for X, usar esta categoria") e aplicar
  retroativamente ao histórico, mediante confirmação.
- **RN-054** **[MVP]** Regras pertencem a uma pessoa ou a um grupo, com escopo
  explícito. Regra de grupo vale para todos os membros.
- **RN-055** **[MVP]** Existe a categoria especial `Ignorar`: a transação some de todos
  os agregados e da projeção. Serve para ruído (ex.: reembolso espelhado).
- **RN-056** **[MVP]** Toda alteração de categoria vai para o log de auditoria com
  autor e data.

## G. Compartilhamento e rateio

- **RN-060** **[MVP]** Uma transação pode ser marcada como **compartilhada** com um
  grupo. Marcar não muda o dono nem quem pagou: muda apenas quem arca.
- **RN-061** **[MVP]** O rateio pode ser: **igual**, **por cotas do grupo** (RN-005),
  **por percentual avulso** ou **por valor fixo**. A soma das partes deve bater com o
  valor da transação, com diferença máxima de 1 centavo (ajustado na maior parte).
- **RN-062** **[MVP]** Regra de compartilhamento automático: o usuário define quais
  categorias (ex.: Moradia, Mercado, Contas de casa) ou quais contas são
  compartilhadas por padrão. Sempre editável caso a caso.
- **RN-063** **[MVP]** **Acerto de contas**: para cada par de pessoas do grupo,
  `saldo = o que A pagou pelo B − o que B pagou pelo A`. O painel mostra apenas o
  líquido: "você deve R$ X" ou "você tem R$ X a receber".
- **RN-064** **[MVP]** Um pagamento de acerto (PIX de uma pessoa para a outra) é
  detectado como transferência entre pessoas e **zera** o saldo correspondente, em vez
  de virar despesa nova.
- **RN-065** **[MVP]** No escopo pessoal, uma despesa compartilhada aparece pelo valor
  **da parte daquela pessoa**. No escopo do grupo, aparece pelo valor **cheio**.
  Nunca somar os dois na mesma visão.
- **RN-066** **[MVP]** Receita também pode ser compartilhada (ex.: aluguel de um imóvel
  dos dois), com a mesma mecânica.

## H. Privacidade e visibilidade

- **RN-070** **[MVP]** Padrão de visibilidade: **privado**. Uma transação só aparece
  para outras pessoas se estiver compartilhada com um grupo do qual elas participam.
- **RN-071** **[F2]** Quando a segunda pessoa tiver login próprio, ela vê no grupo: as
  transações compartilhadas (com descrição e valor), os totais agregados do grupo, e o
  saldo de caixa do grupo. Ela **não** vê o extrato pessoal do Bruno, nem as contas
  não compartilhadas.
- **RN-072** **[?]** Nível de detalhe do caixa no grupo: mostrar o total consolidado
  ou o saldo por pessoa? Decisão pendente — ver doc 10.
- **RN-073** **[MVP]** Toda ação de leitura de dado de outra pessoa passa por
  verificação de pertencimento ao grupo, no servidor, nunca só no front.

## I. Projeção e simulação

> Detalhe do cálculo em [06-MOTOR-DE-PROJECAO.md](06-MOTOR-DE-PROJECAO.md).

- **RN-080** **[MVP]** A projeção cobre **12 meses** a partir do mês corrente, com
  granularidade diária no mês corrente e mensal nos demais.
- **RN-081** **[MVP]** Componentes da projeção, sempre exibidos separadamente:
  - **Compromissos certos** — parcelas futuras, faturas de cartão, recorrentes
    confirmados. Alta confiança.
  - **Recorrentes previstos** — detectados por padrão de repetição. Média confiança.
  - **Gasto variável estimado** — por categoria, pela **mediana** dos últimos 6 meses
    (mediana, não média, para resistir a outliers). Baixa confiança.
- **RN-082** **[MVP]** Uma despesa é considerada **recorrente** quando aparecem ao
  menos 3 ocorrências com intervalo regular (±5 dias) e valor estável (variação ≤ 15%).
  Recorrentes detectados podem ser confirmados, editados ou descartados pelo usuário.
- **RN-083** **[MVP]** **Saldo livre do mês** = caixa − compromissos certos até o fim
  do mês − reserva mínima definida pelo usuário.
- **RN-084** **[MVP]** O simulador recebe: valor, data, número de parcelas, categoria
  e escopo (pessoal ou do grupo). Se for do grupo, a simulação aplica o rateio.
- **RN-085** **[MVP]** O simulador responde com, no mínimo: novo saldo ao fim de cada
  um dos próximos 12 meses; menor saldo projetado do período e em que dia ocorre;
  impacto na taxa de poupança do mês; quanto tempo a reserva atrasa para atingir a meta.
- **RN-086** **[MVP]** Veredito do simulador:
  - 🟢 **Verde** — nenhum mês fica abaixo da reserva mínima e a meta de poupança do
    mês continua sendo atingida.
  - 🟡 **Amarelo** — a meta de poupança do mês é comprometida, mas nenhum mês fica
    negativo nem abaixo da reserva mínima.
  - 🔴 **Vermelho** — algum mês fica abaixo da reserva mínima, ou negativo.
- **RN-087** **[MVP]** O simulador **nunca** grava nada por padrão. Uma simulação só
  vira compromisso se o usuário clicar em "planejar esta compra".
- **RN-088** **[MVP]** Compra simulada no cartão cai na projeção conforme o ciclo do
  cartão (data de fechamento e de vencimento), não na data da compra.

## J. Poupança e metas

- **RN-090** **[MVP]** **Taxa de poupança do mês** = (receitas − despesas) ÷ receitas,
  no escopo ativo, desconsiderando transferências internas.
- **RN-091** **[MVP]** O usuário define uma **reserva mínima** (valor em R$) e uma
  **meta de poupança** (percentual da receita ou valor mensal).
- **RN-092** **[MVP]** A projeção de reserva assume aporte igual à meta, e mostra a
  data prevista de atingimento. O simulador mostra o atraso causado por um gasto.
- **RN-093** **[F2]** Metas por objetivo (viagem, entrada de imóvel), cada uma com
  valor-alvo, data-alvo e aporte mensal necessário.

## K. Alertas

- **RN-100** **[MVP]** Alertas no painel (e por e-mail): conexão com erro, consentimento
  a expirar, fatura fechando, saldo projetado abaixo da reserva mínima nos próximos
  30 dias, categoria estourando o orçamento do mês.
- **RN-101** **[MVP]** Todo alerta tem regra de **anti-repetição**: no máximo um envio
  por tipo, por escopo, a cada 24h.
- **RN-102** **[F2]** Os mesmos alertas via WhatsApp, mais lançamento de gasto por
  texto livre. Ver [08-WHATSAPP.md](08-WHATSAPP.md).

## L. Sincronização

- **RN-110** **[MVP]** Sincronização automática a cada **3 horas** (8 ×/dia). Esse
  número respeita o limite mensal de 240 leituras de transações recentes por
  CPF + instituição do Open Finance — ver [07](07-INTEGRACAO-PLUGGY.md).
- **RN-111** **[MVP]** Sincronização manual sob demanda, limitada a 1 por conexão a
  cada 15 minutos, para não queimar o limite mensal.
- **RN-112** **[MVP]** A ingestão é **idempotente**: reprocessar o mesmo lote não pode
  duplicar transação nem apagar override.
- **RN-113** **[MVP]** Toda sincronização registra: início, fim, conexão, quantidade de
  transações novas/atualizadas/removidas e erros.
- **RN-114** **[MVP]** Quando o limite mensal for atingido (item em estado parcial), o
  sistema avisa no painel qual produto parou de atualizar e quando volta.

## M. Dinheiro, moeda e arredondamento

- **RN-120** **[MVP]** Todo valor monetário é inteiro em **centavos**. Nada de float.
- **RN-121** **[MVP]** Moeda única: BRL. Transação em outra moeda é armazenada com o
  valor convertido pela instituição, guardando moeda e valor originais.
- **RN-122** **[MVP]** Arredondamento de rateio: divide-se em centavos, e a sobra de
  1 centavo vai para a maior cota (determinístico, nunca aleatório).

## N. Segurança e dados

- **RN-130** **[MVP]** Autenticação com e-mail + segundo fator. Sessão expira em 30
  dias, revogável.
- **RN-131** **[MVP]** `clientId`/`clientSecret` da Pluggy só em variável de ambiente
  no servidor; nunca no navegador, nunca no repositório.
- **RN-132** **[MVP]** O `connectToken` entregue ao navegador para abrir o widget de
  conexão é de vida curta e escopo único.
- **RN-133** **[MVP]** Endpoint de webhook valida a origem antes de aceitar o evento e
  trata o corpo apenas como **gatilho** — os dados são sempre buscados na API depois.
- **RN-134** **[MVP]** Direito ao esquecimento: apagar uma pessoa apaga as conexões,
  contas e transações dela, e revoga os itens na Pluggy.
- **RN-135** **[MVP]** Backup diário do banco, com retenção de 30 dias.
