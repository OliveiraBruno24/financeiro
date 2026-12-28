import type { Metadata } from 'next'
import BoasVindas from '@/components/BoasVindas'
import MenuLateral from '@/components/MenuLateral'
import './globals.css'

export const metadata: Metadata = {
  title: 'Cofre',
  description: 'Controle financeiro a partir de extratos importados',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="app">
          <MenuLateral />
          <div className="conteudo">{children}</div>
        </div>
        <BoasVindas />
      </body>
    </html>
  )
}
