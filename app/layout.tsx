import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Cofre',
  description: 'Controle financeiro a partir de extratos importados',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  )
}
