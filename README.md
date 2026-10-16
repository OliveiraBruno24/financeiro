# Cofre

Controle financeiro pessoal e de casal com Open Finance (Pluggy).
A documentação de arquitetura está em [`docs/`](docs/README.md) — comece pelo
[`CLAUDE.md`](CLAUDE.md) e pelas [regras de negócio](docs/02-REGRAS-DE-NEGOCIO.md).

Estado: **Fase 0** — provando a conexão com a Pluggy antes de construir o resto.

## Rodando

```bash
npm install
cp .env.example .env.local     # preencha com as credenciais do meu.pluggy.ai
npm run dev                    # localhost + IP da rede (npm run dev:local = só localhost)
```

## Fase 0 — o script de descoberta

```bash
npm run explorar                           # tenta achar seus itens sozinho
npm run explorar -- <itemId-1> <itemId-2>  # ou passe os ids do painel do Meu Pluggy
```

Ele responde, com os seus dados reais, as quatro dúvidas do
[doc 07](docs/07-INTEGRACAO-PLUGGY.md): se os itens atualizam sozinhos, qual a
convenção de sinal no cartão, se vem parcelamento, e como vêm as datas da fatura.
O extrato cru fica em `data/exploracao.json` — que está no `.gitignore`.

## O que existe

| Caminho | O que faz |
|---|---|
| `app/api/connect-token` | Gera o token de 30 min que abre o widget |
| `app/api/items` | Guarda o `itemId` depois da conexão — **sem isso a conexão se perde** |
| `app/api/webhooks/pluggy` | Recebe eventos; responde na hora e processa depois |
| `app/api/sync` | Sync agendado de 3 em 3 horas (RN-110) |
| `components/ConectarBanco.tsx` | O widget da Pluggy |
| `lib/pluggy.ts` | Cliente único da Pluggy (não recriar por request) |
| `lib/store.ts` | **Temporário** — JSON local até o Postgres da Fase 1 |
| `scripts/explorar.ts` | Diagnóstico da Fase 0 |

## Webhook em desenvolvimento

A Pluggy só aceita `https` e não aceita `localhost`. Para testar local:

```bash
cloudflared tunnel --url http://localhost:3000
# ponha a URL gerada em APP_URL no .env.local e reinicie o dev
```

## Agendamento na Vercel

`vercel.json`:

```json
{ "crons": [{ "path": "/api/sync", "schedule": "0 */3 * * *" }] }
```

## Nunca commitar

`.env.local`, `data/` (extrato completo), e qualquer `connectToken` colado em
chat ou issue. O `.gitignore` já cobre os dois primeiros.
