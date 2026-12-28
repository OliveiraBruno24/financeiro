# Memória do projeto — Sistema Financeiro (codinome: **Cofre**)

> Este arquivo é a memória de contexto do projeto. Qualquer sessão nova do Claude
> deve ler este arquivo primeiro, depois `docs/README.md`.
> Última atualização: 2026-10-08 (parcela prevista do cartão conta no orçamento do mês — D32; categoria da despesa recorrente vale do mês editado em diante e é herdada
> pela conta real quando ela chega — D31; antes: orçamento e gasto por categoria viraram um bloco só — D30;
> conserto do transporte do dinheiro físico: carrega de todo mês anterior, não só dos finalizados — D28;
> dashboard de gráficos e detalhamento — D28-D29;
> despesa recorrente — D24, disponível real,
> gasto fixo, parcelamento e metona — ver `docs/10`, itens A7-A10, e o brief em
> `_bmad-output/planning-artifacts/briefs/`)

## Quem é quem

- **Bruno** — dono do projeto, usuário principal.
- **Pessoa 2** — divide as contas com o Bruno. Na Fase 1 ela é
  apenas uma *pessoa* etiquetada dentro da conta do Bruno; na Fase 2 ela vira um
  *usuário* com login próprio.

## O que é o produto

Painel web de controle financeiro pessoal e de casal, alimentado por **extratos
CSV importados manualmente** (não mais Open Finance — ver D11), com:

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
| D4 | A verdade bruta vem da importação; **toda edição humana vive em tabela de override** e nunca é sobrescrita por uma reimportação. |
| D5 | WhatsApp fica fora do MVP — só planejamento. |
| D11 | **Abandonado o Open Finance/Pluggy.** Credenciais pessoais ficaram em status Trial (só Sandbox); sair disso exige due diligence de empresa/representante legal — fluxo de plataforma B2B, incompatível com projeto pessoal. Pivô para **importação manual de CSV**. Ver `docs/10` para o detalhe e `docs/07` (histórico, não implementar). |
| D12 | Banco de dados = **SQLite local** (arquivo `data/cofre.db`, fora do git), não Postgres. Sem Open Finance não há mais motivo pra hospedar na nuvem desde já. |
| D13 | Importação = **upload manual de CSV pela tela** (`/importar`). O `Identificador` que o Nubank inclui no CSV é a chave de dedup. |
| D14 | Categoria tem **corSlot** (índice fixo 1-8 na paleta categórica do design system), não cor crua — mantém claro/escuro consistentes. Cada `tipo` de categoria (despesa/receita/neutra) é seu próprio contexto de gráfico, slots não competem entre grupos. |
| D15 | Orçamento por categoria: gráfico geral é **barra horizontal**, não pizza — a skill de dataviz do projeto deprioriza pizza/donut para part-to-whole; o usuário tinha sugerido pizza como aceitável ("pode ser"), mantido como troca consciente. |
| D16 | **Dinheiro físico** = conta de tipo `dinheiro` ("Dinheiro físico", criada no 1º lançamento), alimentada só por lançamento manual (`transacao.origem = 'manual'`). Cada lançamento ganha sua própria `importacao` ("Lançamento manual") como trilha — evita tornar `importacao_id` anulável (rebuild de tabela no SQLite com FK ligada). Só `origem = 'manual'` pode ser excluída. |
| D17 | "Excluir" categoria = **desativar** (`categoria.ativa = false`). Some das listas de escolha, mas o histórico continua com ela. Não existe DELETE de categoria. |
| D18 | **Período = mês cheio** (01 ao último dia), escolhido por abas `?mes=YYYY-MM`; tudo na tela recalcula pro mês. Orçamento vive em `orcamento_mensal (categoria_id, mes)`: o limite vale a partir do mês em que foi definido até o próximo registro, mas o **gasto comparado é só o do mês**. `categoria.limite_centavos` foi migrado pra lá e removido. |
| D19 | Categoria `neutra` (transferência, investimento, saque → dinheiro físico) **não conta** em receitas/despesas. Saque do banco + entrada em dinheiro físico, ambos como "Transferência entre contas", não duplicam nada. |
| D20 | **Cartão de crédito tem duas datas.** A compra fica com a data real (`transacao.data`) e aponta pra uma `fatura` (`transacao.fatura_id`), cujo `vencimento` vem do nome do arquivo do Nubank (`Nubank_YYYY-MM-DD.csv`), editável na tela. Na **visão de caixa** (dashboard: receitas/despesas/resultado) a compra não conta no mês dela; o total da fatura entra como despesa no mês do vencimento. |
| D21 | Regra automática mínima (`lib/regras.ts`): "Pagamento de fatura" (débito na conta) e "Pagamento recebido" (linha no CSV do cartão) recebem a categoria neutra **Pagamento de fatura** na importação — senão a fatura contaria em dobro. Continua editável. |
| D22 | **Orçamento usa a visão de consumo**: compra no cartão consome a meta no mês da compra, mesmo sendo paga só na fatura. O medidor divide a barra em à vista (sólido) e cartão (listrado). Tela `/despesas` = consumo; dashboard = caixa. |
| D24 | **Despesa recorrente ≠ transação.** Marcar uma despesa como recorrente grava só o vínculo `transacao_recorrencia (transacao_id, mes)` — nada é escrito em `transacao`, porque o dinheiro ainda não se moveu. A previsão aparece na seção "Previstos" de `/despesas` do mês, e fica **fora** do total gasto, do orçamento, do saldo e do balanço; quando o extrato do mês for importado, a transação real entra sozinha e não duplica nada. Descrição, valor e conta são sempre lidos da transação de origem; a categoria é por mês desde D31; origem ignorada ou de categoria neutra deixa de gerar previsão. |
| D25 | **Parcelamento do cartão vira recorrência sozinho** (`planejarParcelas` + `sincronizarParcelas`). Descrição com `Parcela 4/6` prevê os meses que faltam (2, no exemplo). O plano é calculado sobre a **conta inteira**, não linha a linha, e roda a cada importação de fatura — por isso: (a) linha importada antes da regra também ganha previsão (backfill), (b) quando a fatura seguinte traz a `5/6` de verdade, ela vira a âncora e apaga a previsão que a `4/6` tinha criado — o arquivo do banco manda, não a projeção, e (c) mês que já tem a parcela real não recebe previsão, então nunca aparecem as duas versões juntas. Agrupa por descrição-sem-o-número + total, então dois parcelamentos da mesma loja não se misturam. Em linha parcelada a importação reescreve os meses; recorrência marcada à mão em linha não-parcelada fica intacta. A previsão exibe o número andado com o mês (`descricaoNoMes`); na dúvida mostra a descrição original. ⚠️ A âncora é o mês de `transacao.data`: se o extrato repetir a data da COMPRA em toda parcela em vez da data da fatura, as previsões caem em meses errados — conferir num arquivo real antes de confiar. |
| D26 | **Finalizar o mês** é só uma marca (`mes_finalizado`), nunca uma alteração de dado: o mês sai das abas da tela principal e passa a viver em `/historico`, de onde volta com "Reavaliar". Nenhuma transação é movida ou apagada. Botão verde no canto superior direito do dashboard, com confirmação Sim/Não e o texto miúdo explicando pra onde o mês vai. |
| D27 | **Parcela é cobrada na fatura, não na data da compra.** A fatura repete a data da COMPRA em toda parcela (no TXT do BB, a `PARC 04/10` de uma compra de junho vem com data `08/06`), então usar essa data empilhava todas as parcelas do mesmo plano no mês da compra — era o bug de ver `01/03` e `02/03` no mesmo mês — e jogava as previsões pra trás. Na importação, linha de cartão com número de parcela recebe `data` no **mês de consumo da fatura = o mês anterior ao vencimento** informado (`dataDaParcelaNaFatura`), mantendo o dia da compra; a data original fica em `payloadBruto`. Compra à vista continua com a data real (D20). ⚠️ A primeira versão usava o mês do PRÓPRIO vencimento; corrigido a pedido do Bruno: a fatura que vence em outubro é o gasto de setembro, pago com o salário de setembro, e tem que aparecer em setembro pra dar tempo de se preparar. É também onde o CSV do Nubank já põe a parcela (data do fechamento), então BB e Nubank batem. Vale pra fatura BB em TXT: importar como "fatura de cartão", vencimento obrigatório (o TXT não traz essa data). |
| D28 | **Saldo de dinheiro físico transporta de um mês pro outro.** Gasto e recebimento continuam cada um no seu mês (`dinheiroNoMes`), mas a cédula que sobrou não some na virada: setembro com 600 de entrada e 100 de saída deixa 500 na carteira em outubro. O transporte é conta, não lançamento (`dinheiroTransportado` em `lib/extrato.ts`): nada é escrito em `transacao`, o que mantém D26. Transporta **todo mês anterior, finalizado ou não** — ⚠️ a primeira versão exigia mês finalizado, e como finalizar é um clique opcional a carteira zerava em toda virada pra quem nunca clicava (entrada de 650 em agosto + saída de 447 em setembro exibiam -447 em vez de 203). O receio de "número que se mexe sozinho" era do mês EXIBIDO, e esse continua fora do transporte; mês passado que recebe lançamento atrasado tem que mexer o saldo de hoje mesmo, porque a cédula é real. Cada passo tem piso zero: carteira não fica negativa, mês gastando mais do que entrou só significa que havia dinheiro ali antes do painel existir. Dinheiro datado em mês FUTURO não entra na carteira de hoje — isso é regra, não bug. |
| D29 | **Duas telas, dois trabalhos.** `/` é o **dashboard**: só os números e gráficos do mês (entrou, saiu, ainda vai sair, gasto por categoria, orçamento), cada bloco clicável levando à tela que o explica, com `?destaque=<id>` rolando até o pedaço certo e dando o mesmo realce do atalho gráfico↔detalhe (`lib/realce.ts`). `/detalhamento` é a antiga tela inicial: extrato linha a linha, contas, dinheiro físico, faturas e o botão de finalizar o mês. O dashboard lê tudo pela visão de **consumo** (D22), a mesma de `/despesas` — é ela que o clique abre, e o mesmo rótulo com dois totais diferentes em telas seguidas destruiria a confiança no painel. |
| D23 | Importação exige o **tipo do arquivo** (extrato de conta / fatura de cartão) escolhido pelo usuário, e o servidor confere pelo cabeçalho (`lib/importadores/detectar.ts`); se não bater, recusa. A conta também precisa ser do tipo compatível. CSV do cartão não tem ID: dedup por data+descrição+valor+ordem de ocorrência. |
| D30 | **Gasto por categoria + Orçamento = um bloco só, "Orçamento de \<mês\>".** Eram duas seções em sequência repetindo os mesmos nomes de categoria e o mesmo valor gasto; agora é uma linha por categoria, na grade do gráfico de barras (nome · barra · valor). A barra mede o consumo do **limite** (à vista sólido, cartão listrado — D22); categoria sem limite volta a ser comparada com o maior gasto do mês, que é o que o gráfico antigo fazia. À direita, `gasto/limite` (`R$ 1.187,81/2.000,00`) e **é nesse par que se clica pra editar o limite** — não existe mais botão "Editar limite". Embaixo da barra fica a legenda de sempre (`63% do limite de R$ 2.000,00 · R$ 746,79 livres`). A seção "Detalhe" deixou de existir: o extrato da categoria dobra na própria linha, fechado por padrão — aberto, escondia a comparação entre as barras, que é a leitura principal da seção. No dashboard a mesma lista aparece só de leitura (`interativo={false}`): sem dobrar e sem editar limite, porque lá o bloco inteiro é um link pra `/despesas` (D29). |
| D31 | **Categoria da recorrência anda pra frente, nunca pra trás.** Cada previsão guarda a categoria do seu mês (`transacao_recorrencia.categoria_id`, gravada ao marcar o mês com a categoria atual da origem). Recategorizar uma despesa recorrente em M (`propagarCategoria`, chamada pelo override) muda as previsões da série de M em diante e as linhas **reais** da série em meses **seguintes** — os meses anteriores ficam como estavam. Série = mesma conta + `chaveDaSerie` (parcela: descrição sem o número + total; resto: descrição normalizada); só propaga se for parcela ou se a série tiver previsão de M em diante, então despesa avulsa (o Uber) muda sozinha. Linha real do mesmo mês não entra: dois lançamentos iguais no mesmo mês são duas compras. Tirar a categoria não propaga. Na importação, linha sem categoria automática herda a da previsão do seu mês (`herdeiroDeCategoria`); parcela sem previsão no mês herda da parcela real mais recente. `sincronizarParcelas` preserva a categoria de cada mês quando a âncora troca. Linha antiga com `categoria_id` nulo cai na categoria da origem. |
| D32 | **Parcela de cartão prevista é consumo, não previsão.** A parcela que ainda não chegou na fatura (a 3/4 de uma compra de saúde) já é compra feita: entra em `buscarDespesas` como linha de cartão (`prevista` preenchido, id `<origem>@<mes>`) e consome o orçamento do mês — Gastos, barra listrada da categoria e % do limite, no dashboard e em `/despesas`. Sai da seção Previstos e do card "Ainda vai sair", que ficam só com recorrência marcada à mão (`buscarPrevistas` filtra `parcela`). Na tela a linha aparece com a etiqueta "prevista" e sem seletor: a categoria vem da parcela real (D31). Parcela = conta de cartão + descrição com número de parcela. Isso estreita D24 só para as parcelas: a recorrência comum continua fora do orçamento. |
| D33 | **Executável pra terceiros** (`npm run app:gerar`, saída em `dist-app/saida`): Electron só como janela, que sobe o servidor do Next (`output: standalone`) com um `node.exe` embutido em `127.0.0.1` e o encerra ao fechar (`desktop/`). Dados em `%APPDATA%\Cofre`, fora do pacote; `instrumentation.ts` cria e migra o banco a cada subida (`lib/db/preparar.ts`). O build roda numa cópia só do código em `%PUBLIC%\cofre-build`, porque o Next grava no pacote o caminho da pasta onde compilou. Só Windows, sem assinatura digital. |
| D34 | **Classificação automática na importação** (`lib/classificacao.ts`): pagamento de fatura → recorrência (D31) → categoria já usada na mesma descrição e sentido → palavra-chave (`categoriaPorPalavra`). Ao categorizar uma linha, as iguais sem override recebem a mesma categoria (do mês dela em diante, nunca em mês finalizado). Palavra-chave não roda sobre o histórico. |
| D35 | **Desfazer importação** (`DELETE /api/importar/[id]`, lista em `/importar`): apaga lançamentos, overrides e recorrências dela, faturas vazias e a conta se não sobrar lançamento. Lista de bancos lidos em `components/InstituicoesSuportadas.tsx` — atualizar junto com os importadores. |
| D36 | **Medição de uso com PostHog** (`lib/analytics.ts`, iniciada por `components/BoasVindas.tsx`), para o estudo de produto do grupo. Chave pública `phc_` embutida no código: liga sozinha no build de produção (instalador, `npm run start`); no `npm run dev` só liga com `NEXT_PUBLIC_POSTHOG_KEY` no `.env.local`. Vai: telas, cliques com texto e atributos mascarados, tempo, `banco_solicitado` (só o nome do banco, `components/PedirBanco.tsx`). Nunca vai: valor, descrição, saldo ou texto da tela. Desligados: gravação de sessão, erros, mapas de calor, desempenho, pesquisas, flags e scripts externos. Pessoa = id aleatório por instalação (`cofre:instalacao`) com o nome da primeira abertura (`cofre:apelido`, `lib/apelido.ts`) como `name`/`apelido`. Todo evento leva `grupo_estudos: true`, `versao_app` e `ambiente`. Instalador gerado pelo Actions (`.github/workflows/instalador-windows.yml`) como rascunho de release. |

