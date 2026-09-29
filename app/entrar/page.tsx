import { signIn } from '@/lib/auth'

export default function Entrar() {
  return (
    <main className="entrar">
      <div className="entrar-cartao">
        <span className="menu-marca">Cofre</span>
        <p className="sub">Entre com sua conta Google pra continuar.</p>
        <form
          action={async () => {
            'use server'
            await signIn('google', { redirectTo: '/' })
          }}
        >
          <button type="submit" className="botao botao-google">
            Entrar com Google
          </button>
        </form>
      </div>
    </main>
  )
}
