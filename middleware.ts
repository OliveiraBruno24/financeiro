import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'

export default auth((req) => {
  const logado = !!req.auth
  const naPaginaDeLogin = req.nextUrl.pathname === '/entrar'

  if (!logado && !naPaginaDeLogin) {
    return NextResponse.redirect(new URL('/entrar', req.nextUrl.origin))
  }
  if (logado && naPaginaDeLogin) {
    return NextResponse.redirect(new URL('/', req.nextUrl.origin))
  }
})

export const config = {
  matcher: ['/((?!api/auth|_next/static|_next/image|favicon.ico).*)'],
}