## Estado atual

- [x] Documentação de arquitetura, regras de negócio, modelo de dados e fluxos (parte hoje histórica — ver avisos ⚠️ nos docs 02/03/04/07/09)
- [x] Pivô decidido e documentado (D11–D13)
- [x] Schema SQLite (`lib/db/schema.ts`): `conta`, `transacao`, `transacao_override`, `categoria`, `importacao`
- [x] Importador do CSV de **conta corrente do Nubank** (`Data,Valor,Identificador,Descrição`), com dedup
- [x] Upload pela tela (`/importar`) + criação de conta inline; aceita `.csv`, `.xlsx` e `.txt` (`lib/importadores/xlsx.ts` converte a 1ª aba pra CSV antes de entrar no mesmo parser) — detecção automática de tipo só funciona pro CSV, xlsx exige confirmar o tipo manualmente
- [x] Dashboard (`/`) só de gráficos do mês (D29): cartões Entrou / Saiu / Ainda vai sair e o bloco "Orçamento de \<mês\>" (D30) — todos clicáveis, e o destino chega já rolado e realçado (`components/Destaque.tsx`)
- [x] Detalhamento (`/detalhamento`, a antiga tela inicial) com totais (receitas/despesas/resultado) + extrato editável (categoria, ignorar); o cartão "Dinheiro físico" mostra o movimento **do mês** mais o que sobrou dos meses anteriores (D28) — antes um gasto em espécie de agosto seguia aparecendo em setembro e outubro, e depois a sobra de setembro sumia na virada
- [x] Menu lateral recolhível em todas as telas (`components/MenuLateral.tsx`), com a escolha guardada em `localStorage`. "Perfil" e "Sair" saíram do menu até o login existir
- [x] Finalizar mês + tela `/historico` (D26): botão verde no dashboard, confirmação Sim/Não, e "Reavaliar" pra devolver o mês
- [x] Abas de mês começam no mês atual, com os seguintes à direita e os passados depois (`ordenarMesesParaAbas`)
- [x] Tela `/despesas`: cards de Gastos (vermelho) e Previstos (amarelo) no topo, transações sem categoria com indicador visual, e a seção única "Orçamento de \<mês\>" (D30) — contador do orçamento (`resumirOrcamento` em `lib/orcamento.ts`, somando o mesmo conjunto que vira linha; gasto em categoria sem limite fica fora da % e aparece à parte) e uma linha por categoria (`components/LinhaOrcamento.tsx`): barra do consumo, `gasto/limite` clicável pra editar o limite, legenda embaixo e o extrato da categoria dobrando na própria linha. A lista das duas telas sai de `montarOrcamento`, e o contador de `ResumoOrcamento`
- [x] Importador do CSV de **cartão de crédito** do Nubank, com fatura por vencimento (D20–D23)
- [x] Importador da **fatura de cartão do Banco do Brasil** em TXT (`lib/importadores/bb-cartao.ts`): relatório do Auto-Atendimento (SISBB), em **ISO-8859-1**, largura fixa, com linhas de seção sem data que são ignoradas e data da compra **sem ano** (o ano sai do cabeçalho). Número de parcela vem como `PARC 02/03`
- [ ] Importador do **Santander**
- [x] Período por mês (abas) em dashboard e despesas; orçamento por mês (D18)
- [x] Tela `/categorias`: criar, editar (nome/tipo/cor), desativar/reativar (D17)
- [x] Lançamento de dinheiro físico (entrada/saída) + saldo da carteira (D16)
- [x] Painel flutuante de ignoradas em `/despesas`, com resgate em lote
- [x] Gaveta lateral "no cartão" em `/despesas` (`components/DetalheCartao.tsx`): o texto "inclui R$ X no cartão, pagos na fatura" do card de Gastos abre, à direita, a lista exata que compõe essa soma (`agruparPorCategoria(...).noCartao`), agrupada pela fatura em que cada compra é paga, mais as parcelas previstas (D32) e as compras sem fatura vinculada — é o que explica a diferença pro valor da fatura aberta no app do banco
- [ ] Autenticação (o painel roda local, sem login ainda)
- [x] Categorização automática por palavra-chave e memória da correção (D34); a tabela `regra_categoria` editável pela pessoa não existe
- [x] Saldo de conta manual (A7, doc 10) — `lib/saldo.ts` + `PATCH /api/contas/[id]`; só conta `corrente`/`poupanca`; seção "Contas" no dashboard com edição inline (`components/SaldoConta.tsx`)
- [x] Tela `/receitas`: mesmo layout de `/despesas` (categoria, gráfico de barras, detalhe, painel de ignoradas), sem o medidor de orçamento (não se aplica a receita) — `lib/receitas.ts`
- [x] Tela `/neutros` (link no topo do dashboard): lista os lançamentos de categoria `neutra` do mês agrupados por categoria, com saídas/entradas por grupo e o seletor de categoria completo — é onde se confere se algo caiu em neutro por engano e se devolve pra despesa/receita (D19)
- Card "disponível este mês" (`lib/disponivel.ts`) foi implementado e depois removido do dashboard a pedido do Bruno — a função continua existindo (alimenta a seção "Contas"), só não aparece mais como card agregado
- [x] Despesa recorrente (D24): botão "Recorrente" na linha de `/despesas` abre um seletor com os 12 meses do ano da transação (o mês dela fica travado) e atalho "Até dezembro"; os meses marcados ganham a despesa na seção "Previstos", com "×" pra tirar só de um mês — `lib/recorrencia.ts`
- [ ] Flag `fixo` no orçamento por categoria, replicando até dezembro (A8, doc 10) — formalizado, não implementado; D24 resolve o mesmo problema por transação, não por categoria
- [x] Parcelamento de cartão via descrição (A9, doc 10) — formato confirmado pelo Bruno: `Parcela 7/12`. Vira recorrência automática na importação da fatura (D25)
- [ ] Metona (objetivo grande de poupança, distinto da meta mensal por categoria): cadastro + alocação manual de aportes tipo "Aplicação RDB" (A10, doc 10) — formalizado, não implementado

