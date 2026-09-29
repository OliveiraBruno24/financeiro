'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { signOut, useSession } from 'next-auth/react'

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

/** Menu lateral recolhível, com Sair (logout) e o nome de quem está logado. */
export default function MenuLateral() {
  const caminho = usePathname()
  const { data: sessao } = useSession()
  const [recolhido, setRecolhido] = useState(false)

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

  if (caminho === '/entrar') return null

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

      <div className="menu-rodape">
        <span
          className="menu-item menu-item-futuro"
          title={sessao?.user?.email ?? ''}
          aria-disabled="true"
        >
          <I d="M8 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM3 14c0-2.2 2.2-3.5 5-3.5s5 1.3 5 3.5" />
          {!recolhido && <span>{sessao?.user?.name ?? 'Perfil'}</span>}
        </span>
        <button
          type="button"
          className="menu-item menu-item-botao"
          onClick={() => signOut({ callbackUrl: '/entrar' })}
        >
          <I d="M10 11l3-3-3-3M13 8H6M8 2H3v12h5" />
          {!recolhido && <span>Sair</span>}
        </button>
      </div>
    </aside>
  )
}
