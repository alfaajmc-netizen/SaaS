import { formatMoney } from './countries'

// Para mudar cores, serviços padrão e estados: edite aqui.
export const N = {
  barbearia:{name:'Barbearia',icon:'✂️',color:'#a67c00',pro:'Barbeiro',status:['Marcado','Concluído','Faltou'],
    svc:[['Corte',3000,30],['Barba',2000,20],['Corte + Barba',4500,50],['Sobrancelha',1000,15]],
    feat:['Agenda por serviço e hora','Lembrete por WhatsApp','Clientes e histórico','Página pública para marcar']},
  clinica:{name:'Clínica',icon:'🩺',color:'#1e6fd9',pro:'Médico',status:['Marcada','Realizada','Faltou'],
    svc:[['Consulta Geral',15000,30],['Dentista',20000,40],['Fisioterapia',18000,45]],
    feat:['Consultas por especialidade','Confirmação por WhatsApp','Pacientes e faltas','Página pública de marcação']},
  hamburgueria:{name:'Hamburgueria',icon:'🍔',color:'#e8431f',pro:'Entregador',status:['Novo','Em preparo','Saiu para entrega','Entregue'],
    svc:[['Hambúrguer Clássico',4500,0],['Duplo',6500,0],['Batata',2000,0],['Bebida',1000,0]],
    feat:['Cardápio digital com pedido','Painel de pedidos em fluxo','Pagamento por dinheiro ou transferência','Aviso de entrega por WhatsApp']},
  ecommerce:{name:'E-commerce',icon:'Loja',color:'#315e4b',pro:'Vendedor',status:['Novo','Em preparação','Saiu para entrega','Entregue'],
    svc:[],
    feat:['Catálogo público de produtos','Pedidos sem cadastro do cliente','Gestão de pedidos no painel','Contacto direto pelo WhatsApp']}}
export const done = n => N[n].status[N[n].status.length > 3 ? 3 : 1]
export const kz = (n, currency = 'AOA', country) => formatMoney(n, currency, country)
export const APP = process.env.NEXT_PUBLIC_APP_NAME || 'UniMarket'