## Convenções para próximas sessões

- Idioma de tudo (docs, código, commits, UI): **português do Brasil**.
- Dinheiro em **centavos (inteiro)**, nunca float. Moeda sempre BRL.
- Datas de competência (`transacao.data`) como texto ISO `YYYY-MM-DD`, sem fuso — são calendário, não instante.
- Regras de negócio são numeradas `RN-XXX` em `docs/02-REGRAS-DE-NEGOCIO.md`. A seção B (conexão bancária) está obsoleta (D11); o resto ainda vale como referência.
- **Fonte de verdade do schema real é `lib/db/schema.ts`**, não o doc 04 (que descreve o modelo Pluggy/Postgres pré-pivô).
- Extratos CSV reais (pasta `extratoBank/`) e o banco (`data/`) nunca vão pro git — já no `.gitignore`. Contêm dado financeiro real (nomes, CPFs parciais, números de conta de terceiros em Pix).
- Duas visões, não misturar: **caixa** (`lib/extrato.ts` + `lib/fatura.ts`, dashboard) e **consumo** (`lib/despesas.ts`, despesas e orçamento).
- Toda query de tela recebe o `mes` e filtra `data >= 'YYYY-MM-01' AND data < próximo mês`.
- O ponytail está declarado em `.claude/settings.json` (`extraKnownMarketplaces` +
  `enabledPlugins`), não instalado por `/plugin` — esse comando só existe no CLI, não
  na web. Num ambiente novo o plugin não carrega na PRIMEIRA sessão: é preciso abrir
  outra pra ele valer (bug conhecido do Claude Code na web).
