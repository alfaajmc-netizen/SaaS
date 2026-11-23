import Link from 'next/link'
import { ArrowLeft, CalendarDays, ShieldCheck } from 'lucide-react'

const updatedAt = '23 de novembro de 2026'

const policies = {
  'politica-de-reembolsos': {
    title: 'Política de reembolsos',
    description: 'Saiba como pedir ajuda sobre cancelamentos, devoluções e reembolsos de compras ou serviços encontrados no UniBook.',
    intro: 'Queremos que cada pedido seja claro e justo. Como o UniBook liga clientes a vendedores independentes, o processo depende de quem forneceu o produto ou serviço e de como o pagamento foi realizado.',
    sections: [
      { title: 'Compras e serviços de vendedores', paragraphs: ['O vendedor é responsável pelos produtos, serviços, preços, disponibilidade, entregas, cancelamentos e condições de devolução que publica. Para pedir cancelamento, troca ou reembolso, contacte primeiro o vendedor através dos contactos apresentados no respetivo catálogo.', 'Explique o número ou os detalhes do pedido, a data e o motivo do pedido. Guarde a confirmação da compra e as conversas relacionadas. Os pedidos serão avaliados de acordo com as condições anunciadas pelo vendedor e a legislação aplicável.'] },
      { title: 'Pagamentos processados online', paragraphs: ['Quando o pagamento for processado por um prestador de pagamentos, a conclusão do reembolso pode depender das regras e dos prazos desse prestador e do banco emissor. O UniBook não garante um prazo de crédito específico.', 'Não envie dados completos do cartão, palavra-passe ou códigos de segurança por mensagem.'] },
      { title: 'Subscrições do UniBook', paragraphs: ['As subscrições de ferramentas para vendedores são independentes das compras feitas aos vendedores. Para esclarecer uma cobrança ou solicitar a análise de um reembolso de subscrição, utilize os canais de suporte disponibilizados na plataforma ou na comunicação da cobrança.'] },
      { title: 'Quando contactar o UniBook', paragraphs: ['Se não conseguir contactar o vendedor ou precisar de reportar um problema na plataforma, use os canais de suporte disponibilizados no UniBook. Inclua apenas os dados necessários para localizar o pedido.'] },
    ],
  },
  'termos-de-uso': {
    title: 'Termos de uso',
    description: 'Condições de utilização do UniBook por clientes e vendedores.',
    intro: 'Estes termos explicam as regras para utilizar o UniBook, uma plataforma que permite descobrir catálogos e contactar vendedores, e oferece ferramentas de gestão aos negócios registados.',
    sections: [
      { title: 'O papel do UniBook', paragraphs: ['O UniBook disponibiliza tecnologia para apresentar catálogos e facilitar pedidos, marcações e comunicação. Salvo indicação expressa em contrário, os vendedores são independentes e não são empregados, representantes ou agentes do UniBook.', 'Cada vendedor é responsável pela exatidão do catálogo, pela qualidade e disponibilidade dos produtos e serviços, pelo cumprimento dos pedidos, pelos preços, garantias e comunicações com os clientes.'] },
      { title: 'Utilização responsável', paragraphs: ['Utilize a plataforma de forma lícita e respeitosa. Não publique conteúdo enganoso, ilegal, abusivo ou que viole direitos de terceiros; não tente aceder a contas ou dados sem autorização; e não interfira com o funcionamento ou a segurança da plataforma.', 'Os vendedores devem manter informações comerciais corretas, tratar os dados dos clientes apenas para fins legítimos relacionados com os pedidos e cumprir as regras aplicáveis ao seu negócio.'] },
      { title: 'Contas e medidas de segurança', paragraphs: ['Mantenha as credenciais da sua conta confidenciais e informe o UniBook através dos canais de suporte se suspeitar de acesso não autorizado. O titular da conta é responsável pelas atividades realizadas através dela, salvo quando a lei determinar o contrário.', 'Em caso de violação destes termos ou de risco para utilizadores, o UniBook pode limitar ou suspender o acesso. Sempre que adequado, comunicará o motivo e permitirá que o vendedor esclareça ou corrija a situação antes de medidas permanentes.'] },
      { title: 'Pedidos, pagamentos e reembolsos', paragraphs: ['A contratação de produtos ou serviços é feita entre o cliente e o vendedor, que define as condições aplicáveis. Consulte a Política de reembolsos e as informações do catálogo antes de concluir um pedido.', 'As funcionalidades e os planos para vendedores podem ser alterados. As condições específicas de uma subscrição são apresentadas no momento da contratação.'] },
      { title: 'Alterações e contacto', paragraphs: ['Podemos atualizar estes termos para refletir alterações legais ou da plataforma. A versão publicada nesta página é a aplicável a partir da data indicada. Se tiver dúvidas, utilize os canais de suporte disponibilizados no UniBook.'] },
    ],
  },
  'politica-de-privacidade': {
    title: 'Política de privacidade',
    description: 'Como o UniBook utiliza e protege os dados pessoais de clientes e vendedores.',
    intro: 'Esta política descreve, em linguagem simples, os dados tratados quando visita catálogos públicos, faz um pedido ou utiliza uma conta UniBook.',
    sections: [
      { title: 'Dados que podemos tratar', paragraphs: ['Consoante a utilização, podemos tratar dados de conta e negócio (como nome, email, palavra-passe protegida e contactos comerciais), dados fornecidos para um pedido ou marcação (como nome, contacto, serviço escolhido e horário), e informações técnicas necessárias para proteger e operar a plataforma.', 'Os catálogos e dados comerciais que o vendedor decide publicar podem ser vistos por qualquer pessoa. Evite incluir neles dados pessoais que não devam ser públicos.'] },
      { title: 'Como utilizamos os dados', paragraphs: ['Utilizamos os dados para criar e proteger contas, apresentar catálogos, encaminhar pedidos ao vendedor relevante, disponibilizar funcionalidades, responder a pedidos de suporte e cumprir obrigações legais.', 'Não utilize dados de clientes recebidos através do UniBook para finalidades incompatíveis com o pedido, nem os partilhe com terceiros sem uma base legítima.'] },
      { title: 'Partilha e prestadores de serviço', paragraphs: ['Os dados necessários de um pedido são disponibilizados ao vendedor a quem o pedido se destina, para que possa responder e prestar o serviço. Quando aplicável, dados estritamente necessários podem ser tratados por prestadores de alojamento, autenticação ou processamento de pagamentos que suportam a plataforma.', 'Não vendemos dados pessoais. Podemos divulgar informações quando exigido por lei ou necessário para proteger utilizadores e a segurança do serviço.'] },
      { title: 'Conservação e segurança', paragraphs: ['Conservamos os dados apenas durante o período necessário às finalidades descritas, à gestão da conta e ao cumprimento de obrigações legais. Aplicamos medidas técnicas e organizativas razoáveis para proteger os dados, embora nenhum serviço online possa garantir segurança absoluta.', 'A palavra-passe não é apresentada em texto simples. Nunca partilhe a sua palavra-passe ou códigos de autenticação com terceiros.'] },
      { title: 'Os seus direitos e pedidos', paragraphs: ['Pode solicitar acesso, correção ou eliminação dos seus dados, bem como colocar questões sobre a sua utilização, através dos canais de suporte disponibilizados no UniBook. Alguns dados poderão ter de ser conservados quando a lei o exigir ou para resolver questões pendentes.', 'Esta política pode ser atualizada para refletir mudanças no serviço ou na legislação. A data da versão atual está indicada acima.'] },
    ],
  },
}

