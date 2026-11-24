import { CalendarDays, CheckCircle2, ShieldCheck } from 'lucide-react'

export default function AuthShell({ accent, kicker, headline, description, children }) {
  return (
    <main className="auth-screen" style={{ '--ac': accent }}>
      <div className="auth-layout">
        <aside className="auth-visual">
          <a className="auth-brand" href="/" aria-label="UniBook — página inicial">
            <span className="auth-brand-mark"><CalendarDays aria-hidden="true" /></span>
            <span>UniBook</span>
          </a>
          <div className="auth-visual-copy">
            <span className="auth-eyebrow">{kicker}</span>
            <h1>{headline}</h1>
            <p>{description}</p>
            <ul className="auth-benefits">
              <li><CheckCircle2 aria-hidden="true" /> Agenda e pedidos num só lugar</li>
              <li><CheckCircle2 aria-hidden="true" /> Uma página pública para os clientes</li>
              <li><CheckCircle2 aria-hidden="true" /> Acesso seguro em qualquer dispositivo</li>
            </ul>
          </div>
          <div className="auth-visual-foot"><ShieldCheck aria-hidden="true" /> Os teus dados ficam protegidos</div>
        </aside>
        <section className="auth-content" aria-label="Acesso à conta">
          <div className="auth-content-inner">{children}</div>
          <footer className="auth-legal-links">
            <nav aria-label="Políticas da plataforma">
              <a href="/politicas/termos-de-uso">Termos de uso</a>
              <a href="/politicas/politica-de-privacidade">Privacidade</a>
              <a href="/politicas/politica-de-reembolsos">Reembolsos</a>
            </nav>
          </footer>
        </section>
      </div>
    </main>
  )
}
