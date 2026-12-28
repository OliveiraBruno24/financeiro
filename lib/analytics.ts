'use client'

import posthog from 'posthog-js'

/**
 * Medição de uso com o PostHog, para o estudo de produto do grupo.
 *
 * O que vai: em que tela a pessoa está, onde ela clica (sem o texto do botão),
 * quanto tempo fica e o banco que ela pede em "Quero este banco".
 * O que nunca vai: valores, descrições de lançamentos, saldos, nomes de
 * categoria ou qualquer texto da tela. Tudo isso fica só no computador.
 */

// Chave pública do projeto no PostHog. Chaves phc_ são feitas para ir dentro
// do app, então ela vem embutida no instalador e ninguém precisa configurar.
const CHAVE_PADRAO = 'phc_v5q4kfQE6wL9EvCD4pAuhqj8R5MeX3iyPmeL8gZrMT3m'
const CHAVE_LOCAL = process.env.NEXT_PUBLIC_POSTHOG_KEY
const HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com'
const VERSAO = process.env.NEXT_PUBLIC_COFRE_VERSAO || 'dev'

// No instalador (build de produção) a medição liga sozinha. No `npm run dev`
// ela só liga se houver NEXT_PUBLIC_POSTHOG_KEY no .env.local, para o uso do
// dia a dia de quem desenvolve não se misturar com o do grupo.
const PRODUCAO = process.env.NODE_ENV === 'production'
const CHAVE = CHAVE_LOCAL || (PRODUCAO ? CHAVE_PADRAO : '')

/** Id aleatório desta instalação, guardado só neste computador. */
const CHAVE_INSTALACAO = 'cofre:instalacao'

let iniciado = false

export function iniciarAnalytics() {
  if (iniciado || !CHAVE || typeof window === 'undefined') return
  iniciado = true

  posthog.init(CHAVE, {
    api_host: HOST,
    persistence: 'localStorage',
    person_profiles: 'identified_only',

    // Telas e cliques. O texto e os atributos dos elementos saem mascarados,
    // porque podem conter valores em R$ ou descrições de lançamentos. O
    // PostHog nunca envia o que é digitado em campos.
    autocapture: true,
    capture_pageview: 'history_change',
    capture_pageleave: true,
    mask_all_text: true,
    mask_all_element_attributes: true,

    // Desligado: gravação de sessão, captura de erros (a mensagem pode trazer
    // dados), mapas de calor, métricas de desempenho, pesquisas, feature flags
    // e scripts extras baixados do PostHog.
    disable_session_recording: true,
    capture_exceptions: false,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    capture_performance: false,
    disable_surveys: true,
    advanced_disable_flags: true,
    disable_external_dependency_loading: true,
  })

  // Toda medição desta versão é do grupo de estudos. Serve para filtrar no
  // PostHog e separar dos usuários de teste marcados como "simulado".
  posthog.register({
    grupo_estudos: true,
    origem: 'grupo_estudos',
    versao_app: VERSAO,
    ambiente: PRODUCAO ? 'app' : 'dev',
  })
}

function idDaInstalacao(): string {
  try {
    const salvo = window.localStorage.getItem(CHAVE_INSTALACAO)
    if (salvo) return salvo
    const novo = `cofre-${crypto.randomUUID()}`
    window.localStorage.setItem(CHAVE_INSTALACAO, novo)
    return novo
  } catch {
    return `cofre-${crypto.randomUUID()}`
  }
}

/**
 * Liga os eventos à pessoa, com o nome que ela digitou como apelido. Se ela
 * trocar o nome, o id continua o mesmo e só o apelido muda no PostHog.
 */
export function identificarPessoa(apelido: string) {
  if (!iniciado) return
  const pessoa = { name: apelido, apelido, grupo_estudos: true }
  posthog.identify(idDaInstalacao(), pessoa)
  posthog.setPersonProperties(pessoa)
}

/** Evento próprio. Propriedades só com texto fixo do app, nunca dado da pessoa. */
export function registrar(evento: string, propriedades?: Record<string, string>) {
  if (!iniciado) return
  posthog.capture(evento, propriedades)
}