- O `.mcp.json` aponta o servidor MCP do GitNexus pro binário global: precisa de
  `npm i -g gitnexus@1.6.12` na máquina. Com `npx` o start estourava o timeout de
  30s do MCP (o pacote tem 230MB). Sem o global, o MCP não conecta, mas o CLI
  segue funcionando por `node .gitnexus/run.cjs <comando>` ou `npx gitnexus@1.6.12`.
- `npm run dev` (`scripts/dev.mjs`) sobe em `0.0.0.0` e, quando o Next fica pronto,
  imprime o acesso por localhost e por cada IPv4 da máquina, com o nome do adaptador
  (o da rede de casa é "Ethernet"/"Wi-Fi"; VPN e vEthernet do WSL não servem pro celular).
  O `next.config.ts` lê os mesmos IPv4 pra preencher `allowedDevOrigins` — sem isso o Next
  recusa requisição de Origin diferente de localhost em dev. ⚠️ **O painel não tem
  autenticação** (o login está parado na branch `login-e-tunel`): na rede, quem estiver
  nela abre o painel. Pra ficar só na máquina: `npm run dev:local`. Em produção,
  `npm run start:rede` (depois de `npm run build`) faz o mesmo que o dev.
- Não rodar `npm run build` com o `npm run dev` no ar: os dois usam `.next` e o build troca os chunks debaixo do servidor de dev, que passa a servir 404 de JS — a página abre mas não hidrata, e nada clicável funciona. Parar o dev antes, ou `rm -rf .next` e reiniciar.
- Migração nova do drizzle-kit: conferir se o `when` no `_journal.json` é maior que o da anterior (a 0001 tem `when` no futuro; se for menor, o migrator pula a migração em silêncio).
- Nunca commitar segredos. Só variável de ambiente (`.env.local`, fora do git).

