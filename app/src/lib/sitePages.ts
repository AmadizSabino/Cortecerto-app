/**
 * The public site's own pages besides the home and the sector pages (Stage 2 of the site study,
 * December 2026): one page per thing owners search for, the price, and who we are.
 * Rendered by pages/SitePage.tsx and pre-rendered for search engines (prerender.tsx, worker/meta.ts).
 * Every claim here must be true of the app today: no invented numbers, testimonials or features.
 */

export type SitePageId = 'marcacoes-online' | 'sinal-mbway' | 'lembretes-whatsapp' | 'redes-sociais' | 'preco' | 'quem-somos'

export interface SiteBlock {
  title: string
  text?: string[]
  /** Short lines with a tick. */
  points?: string[]
  /** Numbered steps. */
  steps?: string[]
}

export interface SitePage {
  id: SitePageId
  /** Menu label. */
  label: string
  meta: { title: string; description: string }
  kicker: string
  h1: string
  lead: string
  blocks: SiteBlock[]
  faq: [string, string][]
  final: string
}

/** The competitors named on the price page, with the page each fact comes from. Checked December 2026. */
export const COMPETITORS: { name: string; perPerson: string; commission: string; reminders: string; source: string }[] = [
  { name: 'Fresha', perPerson: 'Sim: paga por cada profissional com agenda', commission: 'Sim, sobre a primeira visita de clientes novos vindos do marketplace', reminders: 'Mensagens da plataforma, com limite mensal', source: 'https://www.fresha.com/pricing' },
  { name: 'Booksy', perPerson: 'Sim: valor por cada profissional a mais', commission: 'Só com o extra Boost', reminders: 'Mensagens da plataforma', source: 'https://biz.booksy.com/es-es/precios' },
  { name: 'Treatwell', perPerson: 'Mensalidade conforme o plano', commission: 'Sim, sobre clientes novos', reminders: 'Mensagens da plataforma', source: 'https://www.treatwell.es/partners/funcionalidades/pagos-y-caja/' },
]

