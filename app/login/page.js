'use client'
import { useState } from 'react'
import { sb } from '../../lib/supabase'
export default function Login() {
  const [e, setE] = useState(''), [p, setP] = useState(''), [err, setErr] = useState('')
  async function go() { const { error } = await sb.auth.signInWithPassword({ email: e, password: p }); error ? setErr('Email ou palavra-passe incorretos.') : (location.href = '/dashboard') }
  return <div className="wrap"><div className="card"><h2>Entrar</h2>
    <label>Email<input value={e} onChange={x => setE(x.target.value)} /></label>
    <label>Palavra-passe<input type="password" value={p} onChange={x => setP(x.target.value)} /></label>
    <div className="er">{err}</div><button style={{ width: '100%' }} onClick={go}>Entrar</button>
    <p><a href="/signup">Criar conta</a></p></div></div>
}
