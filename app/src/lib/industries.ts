import type { SalonType } from './onboarding'

/**
 * One CorteCerto, a page per kind of business (proposal "CorteCerto para cada negócio", 2026-11-28).
 * Every sector page on the site (/barbearias, /unhas, ...) is built from one entry here: words,
 * photo, colours, demo and questions. A new sector is a new entry, no code.
 *
 * Rules for the words: only what the app does today (anything else is "Em breve"), no invented
 * testimonials or numbers, no false scarcity, reminders are one tap from the salon's WhatsApp,
 * prices are always the salon's.
 */

export const INDUSTRY_IDS = ['barbearias', 'cabeleireiros', 'unhas', 'estetica', 'depilacao', 'massagens', 'spa', 'sobrancelhas', 'quiropraxia', 'osteopatia', 'fisioterapia', 'varios-servicos'] as const
export type IndustryId = typeof INDUSTRY_IDS[number]

/** Six colours per sector, checked for AA contrast (white on accent, accent on paper): lib/industries.test.ts. */
export interface Palette { accent: string; accentDark: string; soft: string; paper: string; paper2: string; line: string }

export interface Industry {
  id: IndustryId
  /** Card and menu label, plural: "Barbearias". */
  name: string
  /** Sign-up title: "Crie a sua barbearia". */
  signup: string
  /** Salon type and extra areas the wizard starts with (the salon can change them). */
  type: SalonType | null
  areas: SalonType[]
  /** The word for where the work happens: cadeira, mesa, cabine, sala. */
  place: string
  palette: Palette
  /** Hero: pill, title (second part highlighted), lead. */
  pill: string
  title: [string, string]
  lead: string
  /** The floating "Nova marcação" card on the hero. */
  booking: string
  /** "Conhece isto?": three pains in the owner's own words, then the hook. */
  pains: [string, string, string]
  hook: string
  /** The three things that matter most to this sector. Built features only. */
  features: [string, string, string][]
  /** Reminder demo: the kind picked first. Calculator starting numbers. */
  demo: string
  /** The WhatsApp mock on the hero: salon, client, service. */
  sample: [string, string, string]
  calc: { perWeek: number; avg: number }
  /** Show the hair/nails "Antes e depois" AI examples. */
  styles: boolean
  /** Sector questions, shown before the general ones. */
  faq: [string, string][]
  final: string
  meta: { title: string; description: string }
}

const P = (accent: string, accentDark: string, soft: string, paper: string, paper2: string, line: string): Palette =>
  ({ accent, accentDark, soft, paper, paper2, line })