export function generateStaticParams() {
  return Object.keys(policies).map(tipo => ({ tipo }))
}

export async function generateMetadata({ params }) {
  const { tipo } = await params
  const policy = policies[tipo]
  if (!policy) return { title: 'Políticas | UniBook' }
  return { title: `${policy.title} | UniBook`, description: policy.description }
}

export default async function PolicyPage({ params }) {
  const { tipo } = await params
  const policy = policies[tipo]
  if (!policy) return <main className="legal-page"><div className="legal-container"><h1>Página não encontrada</h1><Link href="/">Voltar ao marketplace</Link></div></main>

  return (
    <main className="legal-page">
      <div className="legal-container">
        <Link className="legal-back" href="/"><ArrowLeft aria-hidden="true" /> Voltar ao UniBook</Link>
        <header className="legal-header">
          <span className="legal-icon"><ShieldCheck aria-hidden="true" /></span>
          <p className="legal-kicker"><CalendarDays aria-hidden="true" /> Informação da plataforma</p>
          <h1>{policy.title}</h1>
          <p className="legal-intro">{policy.intro}</p>
          <p className="legal-updated">Última atualização: {updatedAt}</p>
        </header>
        <article className="legal-content">
          {policy.sections.map(section => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            </section>
          ))}
        </article>
        <nav className="legal-related" aria-label="Outras políticas">
          <span>Outras informações</span>
          {Object.entries(policies).filter(([slug]) => slug !== tipo).map(([slug, item]) => <Link key={slug} href={`/politicas/${slug}`}>{item.title}</Link>)}
        </nav>
        <footer className="legal-footer"><Link href="/">UniBook</Link><span>Catálogos públicos para clientes</span></footer>
      </div>
    </main>
  )
}
