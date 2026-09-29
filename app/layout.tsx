import type { Metadata } from 'next'
import MenuLateral from '@/components/MenuLateral'
import ProvedorSessao from '@/components/ProvedorSessao'
import './globals.css'

export const metadata: Metadata = {
  title: 'Cofre',
  description: 'Controle financeiro a partir de extratos importados',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <ProvedorSessao>
          <div className="app">
            <MenuLateral />
            <div className="conteudo">{children}</div>
          </div>
        </ProvedorSessao>
      </body>
    </html>
  )
}