export const INDUSTRIES: Industry[] = [
  {
    id: 'barbearias', name: 'Barbearias', signup: 'Crie a sua barbearia', type: 'barbearia', areas: [], place: 'cadeira',
    palette: P('#86672c', '#6b5222', '#f1e8d6', '#f7f4ee', '#ece5d8', '#e2d9c8'),
    pill: 'Para barbearias',
    title: ['A cadeira cheia.', 'O telemóvel calado.'],
    lead: 'Os clientes marcam online a qualquer hora, mesmo às 23h, e recebem o lembrete do WhatsApp da barbearia. Amanhã de manhã já tem a agenda feita. Menos mensagens, menos faltas, mais tempo para cortar.',
    booking: 'Corte + barba, amanhã 10:00',
    pains: [
      'Está a meio de um fade e o telemóvel não para de vibrar.',
      'Às 10h faltam dois clientes e a cadeira fica vazia.',
      'Ao sábado entram todos à mesma hora e ninguém sabe quem é o próximo.',
    ],
    hook: 'Marcam enquanto dorme. Os que entram sem marcação leem o QR e veem a sua vez na fila.',
    features: [
      ['queue', 'Marcação e fila lado a lado', 'Quem marcou tem a sua hora. Quem entra sem marcar lê o QR e espera no telemóvel, não à porta.'],
      ['scissors', 'Fichas de estilo', 'O cliente escolhe o fade ou a barba na sua página antes de chegar. Sabe o que vai fazer antes de pegar na máquina.'],
      ['camera', 'Antes e depois com IA', 'Uma foto ao cliente na cadeira e, em segundos, vê o novo visual. Vende a barba que ele não ia fazer.'],
    ],
    sample: ['Barba e Beer', 'Tiago', 'Corte + barba'], demo: 'Barbearia', calc: { perWeek: 4, avg: 14 }, styles: true,
    faq: [
      ['Muitos clientes entram sem marcação. Serve na mesma?', 'Serve. Pode ter marcação e fila de espera ao mesmo tempo: quem entra lê o QR do balcão e vê quantas pessoas tem à frente.'],
      ['Tenho dois barbeiros com horários diferentes.', 'Cada profissional tem o seu horário, folgas e, se quiser, preços próprios. O cliente escolhe com quem quer cortar.'],
    ],
    final: 'A próxima cadeira vazia pode ser a última.',
    meta: { title: 'CorteCerto para barbearias · Marcações online e lembretes por WhatsApp', description: 'Marcações online, fila de espera e lembretes do WhatsApp da barbearia. Fichas de estilo e antes e depois com IA. 30 dias grátis, sem cartão.' },
  },
  {
    id: 'cabeleireiros', name: 'Cabeleireiros', signup: 'Crie o seu cabeleireiro', type: 'cabeleireiro', areas: [], place: 'cadeira',
    palette: P('#4c6853', '#3c5442', '#e2ebe1', '#f7f6f1', '#ebeae1', '#dcdfd3'),
    pill: 'Para cabeleireiros',
    title: ['Cada coloração no seu tempo.', 'Cada cliente na sua cadeira.'],
    lead: 'A agenda sabe quanto demora cada serviço e cada cliente. Uma coloração de duas horas nunca fica em cima de um brushing. Os clientes marcam online e recebem o lembrete do WhatsApp do salão.',
    booking: 'Coloração + brushing, amanhã 14:30',
    pains: [
      'Uma coloração mal marcada estraga a tarde inteira.',
      'A Ana demora sempre mais do que o normal e a agenda não sabe.',
      'Cada pessoa da equipa tem o seu horário e ninguém sabe quem está livre.',
    ],
    hook: 'A app sabe quanto tempo demora a Ana e não lhe marca outra cliente em cima.',
    features: [
      ['week', 'Equipa e horários', 'A agenda de cada profissional, com folgas, férias e preços próprios. O cliente escolhe com quem quer marcar.'],
      ['clock', 'Tempo de cada cliente', 'Se a cliente demora mais, a ficha guarda o tempo dela e as próximas marcações já contam com isso.'],
      ['camera', 'Antes e depois com IA', 'Mostre o long bob ou o balayage na foto da cliente antes de começar. Menos dúvidas, mais serviços.'],
    ],
    sample: ['Cabeleireiro Ana', 'Marta', 'Coloração'], demo: 'Cabeleireiro', calc: { perWeek: 3, avg: 30 }, styles: true,
    faq: [
      ['Faço serviços longos com pausas, como a coloração.', 'Cada serviço tem a sua duração e pode ajustar o tempo de cada cliente. A agenda só mostra horas onde o serviço cabe inteiro.'],
      ['A equipa vê os valores do salão?', 'Não. Os valores faturados e as estatísticas só aparecem ao dono. Cada pessoa vê a sua agenda.'],
    ],
    final: 'A próxima tarde vazia pode ser a última.',
    meta: { title: 'CorteCerto para cabeleireiros · Agenda da equipa e marcações online', description: 'Agenda da equipa, tempo de cada cliente, marcações online e lembretes do WhatsApp do salão. Antes e depois com IA. 30 dias grátis, sem cartão.' },
  },
  {
    id: 'unhas', name: 'Unhas', signup: 'Crie o seu espaço de unhas', type: 'unhas', areas: [], place: 'mesa',
    palette: P('#9a4672', '#7e385c', '#f5e3ee', '#fbf7fa', '#f1e8f1', '#e9dbe6'),
    pill: 'Para manicure e nail designers',
    title: ['As suas mãos no trabalho.', 'As marcações entram sozinhas.'],
    lead: 'Enquanto faz um gel, as clientes marcam online e escolhem a hora livre. Na véspera, envia o lembrete do seu WhatsApp com um toque. Sem atender com as mãos ocupadas.',
    booking: 'Verniz gel, amanhã 18:30',
    pains: [
      'Está com gel nas mãos e o telemóvel não para.',
      'A cliente esquece a manutenção e só volta quando a unha partiu.',
      'Vende vernizes e óleos, mas ninguém sabe que os tem.',
    ],
    hook: 'Quem não voltou para a manutenção aparece numa lista, com a mensagem já escrita. É só tocar em enviar.',
    features: [
      ['bell', 'Convidar a voltar', 'Quem não vem há algum tempo aparece numa lista. Um toque abre o WhatsApp com a mensagem escrita.'],
      ['gift', 'Packs de sessões', 'Venda 4 manutenções de uma vez. A app conta as sessões usadas e as que faltam.'],
      ['image', 'Loja e posts para o Instagram', 'Vernizes e óleos na sua página para levar na visita, e posts da semana feitos com as suas fotos.'],
    ],
    sample: ['Unhas da Sofia', 'Inês', 'Verniz gel'], demo: 'Unhas', calc: { perWeek: 3, avg: 22 }, styles: true,
    faq: [
      ['Trabalho sozinha. Vale a pena?', 'Sobretudo assim. É quem trabalha sozinha que mais perde quando não pode atender. O preço é o mesmo para 1 ou 10 pessoas.'],
      ['Posso mostrar os meus trabalhos?', 'Sim. Os posts da semana usam as suas fotos e o seu logótipo, e a página de marcação tem as suas cores.'],
    ],
    final: 'A próxima manutenção esquecida pode ser a última.',
    meta: { title: 'CorteCerto para unhas · Marcações online e lembretes de manutenção', description: 'Marcações online enquanto trabalha, lembretes de manutenção do seu WhatsApp, packs de sessões e loja. 30 dias grátis, sem cartão.' },
  },
  {
    id: 'estetica', name: 'Estética', signup: 'Crie o seu centro de estética', type: 'estetica', areas: [], place: 'cabine',
    palette: P('#2e6a4e', '#235640', '#dfeee5', '#fbfaf5', '#efefe5', '#dde3d7'),
    pill: 'Para centros de estética',
    title: ['Do primeiro tratamento à última sessão.', 'Sem ninguém ficar pelo caminho.'],
    lead: 'Venda tratamentos em packs de sessões, com a ficha de cada cliente e o consentimento registado. A app conta as sessões usadas e, na véspera de cada uma, prepara o lembrete.',
    booking: 'Limpeza de pele, amanhã 11:00',
    pains: [
      'A cliente começa um tratamento de 6 sessões e desaparece à terceira.',
      'As notas de cada cliente estão em fichas de papel numa gaveta.',
      'Uma falta numa cabine é uma hora inteira perdida.',
    ],
    hook: 'Venda o pack de 6 sessões. A app conta as que faltam e, na véspera de cada uma, o lembrete está pronto.',
    features: [
      ['gift', 'Packs de sessões', 'A cliente paga o tratamento completo, a app conta as sessões e mostra-lhe as que faltam.'],
      ['users', 'Ficha de cada cliente', 'Histórico, notas, aniversário e o consentimento registado com data, como pede o RGPD.'],
      ['crown', 'Clube de clientes', 'Uma mensalidade com benefícios: receita certa todos os meses e clientes que voltam.'],
    ],
    sample: ['Estética Bela', 'Rita', 'Limpeza de pele'], demo: 'Estética', calc: { perWeek: 2, avg: 35 }, styles: false,
    faq: [
      ['Tenho cabines e equipamentos. A agenda sabe?', 'Sim. Em Salas e equipamentos diz que cabines e máquinas tem e que serviços precisam de cada uma. A agenda só marca quando há uma livre, sem custo extra.'],
      ['Posso guardar notas sobre a pele da cliente?', 'Pode guardar notas de cada visita na ficha da cliente. Não pedimos dados de saúde, e o consentimento fica registado com data.'],
    ],
    final: 'A próxima sessão perdida pode ser a última.',
    meta: { title: 'CorteCerto para estética · Packs de sessões e marcações online', description: 'Packs de sessões, ficha de cada cliente com consentimento, clube e marcações online com lembretes do seu WhatsApp. 30 dias grátis, sem cartão.' },
  },
  {
    id: 'depilacao', name: 'Depilação', signup: 'Crie o seu espaço de depilação', type: 'depilacao', areas: [], place: 'cabine',
    palette: P('#a8455a', '#8c384a', '#fae5ea', '#fffafb', '#f8ecef', '#f0dde2'),
    pill: 'Para depilação e laser',
    title: ['Quinze minutos aqui, dez ali.', 'A agenda encaixa tudo.'],
    lead: 'Serviços curtos, muitos clientes e uma agenda que parece um puzzle. As clientes marcam online nas horas que cabem, e as que não voltaram aparecem numa lista para um toque no WhatsApp.',
    booking: 'Buço + axilas, amanhã 18:00',
    pains: [
      'A agenda fica cheia de buracos de dez minutos que ninguém preenche.',
      'A cliente do laser devia voltar à quarta semana e só volta à oitava.',
      'Passa o dia a responder "tem vaga hoje?" no Instagram.',
    ],
    hook: 'A cliente vê as horas livres de hoje e marca sozinha. Os buracos enchem-se sem mensagens.',
    features: [
      ['calendar', 'Página de marcação', 'Serviços curtos em sequência, com as horas certas. Um link para a bio do Instagram.'],
      ['gift', 'Packs de laser', 'Venda as sessões juntas. A app conta as usadas e as que faltam.'],
      ['bell', 'Convidar a voltar', 'Quem não volta há algum tempo aparece numa lista. Um toque e a mensagem sai do seu WhatsApp.'],
    ],
    sample: ['Depil Studio', 'Joana', 'Pernas completas'], demo: 'Depilação', calc: { perWeek: 5, avg: 12 }, styles: false,
    faq: [
      ['Faço serviços de 10 minutos. A agenda aguenta?', 'Sim. Cada serviço tem a sua duração e a cliente pode marcar vários seguidos. A agenda só mostra horas onde tudo cabe.'],
      ['Tenho uma máquina de laser para duas pessoas.', 'Junte a máquina em Salas e equipamentos e ligue-a aos serviços de laser. Nunca ficam duas marcações na mesma máquina à mesma hora, sem custo extra.'],
    ],
    final: 'O próximo buraco na agenda pode ser o último.',
    meta: { title: 'CorteCerto para depilação e laser · Marcações online', description: 'Serviços curtos bem encaixados, packs de laser e lembrete da próxima sessão do seu WhatsApp. 30 dias grátis, sem cartão.' },
  },
  {
    id: 'massagens', name: 'Massagens', signup: 'Crie o seu espaço de massagens', type: 'massagem', areas: [], place: 'sala',
    palette: P('#a24c2c', '#873f24', '#f5e3d6', '#faf6f0', '#f1e7da', '#e6d9c9'),
    pill: 'Para massagistas e terapeutas',
    title: ['Uma hora de calma para o cliente.', 'Uma agenda calma para si.'],
    lead: 'Os clientes marcam online e recebem o lembrete do seu WhatsApp. Trabalha no seu espaço ou ao domicílio, com a taxa de deslocação que define. Uma falta deixa de custar uma hora inteira.',
    booking: 'Massagem relaxante 60 min, amanhã 19:00',
    pains: [
      'Uma falta é uma hora inteira de trabalho que não volta.',
      'Atende ao domicílio e perde tempo a combinar moradas e horas por mensagem.',
      'No Natal pedem-lhe vales de oferta e anda com papéis.',
    ],
    hook: 'A falta de amanhã vira uma mensagem de hoje. O cliente muda a hora sozinho e a sua hora não se perde.',
    features: [
      ['bell', 'Lembretes sem custo', 'Na véspera, um toque por cliente e a mensagem sai do seu WhatsApp, com o link para mudar de hora.'],
      ['home', 'Domicílio', 'O cliente diz onde é e a app junta a taxa de deslocação que definiu. O preço é sempre seu.'],
      ['gift', 'Pacotes e packs', 'Rituais de várias massagens e packs de sessões, com link próprio para partilhar.'],
    ],
    sample: ['Mãos de Seda', 'Pedro', 'Massagem relaxante'], demo: 'Massagens', calc: { perWeek: 2, avg: 45 }, styles: false,
    faq: [
      ['Trabalho sozinho e às vezes ao domicílio.', 'A CorteCerto serve para os dois. Escolhe se trabalha no espaço, ao domicílio ou nos dois, e define a taxa de deslocação.'],
      ['No Natal pedem-me vales de oferta.', 'Agora vendem-se na sua página: o cliente escolhe um valor ou uma massagem, paga-lhe por MB WAY e recebe um código para oferecer. Na visita, desconta o valor na app.'],
      ['Preciso de tempo entre sessões.', 'Cada serviço tem um campo Intervalo. Diga quantos minutos precisa para arrumar a sala e a agenda guarda esse tempo depois de cada sessão.'],
    ],
    final: 'A próxima hora vazia pode ser a última.',
    meta: { title: 'CorteCerto para massagens · Marcações online e domicílio', description: 'Marcações online, lembretes do seu WhatsApp, domicílio com taxa de deslocação e packs de sessões. 30 dias grátis, sem cartão.' },
  },
  {
    id: 'spa', name: 'Spa', signup: 'Crie o seu spa', type: 'spa', areas: ['massagem', 'estetica'], place: 'sala',
    palette: P('#3b6683', '#30546c', '#e0ebf2', '#f7f8f8', '#eaeeef', '#dbe2e5'),
    pill: 'Para spas e wellness',
    title: ['Cada terapeuta, cada ritual,', 'no lugar certo.'],
    lead: 'Rituais, pacotes e a agenda de cada terapeuta num só ecrã. Os clientes marcam online, recebem o lembrete do WhatsApp do spa e voltam com o clube de clientes.',
    booking: 'Ritual de relaxamento, sábado 16:00',
    pains: [
      'Os terapeutas têm horários diferentes e ninguém sabe quem está livre.',
      'Os rituais de várias etapas são marcados por telefone, à mão.',
      'Os clientes vêm uma vez e não voltam.',
    ],
    hook: 'Ponha os rituais na página do spa, com o preço e a duração. O cliente marca sozinho, a qualquer hora.',
    features: [
      ['gift', 'Rituais e pacotes', 'Junte vários serviços num ritual com preço próprio e link para partilhar no Instagram.'],
      ['week', 'Agenda de cada terapeuta', 'Horários, folgas e férias de cada pessoa. O cliente escolhe com quem quer marcar.'],
      ['crown', 'Clube de clientes', 'Uma mensalidade com benefícios para quem volta todos os meses.'],
    ],
    sample: ['Spa Alfama', 'Carla', 'Ritual de relaxamento'], demo: 'Spa', calc: { perWeek: 2, avg: 60 }, styles: false,
    faq: [
      ['Tenho várias salas. A agenda sabe?', 'Sim. Junte as salas em Salas e equipamentos e diga que serviços usam cada uma. A agenda só marca quando há uma sala livre, sem custo extra.'],
      ['Vendo vales de oferta.', 'Pode vendê-los na página do spa e ao balcão. Escolhe os valores e a validade, o cliente paga ao spa por MB WAY ou no balcão, e quem recebe mostra o código na visita. A app desconta o que foi gasto.'],
    ],
    final: 'O próximo ritual por marcar pode ser o último.',
    meta: { title: 'CorteCerto para spas · Rituais, terapeutas e marcações online', description: 'Rituais e pacotes, agenda de cada terapeuta, clube de clientes e marcações online com lembretes do WhatsApp do spa. 30 dias grátis, sem cartão.' },
  },
  {
    id: 'sobrancelhas', name: 'Sobrancelhas e pestanas', signup: 'Crie o seu espaço de sobrancelhas e pestanas', type: 'sobrancelhas', areas: [], place: 'cadeira',
    palette: P('#7a4a62', '#633b50', '#f0e2e9', '#faf7f8', '#efe7eb', '#e4d8de'),
    pill: 'Para sobrancelhas e pestanas',
    title: ['Cada manutenção no dia certo.', 'Cada olhar perfeito.'],
    lead: 'As clientes marcam online e escolhem o estilo antes de chegar. Quando uma cliente tarda a voltar para a manutenção, a mensagem para a convidar já está escrita: é só tocar em enviar.',
    booking: 'Manutenção de pestanas, amanhã 17:00',
    pains: [
      'A cliente esquece a manutenção e chega com as extensões a cair.',
      'Explica o mesmo estilo de sobrancelhas dez vezes por semana.',
      'O telemóvel toca a meio de uma laminação.',
    ],
    hook: 'A cliente escolhe o estilo na sua página. Quando chega, já sabe o que vai fazer.',
    features: [
      ['bell', 'Convidar a voltar', 'Quem não voltou para a manutenção aparece numa lista. Um toque e a mensagem sai do seu WhatsApp.'],
      ['star', 'Fichas de estilo', 'Laminação, sobrancelhas definidas e mais, com fotos, para a cliente escolher antes de vir.'],
      ['gift', 'Packs de sessões', 'Venda as manutenções juntas e a app conta as que faltam.'],
    ],
    sample: ['Olhar Studio', 'Beatriz', 'Manutenção de pestanas'], demo: 'Sobrancelhas', calc: { perWeek: 3, avg: 25 }, styles: true,
    faq: [
      ['Posso ter sobrancelhas e unhas no mesmo espaço?', 'Pode. Escolhe a área principal e junta as outras. Paga uma só assinatura.'],
    ],
    final: 'A próxima manutenção esquecida pode ser a última.',
    meta: { title: 'CorteCerto para sobrancelhas e pestanas · Marcações online', description: 'Lembretes de manutenção do seu WhatsApp, fichas de estilo e packs de sessões. 30 dias grátis, sem cartão.' },
  },
  {
    id: 'quiropraxia', name: 'Quiropraxia', signup: 'Crie a sua clínica de quiropraxia', type: 'quiropraxia', areas: [], place: 'marquesa',
    palette: P('#2f6b5e', '#26574c', '#dfeee9', '#f6f9f8', '#e9f0ee', '#d6e2de'),
    pill: 'Para quiropráticos',
    title: ['Os seus pacientes marcam sozinhos.', 'Você trata.'],
    lead: 'Primeira consulta, sessões de seguimento e manutenção numa agenda online. O paciente marca a qualquer hora, recebe o lembrete do seu WhatsApp e muda a hora sozinho se não puder vir.',
    booking: 'Sessão de quiropraxia, quinta 18:30',
    pains: [
      'O telefone toca a meio de um ajuste e não pode atender.',
      'O paciente devia voltar daqui a duas semanas e esquece-se de marcar.',
      'Uma falta deixa um buraco na agenda que ninguém preenche.',
    ],
    hook: 'No fim da sessão, marca logo a próxima. Na véspera, um toque e o lembrete sai do seu WhatsApp.',
    features: [
      ['week', 'Primeira consulta e seguimento', 'Cada serviço com a sua duração e preço: a primeira consulta mais longa, as sessões de seguimento mais curtas.'],
      ['bell', 'Lembretes sem custo', 'Na véspera, um toque por paciente e a mensagem sai do seu WhatsApp, com o link para mudar de hora.'],
      ['gift', 'Packs de sessões', 'Venda um pack de sessões e a app conta as que faltam a cada visita.'],
    ],
    sample: ['Clínica Coluna', 'Rui', 'Sessão de quiropraxia'], demo: 'Terapias', calc: { perWeek: 3, avg: 40 }, styles: false,
    faq: [
      ['Posso guardar a ficha clínica do paciente?', 'Não. A CorteCerto trata só das marcações: nome, telemóvel e a hora. Registos clínicos e dados de saúde ficam no seu sistema clínico, como manda o RGPD.'],
      ['Preciso de tempo entre pacientes.', 'Cada serviço tem um campo Intervalo. Diga quantos minutos precisa entre sessões e a agenda guarda esse tempo.'],
      ['Tenho duas marquesas e dois quiropráticos.', 'Cada pessoa tem a sua agenda e os seus horários. Junte as marquesas em Salas e equipamentos e nunca ficam duas marcações na mesma à mesma hora.'],
    ],
    final: 'O próximo paciente que se esquece pode ser o último.',
    meta: { title: 'CorteCerto para quiropraxia · Marcações online de pacientes', description: 'Marcações online, lembretes do seu WhatsApp, primeira consulta e seguimento, packs de sessões. 30 dias grátis, sem cartão.' },
  },
  {
    id: 'osteopatia', name: 'Osteopatia', signup: 'Crie a sua clínica de osteopatia', type: 'osteopatia', areas: [], place: 'marquesa',
    palette: P('#4a5f8a', '#3d4f73', '#e3e8f2', '#f7f8fb', '#eceff5', '#dadfe9'),
    pill: 'Para osteopatas',
    title: ['Menos chamadas para marcar.', 'Mais tempo para os pacientes.'],
    lead: 'Os pacientes escolhem a hora na sua página, recebem o lembrete do seu WhatsApp e mudam a hora sozinhos. Trabalha na clínica, ao domicílio ou nos dois, com a taxa de deslocação que define.',
    booking: 'Sessão de osteopatia, segunda 10:00',
    pains: [
      'Passa os intervalos a responder a mensagens para marcar.',
      'Trabalha em dois sítios e a agenda está num caderno.',
      'O paciente falta e a hora fica perdida.',
    ],
    hook: 'Um link na bio, no Google e no WhatsApp. O paciente marca sozinho e a sua agenda fica certa.',
    features: [
      ['week', 'Horários por dia e por sítio', 'Defina os dias e as horas em que atende, as folgas e as férias. A página só mostra horas livres.'],
      ['home', 'Domicílio', 'O paciente diz onde é e a app junta a taxa de deslocação que definiu. O preço é sempre seu.'],
      ['bell', 'Lembretes sem custo', 'Na véspera, um toque por paciente e a mensagem sai do seu WhatsApp, com o link para mudar de hora.'],
    ],
    sample: ['Osteo Setúbal', 'Ana', 'Sessão de osteopatia'], demo: 'Terapias', calc: { perWeek: 3, avg: 45 }, styles: false,
    faq: [
      ['Posso guardar a ficha clínica do paciente?', 'Não. A CorteCerto trata só das marcações: nome, telemóvel e a hora. Registos clínicos e dados de saúde ficam no seu sistema clínico, como manda o RGPD.'],
      ['A primeira consulta é mais longa.', 'Cada serviço tem a sua duração e o seu preço. A agenda só mostra as horas onde a consulta cabe inteira.'],
    ],
    final: 'A próxima hora vazia pode ser a última.',
    meta: { title: 'CorteCerto para osteopatia · Marcações online de pacientes', description: 'Marcações online, lembretes do seu WhatsApp, clínica e domicílio na mesma agenda. 30 dias grátis, sem cartão.' },
  },
  {
    id: 'fisioterapia', name: 'Fisioterapia', signup: 'Crie a sua clínica de fisioterapia', type: 'fisioterapia', areas: [], place: 'sala',
    palette: P('#1f6c87', '#1a5a71', '#dcedf3', '#f5f9fa', '#e7f0f3', '#d3e3e8'),
    pill: 'Para fisioterapeutas e clínicas',
    title: ['Cada fisioterapeuta, cada sessão,', 'na hora certa.'],
    lead: 'A agenda de cada fisioterapeuta, as salas e os equipamentos num só ecrã. Os pacientes marcam online, recebem o lembrete do WhatsApp da clínica e voltam para a sessão seguinte.',
    booking: 'Sessão de fisioterapia, terça 17:00',
    pains: [
      'Os fisioterapeutas têm horários diferentes e ninguém sabe quem está livre.',
      'O plano tem dez sessões e o paciente deixa de aparecer a meio.',
      'Dois pacientes marcados para o mesmo equipamento à mesma hora.',
    ],
    hook: 'Venda o plano como pack de sessões. A app conta as que faltam e, quando o paciente tarda a voltar, a mensagem já está escrita.',
    features: [
      ['week', 'Agenda de cada fisioterapeuta', 'Horários, folgas e férias de cada pessoa. O paciente escolhe com quem quer marcar.'],
      ['gift', 'Packs de sessões', 'Um plano de várias sessões com preço próprio. A app conta as que faltam a cada visita.'],
      ['bell', 'Convidar a voltar', 'Quem não voltou aparece numa lista. Um toque e a mensagem sai do WhatsApp da clínica.'],
    ],
    sample: ['FisioMove', 'Carlos', 'Sessão de fisioterapia'], demo: 'Terapias', calc: { perWeek: 4, avg: 35 }, styles: false,
    faq: [
      ['Posso guardar a ficha clínica do paciente?', 'Não. A CorteCerto trata só das marcações: nome, telemóvel e a hora. Registos clínicos e dados de saúde ficam no seu sistema clínico, como manda o RGPD.'],
      ['Tenho salas e equipamentos partilhados.', 'Junte-os em Salas e equipamentos e diga que serviços usam cada um. A agenda só marca quando há um livre, sem custo extra.'],
      ['Aceitam seguros ou acordos?', 'A CorteCerto não trata de seguros nem de faturação a entidades. O preço de cada sessão é o seu e pode escrever na descrição do serviço com que acordos trabalha.'],
    ],
    final: 'A próxima sessão esquecida pode ser a última.',
    meta: { title: 'CorteCerto para fisioterapia · Marcações online de pacientes', description: 'Agenda de cada fisioterapeuta, salas e equipamentos, packs de sessões e lembretes do WhatsApp da clínica. 30 dias grátis, sem cartão.' },
  },
  {
    id: 'varios-servicos', name: 'Faço várias coisas', signup: 'Crie o seu salão', type: null, areas: [], place: 'lugar',
    palette: P('#b5462f', '#9c3a26', '#f6e4dc', '#faf7f2', '#f3ece1', '#e7dfd3'),
    pill: 'Para salões com várias áreas',
    title: ['Cabelo, unhas e estética', 'na mesma agenda.'],
    lead: 'Cada área com os seus serviços, cada profissional com a sua agenda e os clientes a marcar tudo na mesma página. Faz várias coisas? Paga uma só assinatura.',
    booking: 'Brushing + manicure, sexta 15:00',
    pains: [
      'Cada área tem a sua agenda, em papel ou no telemóvel de alguém.',
      'A cliente quer cabelo e unhas na mesma tarde e ninguém sabe se dá.',
      'As outras plataformas cobram por cada pessoa da equipa.',
    ],
    hook: 'Uma página, todas as áreas. A cliente marca o cabelo e as unhas de seguida, sem ligar.',
    features: [
      ['week', 'Uma agenda para todas as áreas', 'Cada profissional com o seu horário e os seus serviços, tudo no mesmo ecrã.'],
      ['gift', 'Pacotes entre áreas', 'Junte cabelo, unhas e estética num pacote com preço próprio, para noivas ou eventos.'],
      ['euro', 'Um preço para todos', 'O mesmo preço para 1 ou 10 profissionais, com todas as áreas incluídas.'],
    ],
    sample: ['Salão Central', 'Marta', 'Brushing + manicure'], demo: 'Cabeleireiro', calc: { perWeek: 4, avg: 25 }, styles: true,
    faq: [
      ['Pago mais por ter várias áreas?', 'Não. Um salão com várias áreas paga uma só assinatura, com toda a equipa incluída.'],
    ],
    final: 'A próxima hora vazia pode ser a última.',
    meta: { title: 'CorteCerto para salões com várias áreas · Uma agenda para tudo', description: 'Cabelo, unhas e estética na mesma agenda e na mesma página de marcação. Uma só assinatura. 30 dias grátis, sem cartão.' },
  },
]

export const industryById = (id: string | null | undefined): Industry | undefined => INDUSTRIES.find(i => i.id === id)

/** The site path of a sector page. */
export const industryPath = (id: IndustryId) => `/${id}`

/** Sign-up link that carries the sector into the form and the salon wizard. */
export const signupFor = (id?: IndustryId) => id ? `/painel?conta=nova&setor=${id}` : '/painel?conta=nova'

/** The visitor's chosen sector, remembered in this browser only (no cookie, nothing personal). */
const KEY = 'cc-setor'
export function savedSector(): IndustryId | null {
  try { const v = localStorage.getItem(KEY); return industryById(v)?.id ?? null } catch { return null }
}
export function saveSector(id: IndustryId) { try { localStorage.setItem(KEY, id) } catch { /* private mode */ } }
