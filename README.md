# Cofre

Controle financeiro pessoal a partir de extratos que você mesmo importa. Você exporta o extrato da conta ou a fatura do cartão no app do banco, importa no Cofre e ele organiza os gastos por categoria, com orçamento mensal e previsão do que ainda vai sair.

**Seus dados ficam só no seu computador.** O Cofre não tem conta, não tem servidor e não envia nada pela internet. Cada pessoa começa com o painel vazio.

> Projeto em fase de teste. Se algo confundir ou quebrar, abra uma [issue](https://github.com/OliveiraBruno24/financeiro/issues) contando o que você estava tentando fazer.

## Baixar e instalar (Windows)

1. Abra a [página de downloads](https://github.com/OliveiraBruno24/financeiro/releases/latest) e baixe o arquivo **Cofre-instalador-0.1.0.exe**, que fica no fim da página, em *Assets*.
2. Dê dois cliques no arquivo baixado.
3. O Windows pode avisar **"O Windows protegeu o computador"**, porque o instalador ainda não tem assinatura digital. Clique em **Mais informações** e depois em **Executar assim mesmo**. Em computador de empresa essa execução pode estar bloqueada.
4. Abra o Cofre pelo atalho. Para sair, feche a janela: ele não continua rodando em segundo plano.

Para desinstalar, use *Configurações → Aplicativos*. Seus dados ficam em `%APPDATA%\Cofre` e continuam lá depois de desinstalar; apague essa pasta se quiser removê-los.

## Como usar

1. No app ou site do seu banco, exporte o extrato da conta ou a fatura do cartão de crédito.
2. No Cofre, abra **Importar extrato**, escolha o tipo do arquivo, o arquivo e a conta.
3. Nas telas **Despesas** e **Receitas**, confira as categorias e corrija o que errar. O Cofre lembra a correção nas próximas importações.
4. Importou o arquivo errado? Em **Importar extrato**, na lista de importações feitas, use **Desfazer**.

## O que ele lê hoje

| Instituição | Extrato de conta | Fatura de cartão de crédito |
|---|---|---|
| Nubank | CSV ou XLSX | CSV ou XLSX |
| Banco do Brasil | ainda não | TXT |
| Santander, Itaú, Bradesco, Inter e outros | ainda não | ainda não |

## O que ele faz

- Classifica cada lançamento por palavra-chave e aprende com as suas correções.
- Painel do mês com o que entrou, o que saiu e o que ainda vai sair.
- Orçamento por categoria, com limite mensal e a parte paga no cartão.
- Fatura de cartão com data de vencimento e parcelas previstas nos meses seguintes.
- Despesas recorrentes, dinheiro físico, saldo das contas e fechamento do mês.

## Rodar pelo código

Para quem programa. É preciso ter Git e Node 22 ou mais novo. O instalador do Release é gerado a partir da branch abaixo:

```bash
git clone -b claude/classificacao-tool-intuitividade-a09ace https://github.com/OliveiraBruno24/financeiro.git
cd financeiro
npm install
npm run dev:local        # abre em http://localhost:3000
```

O banco SQLite é criado sozinho em `data/cofre.db`, que não vai para o Git. Para gerar o instalador do Windows:

```bash
npm run app:gerar        # saída em dist-app/saida
```

## Documentação

- [`CLAUDE.md`](CLAUDE.md): decisões de produto e de arquitetura (D1 em diante) e convenções do projeto.
- [`docs/`](docs/README.md): documentação de arquitetura e regras de negócio. Parte dela é histórica, de antes de o projeto trocar a conexão com os bancos por importação de arquivos; os avisos estão nos próprios documentos.

Feito com Next.js, SQLite e Electron.