## Estrutura

```
financeiro/
├── CLAUDE.md                    ← você está aqui
├── app/
│   ├── page.tsx                   dashboard: gráficos do mês, cada bloco levando à tela que explica (D29)
│   ├── detalhamento/page.tsx      totais, contas, dinheiro físico, faturas e extrato editável
│   ├── despesas/page.tsx          despesas do mês: "Orçamento de <mês>" (gráfico + limite + extrato, D30) e painel de ignoradas
│   ├── receitas/page.tsx          receitas do mês: mesmo layout de despesas, sem orçamento
│   ├── neutros/page.tsx           lançamentos neutros do mês, pra revisar e recategorizar
│   ├── categorias/page.tsx        gerenciar categorias
│   ├── historico/page.tsx         meses finalizados, com opção de reavaliar (D26)
│   ├── importar/page.tsx          upload de CSV
│   └── api/
│       ├── categorias/            POST criar · [id] PATCH editar/ativar/desativar
│       ├── contas/route.ts
│       ├── dinheiro/route.ts      lançamento manual de dinheiro físico
│       ├── importar/route.ts
│       ├── orcamentos/route.ts    PUT limite da categoria a partir de um mês
│       └── transacoes/
│           ├── [id]/route.ts          DELETE (só origem manual)
│           ├── [id]/override/route.ts upsert parcial da camada humana
│           ├── [id]/recorrencia/route.ts PUT dos meses em que a despesa se repete (D24)
│           └── resgatar/route.ts      tira várias do "ignorar"
├── components/                    LinhaOrcamento (a linha de categoria do orçamento, D30), ResumoOrcamento,
│                                  LinhaTransacao, RecorrenciaTransacao, RemoverPrevista, SeletorMes, PainelIgnoradas,
│                                  LancamentoDinheiro, GerenciarCategorias, …
├── lib/
│   ├── db/                        schema Drizzle + conexão SQLite
│   ├── importadores/              detectar.ts (formato pelo cabeçalho ou pelo texto) + um parser por formato (Nubank conta e cartão, cartão BB em TXT) + xlsx.ts (converte pra CSV)
│   ├── fatura.ts                  faturas que vencem no mês (visão de caixa)
│   ├── regras.ts                  categorização automática mínima (pagamento de fatura)
│   ├── mes.ts                     helpers puros de período (seguro em client)
│   ├── periodo.ts                 meses com dado + mês selecionado (servidor)
│   ├── orcamento.ts               limite vigente por categoria no mês + a lista da seção Orçamento (`montarOrcamento`)
│   ├── despesas.ts / extrato.ts   queries por mês + totais
│   ├── receitas.ts                queries de receita por mês (reaproveita agruparPorCategoria)
│   ├── neutros.ts                 lançamentos neutros do mês, agrupados por categoria
│   ├── finalizacao.ts             marca de mês finalizado + resumo do histórico (D26)
│   ├── recorrencia.ts             despesas recorrentes: meses marcados e previstos do mês (D24)
│   ├── realce.ts                  rola até um elemento e pisca o fundo (atalho interno e `?destaque=`)
│   ├── saldo.ts / disponivel.ts   saldo de conta manual + agregado (usado na seção "Contas")
├── scripts/migrar.ts              roda migrações + semeia categorias padrão
└── docs/
    ├── README.md                  índice
    ├── 01-VISAO-E-ESCOPO.md
    ├── 02-REGRAS-DE-NEGOCIO.md    ⚠️ seção B obsoleta
    ├── 03-ARQUITETURA.md         ⚠️ parcialmente superado
    ├── 04-MODELO-DE-DADOS.md     ⚠️ parcialmente superado — use lib/db/schema.ts
    ├── 05-FLUXOS.md
    ├── 06-MOTOR-DE-PROJECAO.md
    ├── 07-INTEGRACAO-PLUGGY.md   ⚠️ abandonado, só histórico
    ├── 08-WHATSAPP.md
    ├── 09-ROADMAP.md              reescrito pós-pivô
    └── 10-DECISOES-E-ABERTOS.md   D11-D13 = o pivô
```