export const SITE_PAGES: SitePage[] = [
  {
    id: 'marcacoes-online', label: 'Marcações online',
    meta: { title: 'Marcações online para salões e clínicas · CorteCerto', description: 'Uma página de marcações para o seu salão: os clientes marcam a qualquer hora, sem instalar nada, e a marcação entra na sua agenda. 30 dias grátis.' },
    kicker: 'Marcações online',
    h1: 'Os clientes marcam sozinhos. A qualquer hora.',
    lead: 'O seu espaço ganha uma página de marcações com o seu nome, os seus serviços e os seus preços. O cliente escolhe o serviço, quem o atende, o dia e a hora. A marcação entra na sua agenda e o telemóvel avisa.',
    blocks: [
      { title: 'Como funciona para o cliente', steps: ['Abre o link na bio do Instagram, no Google ou no QR do balcão.', 'Escolhe o serviço, o profissional e uma hora livre.', 'Deixa o nome e o telemóvel. Não cria conta nem instala nada.', 'Recebe a confirmação e um link para mudar ou cancelar dentro das suas regras.'] },
      { title: 'E para si', points: ['A marcação aparece na agenda do dia e da semana, por profissional', 'Aviso no telemóvel a cada marcação nova', 'Horários, pausas, folgas e férias de cada pessoa', 'Preços e durações diferentes por profissional', 'Marcações ao domicílio, com zonas e taxa de deslocação', 'Pedidos para horas ocupadas, que aceita ou propõe outra hora'] },
      { title: 'Menos telefone, menos mensagens', text: ['Quem marca às onze da noite já não espera pela sua resposta de manhã. E quem quer mudar a hora faz isso no link que recebeu, sem lhe ligar a meio de um corte.'] },
    ],
    faq: [
      ['O cliente tem de instalar alguma app?', 'Não. A página abre no navegador do telemóvel, a partir de um link ou de um QR. Não é preciso criar conta.'],
      ['Posso aprovar as marcações antes de ficarem confirmadas?', 'Pode. Se pedir sinal, a marcação fica por confirmar até receber o MB WAY; noutros casos confirma com um toque.'],
      ['E as marcações por telefone ou ao balcão?', 'Regista-as na mesma agenda, em segundos. Ficam todas no mesmo sítio.'],
    ],
    final: 'Partilhe o seu link ainda hoje.',
  },
  {
    id: 'sinal-mbway', label: 'Sinal por MB WAY',
    meta: { title: 'Sinal por MB WAY nas marcações · CorteCerto', description: 'Peça um sinal por MB WAY quando o cliente marca online. O dinheiro vai direto para o seu número, sem comissões. Menos faltas, 30 dias grátis.' },
    kicker: 'Sinal por MB WAY',
    h1: 'Menos faltas, com um sinal no seu MB WAY.',
    lead: 'Escolha um valor de sinal. Quem marca online vê o valor e o seu número MB WAY e paga logo. O dinheiro vai direto para si: a CorteCerto nunca toca nele e não cobra comissão.',
    blocks: [
      { title: 'Como se configura', steps: ['Em Definições, escreva o valor do sinal e o seu número MB WAY.', 'O cliente vê o valor e o número quando marca.', 'Quando o MB WAY chega, toca em "marcar como recebido" e a marcação fica confirmada.'] },
      { title: 'Porque resulta', text: ['Um cliente que já pagou alguma coisa avisa quando não pode vir. Um sinal pequeno, de 5 € por exemplo, chega para mudar o hábito.', 'No topo do dia vê quantos sinais ainda estão por confirmar.'] },
      { title: 'O dinheiro é seu', points: ['Vai do MB WAY do cliente para o seu, sem intermediários', 'Sem comissão por marcação nem por cliente novo', 'As regras do salão aparecem ao cliente antes de pagar'] },
    ],
    faq: [
      ['A CorteCerto recebe o dinheiro do sinal?', 'Não. O cliente paga diretamente para o número MB WAY do salão. A CorteCerto não guarda nem movimenta dinheiro dos clientes.'],
      ['Sou obrigado a pedir sinal?', 'Não. O valor 0 desliga o sinal. Pode pedir só a quem marca online.'],
      ['E se o cliente faltar?', 'A marcação fica registada como falta e o histórico do cliente mostra-o. O que faz ao sinal é decisão do salão, de acordo com as suas regras, que o cliente vê antes de marcar.'],
    ],
    final: 'Experimente o sinal no seu salão.',
  },
  {
    id: 'lembretes-whatsapp', label: 'Lembretes por WhatsApp',
    meta: { title: 'Lembretes de marcações por WhatsApp · CorteCerto', description: 'Lembretes da véspera enviados do WhatsApp do seu salão, já escritos, sem custo por mensagem. O cliente responde, e as faltas descem. 30 dias grátis.' },
    kicker: 'Lembretes por WhatsApp',
    h1: 'O lembrete sai do seu WhatsApp. Por isso o cliente responde.',
    lead: 'Ao fim do dia, a CorteCerto prepara os lembretes de amanhã, já escritos com a hora, o serviço e o sinal em falta. Envia cada um do WhatsApp do salão com um toque. Não há custo por mensagem.',
    blocks: [
      { title: 'Dois minutos ao fim do dia', steps: ['Abra os lembretes: vê quem marcou para amanhã e quem ainda não foi avisado.', 'Toque em WhatsApp: a mensagem abre já escrita, só tem de enviar.', 'Se o cliente responder que não pode vir, cancele e ofereça a vaga a quem está à espera.'] },
      { title: 'Porque é do seu número', text: ['Os clientes conhecem o número do salão e respondem a ele. Uma mensagem de um número desconhecido ou de uma app que não usam é ignorada.', 'Como as mensagens saem do seu WhatsApp, não pagam nada a ninguém.'] },
      { title: 'Outras mensagens prontas', points: ['Confirmação da marcação, com o link para mudar ou cancelar', 'A vaga que ficou livre, para os clientes que aceitaram mensagens', 'Convite a voltar para quem não aparece há algum tempo', 'Parabéns no dia de anos'] },
    ],
    faq: [
      ['As mensagens são automáticas?', 'São preparadas automaticamente e enviadas por si, com um toque cada. Assim saem do número do salão e o cliente responde.'],
      ['As mensagens têm custo?', 'Não. Saem do WhatsApp do próprio salão. A CorteCerto não cobra nada por mensagem.'],
      ['E os clientes que não querem mensagens?', 'O lembrete da marcação faz parte do serviço. As novidades e promoções só vão para quem aceitou recebê-las quando marcou.'],
    ],
    final: 'Menos faltas a partir de amanhã.',
  },
  {
    id: 'redes-sociais', label: 'Posts e IA',
    meta: { title: 'O post da semana e IA para salões · CorteCerto', description: 'A CorteCerto vê as horas calmas da sua agenda e prepara a promoção, o texto e a imagem com a sua marca para o Instagram e o Estado do WhatsApp.' },
    kicker: 'Posts, promoções e IA',
    h1: 'O seu post da semana, feito em segundos.',
    lead: 'A CorteCerto olha para a sua agenda, vê as horas mais calmas e as datas especiais, e prepara a promoção certa: o texto e a imagem com o seu logótipo e as suas fotos, prontos a publicar.',
    blocks: [
      { title: 'Da hora vazia ao post', steps: ['Em "Esta semana" vê as horas calmas e as datas que se aproximam.', 'Toque em "Criar esta promoção" e escolha os serviços, os dias e as horas.', 'A app escreve o texto e faz a imagem com a sua marca.', 'Copie e publique no Instagram, no Facebook ou no Estado do WhatsApp.'] },
      { title: 'Inteligência artificial incluída', points: ['Antes e depois a partir de uma selfie: cabelo, barba, unhas e sobrancelhas', 'Respostas às avaliações do Google no tom do salão', 'Relatório da semana: três números e uma ação', 'Um assistente que responde a perguntas sobre o seu negócio'] },
      { title: 'Os dados dos clientes ficam protegidos', text: ['Os telemóveis e emails dos clientes nunca são enviados à IA, e os nomes são trocados por códigos. Os valores em euros só aparecem ao dono.'] },
    ],
    faq: [
      ['Tenho de saber de redes sociais?', 'Não. A app sugere a promoção, escreve o texto e faz a imagem. Só tem de publicar.'],
      ['A IA tem custo extra?', 'Não. As ferramentas de IA estão incluídas no preço.'],
      ['O antes e depois funciona para clínicas?', 'Não. Nas clínicas de quiropraxia, osteopatia e fisioterapia a app não usa fotografias nem notas clínicas.'],
    ],
    final: 'Encha as horas calmas desta semana.',
  },
  {
    id: 'preco', label: 'Preço',
    meta: { title: 'Preço da CorteCerto: 19,90 € por mês, toda a equipa', description: 'Um preço para toda a equipa: 19,90 € + IVA por mês, sem comissões e sem custo por mensagem. 30 dias grátis, sem cartão. Compare com Fresha, Booksy e Treatwell.' },
    kicker: 'Preço',
    h1: 'Um preço para toda a equipa. Zero comissões.',
    lead: '19,90 € + IVA por mês, com tudo incluído e sem limites de marcações, clientes ou profissionais. Os clientes e o dinheiro ficam no seu salão.',
    blocks: [
      { title: 'Tudo incluído', points: ['Página de marcações, agenda e lembretes por WhatsApp', 'Sinal por MB WAY, fila de espera e estatísticas', 'Promoções, posts da semana e as ferramentas de IA', 'Vales, packs de sessões e clube de clientes', 'Ajuda em português, por pessoas'] },
      { title: 'Cada salão a mais na mesma conta', text: ['9,90 € + IVA por mês, com a mesma conta e a mesma equipa.'] },
      { title: 'Garantia', text: ['Se no primeiro mês pago a sua página não receber pelo menos 10 marcações online feitas pelos clientes, o segundo mês é grátis.'] },
      { title: 'Ao fim dos 30 dias grátis', steps: ['Avisamos antes de acabar. Nada é cobrado sozinho, porque não pedimos cartão.', 'Para continuar, paga por MB WAY ou transferência e recebe a fatura no painel.', 'Se não pagar, o painel fica só de leitura durante 30 dias e depois em pausa. Os dados continuam seus e pode exportá-los.'] },
    ],
    faq: [
      ['Há fidelização?', 'Não. Paga mês a mês e cancela quando quiser, levando os seus dados.'],
      ['O preço sobe se contratar mais pessoas?', 'Não. O preço é por salão, não por profissional.'],
      ['Cobram comissão por clientes novos?', 'Não. A CorteCerto não cobra comissão por marcação nem por cliente.'],
    ],
    final: 'Experimente 30 dias sem pagar nada.',
  },
  {
    id: 'quem-somos', label: 'Quem somos',
    meta: { title: 'Quem somos: a CorteCerto, feita em Portugal', description: 'A CorteCerto nasceu em Azeitão, ao ver um barbeiro passar o dia a responder a mensagens. É feita em Portugal pela Amadiz Sabino Consulting, com os salões.' },
    kicker: 'Quem somos',
    h1: 'Feita em Azeitão, com os salões.',
    lead: 'A CorteCerto começou numa barbearia, com um telemóvel que não parava de tocar. Hoje é uma app portuguesa para quem trabalha com as mãos e com hora marcada.',
    blocks: [
      { title: 'Como começou', text: ['Um amigo barbeiro, em Azeitão, passava o dia a responder a mensagens entre dois cortes e a noite a remarcar clientes. As plataformas que existiam cobravam por cada pessoa da equipa e ficavam com uma parte dos clientes novos.', 'Fizemos o contrário: um preço para toda a equipa, os clientes são do salão, o dinheiro vai direto para o salão, e quem responde é uma pessoa.'] },
      { title: 'No que acreditamos', points: ['Os clientes são seus. Exporta-os quando quiser.', 'O dinheiro dos clientes nunca passa por nós.', 'Uma app deve poupar tempo, não pedir mais tempo.', 'Português de Portugal, com MB WAY e WhatsApp, como os seus clientes usam.', 'Sem fidelização nem letras pequenas.'] },
      { title: 'Construída com os salões', text: ['Cada funcionalidade nova nasce de um pedido de um salão: a fila de espera, os sinais, os lembretes da véspera, os posts da semana. Diga-nos o que falta e veja a sua ideia chegar à app.'] },
      { title: 'Para onde vamos', text: ['Queremos que cada barbearia, cabeleireiro, espaço de unhas, estética ou clínica pequena em Portugal tenha as ferramentas que só as grandes cadeias tinham, por um preço que faça sentido para um negócio de uma ou duas pessoas.'] },
      { title: 'Quem está por trás', text: ['A CorteCerto é desenvolvida pela Amadiz Sabino Consulting, Lda. (NIPC 510900801), em Setúbal. O Francisco, fundador, responde pessoalmente aos salões, em português.'] },
    ],
    faq: [
      ['Onde ficam os dados?', 'Na União Europeia (Frankfurt), de acordo com o RGPD. Pode exportá-los a qualquer momento.'],
      ['Posso falar com alguém antes de experimentar?', 'Pode. Peça uma demonstração ou uma chamada e respondemos em 24 horas úteis.'],
    ],
    final: 'Junte-se aos primeiros salões.',
  },
]

export const SITE_PAGE_IDS = SITE_PAGES.map(p => p.id)
export const sitePageById = (id: string) => SITE_PAGES.find(p => p.id === id)
