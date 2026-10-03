# Deploy no Cloudflare (branch `claude/amazing-mayer-0e487k`)

Workers + D1, **um banco só**, sem login, importação em modo demonstração.
Pensado para mostrar o projeto com dados de exemplo — qualquer pessoa com o link
vê e edita o mesmo banco. Não colocar dado financeiro real.

## Pré-requisitos
- Conta Cloudflare com um subdomínio `workers.dev` registrado (Workers & Pages → Overview, uma vez).
- Token de API com **Workers Scripts: Edit** e **D1: Edit** (template "Edit Cloudflare Workers" + D1),
  em `CLOUDFLARE_API_TOKEN`, e o `CLOUDFLARE_ACCOUNT_ID`. Ou `npx wrangler login` na sua máquina.
- Saída para `api.cloudflare.com` liberada (no ambiente de nuvem do Claude: Network access → Custom).

## Primeira vez
```bash
npm ci
npx wrangler d1 create cofre            # copie o database_id para wrangler.jsonc
#   wrangler.jsonc → d1_databases[0]: "database_name": "cofre", "database_id": "<uuid>"
npx wrangler d1 migrations apply DB --remote
npx tsx scripts/semear.ts && npx wrangler d1 execute DB --remote --file .wrangler/semear.sql
npm run deploy                          # opennextjs-cloudflare build + deploy
```
A URL sai no final: `https://cofre.<subdominio>.workers.dev`.

## Atualizar
`npm run deploy`. Se mudar o schema: `npm run db:gerar`, depois
`npx wrangler d1 migrations apply DB --remote` antes do deploy.

## Zerar a demonstração
```bash
npx wrangler d1 execute DB --remote --command "DELETE FROM transacao_recorrencia; DELETE FROM transacao_override; DELETE FROM transacao; DELETE FROM fatura; DELETE FROM importacao; DELETE FROM orcamento_mensal; DELETE FROM mes_finalizado; DELETE FROM conta;"
```
(mantém as categorias.)

## Limites a vigiar (plano grátis)
- 10 ms de CPU por requisição: a renderização das telas e a importação de exemplo
  não foram medidas no Cloudflare de verdade. Erro 1102 = estourou → Workers Paid (US$ 5/mês).
- Importação real (parser de xlsx etc.) volta removendo `IMPORTACAO_MOCK` do `wrangler.jsonc`;
  aí o CPU de ~40-50 ms do xlsx exige o plano pago.