<!-- gitnexus:start -->
# GitNexus — Code Intelligence

This project is indexed by GitNexus as **financeiro** (910 symbols, 1524 relationships, 36 execution flows).

> Index stale? Run `node .gitnexus/run.cjs analyze --index-only` from the project root — it auto-selects an available runner. No `.gitnexus/run.cjs` yet? Bootstrap with `npx`, `bunx`, or `pnpm dlx` — e.g. `bunx gitnexus@latest analyze` (npm 11 npx crash; #1939).

## Always Do

- **MUST run impact before editing.** Use `impact({target: "symbolName", direction: "upstream"})` or `node .gitnexus/run.cjs impact "symbolName" --direction upstream --repo .`; report callers, processes, and risk. Never substitute grep for graph analysis.
- **MUST analyze graph changes before committing.** Use `detect_changes({scope: "all"})` (MCP) or `node .gitnexus/run.cjs detect-changes --scope all --repo .` (CLI fallback). `partial: true` or `truncated: true` is not a clean check — a zero means unseen, not unaffected; re-run it. For regression review: `detect_changes({scope: "compare", base_ref: "main"})` or `node .gitnexus/run.cjs detect-changes --scope compare --base-ref "main" --repo .`.
- MUST warn on HIGH/CRITICAL `risk` pre-edit; never use `riskSharedAxes` to waive a HIGH/CRITICAL `risk` warning. Compare File/symbol: MCP File omits axes; Graph-RAG expands File.
- **MUST treat `risk: UNKNOWN` as unresolved, not as low.** An empty caller set is not evidence the symbol is unused — it can also mean the callers are not resolvable by the index (plain-object property access, dynamic dispatch, cross-language calls). `impact` pairs `UNKNOWN` with a `riskNote` saying so. Confirm with a text search before treating the symbol as safe to change or delete; do not proceed on the strength of a zero.
- **MUST use `query({search_query: "concept"})` for concepts/flows, `context({name: "symbolName"})` for a named symbol, or `impact` for blast radius, on read-only callers, dependencies, imports, or execution flow.** Graph first; text search only for empty/`UNKNOWN`/literals.
- For security review, `explain({target: "fileOrSymbol"})` lists taint findings (source→sink flows; needs `analyze --pdg`).

## Never Do

- NEVER edit a function, class, or method before MCP/CLI impact analysis.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis, and never read `UNKNOWN` as an all-clear — it means the walk could not answer, which is the one verdict that requires confirming by other means.
- NEVER rename symbols with find-and-replace — use `rename` which understands the call graph.
- NEVER commit before MCP/CLI graph change analysis.

## Resources

| Resource | Use for |
| --- | --- |
| `gitnexus://repo/financeiro/context` | Codebase overview, check index freshness |
| `gitnexus://repo/financeiro/clusters` | All functional areas |
| `gitnexus://repo/financeiro/processes` | All execution flows |
| `gitnexus://repo/financeiro/process/{name}` | Step-by-step execution trace |

## CLI

| Task | Read this skill file |
| --- | --- |
| Understand architecture / "How does X work?" | `.claude/skills/gitnexus-exploring/SKILL.md` |
| Blast radius / "What breaks if I change X?" | `.claude/skills/gitnexus-impact-analysis/SKILL.md` |
| Trace bugs / "Why is X failing?" | `.claude/skills/gitnexus-debugging/SKILL.md` |
| Rename / extract / split / refactor | `.claude/skills/gitnexus-refactoring/SKILL.md` |
| Tools, resources, schema reference | `.claude/skills/gitnexus-guide/SKILL.md` |
| Index, status, clean, wiki CLI commands | `.claude/skills/gitnexus-cli/SKILL.md` |

<!-- gitnexus:end -->
