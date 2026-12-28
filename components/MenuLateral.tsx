'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { EVENTO_NOME_SALVO, EVENTO_TROCAR_NOME, lerApelido } from '@/lib/apelido'

type Item = { href: string; rotulo: string; icone: React.ReactNode }

const I = ({ d }: { d: string }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <path d={d} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const ITENS: Item[] = [
  { href: '/', rotulo: 'Dashboard', icone: <I d="M3 13V7M8 13V3M13 13v-4" /> },
  { href: '/detalhamento', rotulo: 'Detalhamento', icone: <I d="M2 7l6-5 6 5v7H2z" /> },
  { href: '/despesas', rotulo: 'Despesas', icone: <I d="M2 12l4-4 3 3 5-6M3 14h11" /> },
  { href: '/receitas', rotulo: 'Receitas', icone: <I d="M2 4l4 4 3-3 5 6M3 14h11" /> },
  { href: '/neutros', rotulo: 'Neutros', icone: <I d="M3 6h10M3 10h10" /> },
  { href: '/historico', rotulo: 'Histórico', icone: <I d="M8 4v4l3 2M2 8a6 6 0 1 0 6-6" /> },
  { href: '/categorias', rotulo: 'Categorias', icone: <I d="M2 3h5v5H2zM9 3h5v5H9zM2 9h5v5H2zM9 9h5v5H9z" /> },
  { href: '/importar', rotulo: 'Importar extrato', icone: <I d="M8 11V3m0 0L5 6m3-3l3 3M3 12v2h10v-2" /> },
]

const CHAVE = 'cofre:menu-recolhido'

/** Menu lateral recolhível; a escolha fica guardada em localStorage. */
export default function MenuLateral() {
  const caminho = usePathname()
  const [recolhido, setRecolhido] = useState(false)
  const [apelido, setApelido] = useState<string | null>(null)

  // O nome digitado na primeira abertura aparece no pé do menu; clicar nele
  // abre a troca de nome (components/BoasVindas.tsx).
  useEffect(() => {
    setApelido(lerApelido())
    const atualizar = (e: Event) => setApelido((e as CustomEvent<string>).detail)
    window.addEventListener(EVENTO_NOME_SALVO, atualizar)
    return () => window.removeEventListener(EVENTO_NOME_SALVO, atualizar)
  }, [])

  // Lê a preferência depois da montagem: no servidor não existe localStorage, e
  // divergir do HTML inicial quebraria a hidratação.
  useEffect(() => {
    try {
      setRecolhido(window.localStorage.getItem(CHAVE) === '1')
    } catch {
      /* janela privada, sem persistência: segue aberto */
    }
  }, [])

  function alternar() {
    setRecolhido((atual) => {
      const novo = !atual
      try {
        window.localStorage.setItem(CHAVE, novo ? '1' : '0')
      } catch {
        /* sem persistência, mas a sessão atual respeita a escolha */
      }
      return novo
    })
  }

  return (
    <aside className={recolhido ? 'menu menu-recolhido' : 'menu'}>
      <div className="menu-topo">
        {!recolhido && <span className="menu-marca">Cofre</span>}
        <button
          type="button"
          className="menu-alternar"
          onClick={alternar}
          aria-expanded={!recolhido}
          title={recolhido ? 'Expandir menu' : 'Recolher menu'}
          aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'}
        >
          {recolhido ? '»' : '«'}
        </button>
      </div>

      <nav className="menu-itens" aria-label="Navegação principal">
        {ITENS.map((item) => {
          const ativo = item.href === '/' ? caminho === '/' : caminho.startsWith(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              className={ativo ? 'menu-item menu-item-ativo' : 'menu-item'}
              aria-current={ativo ? 'page' : undefined}
              title={recolhido ? item.rotulo : undefined}
            >
              {item.icone}
              {!recolhido && <span>{item.rotulo}</span>}
            </Link>
          )
        })}
      </nav>

      {apelido && (
        <button
          type="button"
          className="menu-item menu-apelido"
          onClick={() => window.dispatchEvent(new Event(EVENTO_TROCAR_NOME))}
          title={recolhido ? `${apelido}: trocar nome` : 'Trocar nome'}
          aria-label={`${apelido}: trocar nome`}
        >
          <I d="M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2.5 14a5.5 5.5 0 0 1 11 0" />
          {!recolhido && <span>{apelido}</span>}
        </button>
      )}
    </aside>
  )
}
