import { WhatsAppIcon } from './Icon'
import { CONTACT_WHATSAPP } from '../lib/landingContent'
import { waLink } from '../lib/whatsapp'
import { track, type TrackPage } from '../lib/track'

/**
 * "Dúvidas? Fale comigo": opens WhatsApp to Francisco with a first line already written.
 * Online, this replaces the chat at the counter. Hidden while CONTACT_WHATSAPP is empty.
 */
export default function AskFounder({ page, where, floating, text }: { page: TrackPage; where: string; floating?: boolean; text?: string }) {
  if (!/^9\d{8}$/.test(CONTACT_WHATSAPP)) return null
  const msg = text ?? 'Olá Francisco! Estou a ver a CorteCerto e tenho uma dúvida:'
  return (
    <a className={floating ? 'ask-founder floating' : 'ask-founder'} href={waLink(CONTACT_WHATSAPP, msg)} target="_blank" rel="noreferrer"
      onClick={() => track('whatsapp', { page, detail: `duvidas-${where}` })} aria-label="Dúvidas? Fale comigo por WhatsApp">
      <WhatsAppIcon /><span>Dúvidas? Fale comigo</span>
    </a>
  )
}
