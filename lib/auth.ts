import NextAuth from 'next-auth'
import Google from 'next-auth/providers/google'

/**
 * Fase 1 (D1): login único por allowlist de e-mail, não multiusuário de
 * verdade — qualquer conta Google autentica, mas só quem está em
 * AUTH_ALLOWED_EMAILS passa do signIn.
 */
const emailsPermitidos = (process.env.AUTH_ALLOWED_EMAILS ?? '')
  .split(',')
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean)

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  pages: {
    signIn: '/entrar',
  },
  // Confia no Host da requisição pra funcionar tanto por localhost/IP da rede
  // local quanto pelo túnel do Cloudflare (hostname muda a cada sessão de túnel).
  trustHost: true,
  callbacks: {
    async signIn({ user }) {
      return !!user.email && emailsPermitidos.includes(user.email.toLowerCase())
    },
  },
})
