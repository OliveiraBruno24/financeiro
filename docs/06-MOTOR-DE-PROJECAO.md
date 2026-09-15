# 06 — Motor de projeção e simulação

O diferencial do produto. Vale o capítulo próprio.

## A ideia

Uma função pura:

```
projetar(estado, eventos_extras[], horizonte) -> LinhaDoTempo
```

- `estado` — caixa atual por conta, compromissos conhecidos, recorrências ativas,
  histórico de gastos variáveis, metas.
- `eventos_extras` — vazio para a projeção normal; com a compra hipotética dentro,
  para a simulação.
- Saída — saldo por dia (mês corrente) e por mês (próximos 11), decomposto por faixa
  de confiança.

Projeção e simulação são a mesma função. A simulação é só a segunda chamada, e o
resultado mostrado ao usuário é a **diferença entre as duas curvas**.

## As três faixas de confiança (RN-081)

O painel nunca mistura essas três coisas numa linha só. São três camadas empilhadas,
com cores e opacidades diferentes, porque a confiança é diferente:

| Faixa | O que é | Como se calcula | Confiança |
|---|---|---|---|
| **Certo** | Parcelas de cartão já contratadas, fatura fechada, aluguel confirmado, salário confirmado | Leitura direta de `compromisso` | Alta |
| **Previsto** | Recorrentes detectados mas não confirmados pelo usuário | Padrão de repetição (RN-082) | Média |
| **Estimado** | Gasto variável do dia a dia: mercado, restaurante, transporte | **Mediana** dos últimos 6 meses por categoria | Baixa |

**Por que mediana e não média:** uma viagem de R$ 6.000 num mês joga a média de
"Lazer" para as alturas e contamina os 12 meses seguintes. A mediana ignora o outlier.
Para categorias com menos de 3 meses de histórico, usa-se o valor do único mês
disponível marcado com confiança ainda menor, e a interface diz isso.

## Sazonalidade

Fase 1 não tenta modelar sazonalidade — não há histórico suficiente. A partir de 13
meses de dados, aplicar um fator simples por mês do ano em categorias que claramente
oscilam (IPTU, IPVA, matrícula, dezembro). Até lá, o usuário cadastra os anuais como
compromissos manuais, e isso resolve 90% do caso.

## O cálculo, passo a passo

```
saldo[dia 0] = caixa atual do escopo

para cada dia d de 1 até 365:
    saldo[d] = saldo[d-1]
             + receitas certas de d
             + receitas previstas de d
             - compromissos certos de d          (parcelas, faturas, fixos)
             - recorrentes previstos de d
             - gasto_variavel_diario(d)

gasto_variavel_diario(d) = soma, por categoria,
    ( mediana_mensal(categoria) / dias_do_mes(d) )
```

O gasto variável é espalhado uniformemente pelos dias do mês. É simplificação
deliberada: o objetivo é o formato da curva e o **piso**, não prever o dia exato.

## Métricas que saem da curva

| Métrica | Definição |
|---|---|
| **Saldo mínimo projetado** | Menor valor da curva no horizonte, e a data em que ocorre. É o número que realmente importa — o momento de aperto. |
| **Saldo livre do mês** | Caixa − compromissos certos até o fim do mês − reserva mínima (RN-083). É "quanto eu posso gastar hoje sem quebrar nada". |
| **Meses no vermelho** | Quantidade de meses do horizonte em que a curva fica abaixo da reserva mínima. |
| **Taxa de poupança projetada** | Média das taxas mensais projetadas (RN-090). |
| **Data de atingimento da meta** | Quando a reserva alcança o alvo, mantido o aporte previsto. |

## O simulador

### Entrada
Valor · data · parcelas · categoria · forma de pagamento (conta ou cartão) · escopo
(meu ou da casa).

### Tratamento
- **À vista no débito** → um evento na data.
- **Cartão** → aplica o ciclo do cartão (fluxo 6 do doc 05): a despesa entra na data
  da compra, mas o caixa só sente no vencimento da fatura correspondente (RN-088).
- **Parcelado em N** → N eventos, um por ciclo de fatura.
- **Compartilhado** → o evento entra na projeção pessoal já rateado pela cota
  (RN-084); na visão da casa, entra cheio.

### Saída — o que a tela mostra

```
Compra: Sofá, R$ 4.800 em 10x no cartão

┌─ Este mês ───────────────────────────────────────────┐
│ Saldo livre hoje        R$ 3.240  →  R$ 3.240        │  (nada muda: 1ª parcela só em nov)
│ Taxa de poupança         22%      →  22%             │
└──────────────────────────────────────────────────────┘

┌─ Próximos 12 meses ──────────────────────────────────┐
│ Saldo mínimo projetado  R$ 2.100  →  R$ 1.180        │
│ ...ocorre em            12/mar    →  12/mar          │
│ Meses abaixo da reserva      0    →  2               │
│ Meta de reserva atingida   ago/27 →  dez/27  (+4 meses)│
└──────────────────────────────────────────────────────┘

🟡 Dá, mas aperta. Março e abril ficam abaixo da sua reserva
   mínima de R$ 2.000. Com 6x em vez de 10x, o mínimo cai para
   R$ 900 e piora — com entrada de R$ 1.000, nenhum mês fura.
```

### O veredito (RN-086)

- 🟢 **Verde** — nenhum mês abaixo da reserva mínima e a meta de poupança do mês se
  mantém.
- 🟡 **Amarelo** — a meta de poupança do mês é comprometida, mas a reserva mínima
  aguenta em todos os meses.
- 🔴 **Vermelho** — algum mês fica abaixo da reserva mínima ou negativo.

### Sugestões automáticas

Quando o veredito não é verde, o motor busca a alternativa mais próxima que vira o
veredito, testando em ordem: aumentar o número de parcelas, dar entrada, adiar a
compra em 1/2/3 meses. Mostra só a primeira que funciona, com o número exato. Uma
sugestão concreta vale mais do que um aviso genérico.

## Desempenho

365 dias × ~20 categorias é cálculo trivial: roda em milissegundos em memória. A
única coisa que custa é montar o `estado` — e isso é uma consulta agregada que pode
ser cacheada por escopo e invalidada a cada sync. Meta: resposta do simulador em menos
de 1 segundo, incluindo a ida ao servidor.

## O que este motor não é

Não é previsão estatística sofisticada, e não deve fingir ser. Ele é **aritmética
honesta sobre compromissos conhecidos**, mais uma estimativa declaradamente grosseira
para o resto. A interface tem que deixar isso claro, senão o usuário confia demais num
número que é chute. É por isso que as três faixas de confiança aparecem visualmente
separadas — e não somadas numa linha única e falsamente precisa.
