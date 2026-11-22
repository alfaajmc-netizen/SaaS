'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import AuthShell from '../../components/auth-shell'
import { authClient } from '../../lib/auth-client'

export default function Login() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')

    try {
      const result = await authClient.signIn.email({ email: email.trim(), password })
      if (result.error) throw new Error('Email ou palavra-passe incorretos.')
      router.replace('/dashboard')
      router.refresh()
    } catch {
      setError('Não foi possível entrar. Confirme os dados e tente novamente.')
      setBusy(false)
    }
  }

  return (
    <AuthShell
      accent="#a67c00"
      kicker="Bem-vindo de volta"
      headline="O teu negócio, em boas mãos."
      description="Entra para organizar a agenda, acompanhar os pedidos e cuidar dos teus clientes."
    >
      <div className="auth-form-heading">
        <span className="auth-eyebrow">A tua área de gestão</span>
        <h2>Entrar na conta</h2>
        <p>Usa o email e a palavra-passe da tua conta UniBook.</p>
      </div>
      <form className="auth-form" onSubmit={submit}>
        <div className="auth-field">
          <label htmlFor="login-email">Email</label>
          <div className="auth-input-wrap">
            <Mail aria-hidden="true" />
            <input id="login-email" type="email" autoComplete="email" inputMode="email" placeholder="nome@exemplo.com" value={email} onChange={event => setEmail(event.target.value)} required />
          </div>
        </div>
        <div className="auth-field">
          <div className="auth-label-row"><label htmlFor="login-password">Palavra-passe</label></div>
          <div className="auth-input-wrap">
            <LockKeyhole aria-hidden="true" />
            <input id="login-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="A tua palavra-passe" value={password} onChange={event => setPassword(event.target.value)} required />
            <button className="auth-visibility" type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}>
              {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </button>
          </div>
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={busy}>
          {busy ? 'A entrar…' : 'Entrar'} {!busy && <ArrowRight aria-hidden="true" />}
        </button>
      </form>
      <p className="auth-switch">Ainda não tens conta? <a href="/signup">Criar conta grátis</a></p>
      <a className="auth-back" href="/">Voltar à página inicial</a>
    </AuthShell>
  )
}
