/**
 * "Complete a sua página" (migration 0043): photos and words are optional, but a salon page with
 * the place and the team in it is easier to trust. Shown in Marca e galeria and, until the salon
 * has them or says "Agora não", as a card in Hoje. No numbers we can't back: only plain reasons.
 */
export interface PageSetup { cover: boolean; place: boolean; team: boolean; about: boolean }

export const SETUP_ITEMS: { key: keyof PageSetup; label: string; where: string }[] = [
  { key: 'cover', label: 'Foto de capa', where: '/marca' },
  { key: 'place', label: 'Fotos do espaço', where: '/marca#espaco' },
  { key: 'team', label: 'Fotos da equipa', where: '/equipa' },
  { key: 'about', label: 'Texto "Sobre o salão"', where: '/marca' },
]

export const PHOTO_BENEFITS = [
  'Quem ainda não o conhece vê o espaço antes de marcar, e chega com mais confiança.',
  'Com a cara e uma frase de cada pessoa, o cliente escolhe com quem quer marcar.',
  'Ajuda a reconhecer a porta e a encontrar o salão no dia.',
  'A página fica mais completa quando a partilha no Instagram, no WhatsApp ou no Google.',
]

export function pageSetup(
  salon: { cover_path?: string | null; about?: string | null },
  photos: { kind?: string }[],
  pros: { photo_path?: string | null }[],
): PageSetup {
  return {
    cover: Boolean(salon.cover_path),
    place: photos.some(p => p.kind === 'espaco'),
    team: pros.some(p => Boolean(p.photo_path)),
    about: Boolean(salon.about?.trim()),
  }
}

export const setupDone = (s: PageSetup) => SETUP_ITEMS.filter(i => s[i.key]).length

const KEY = (salonId: string) => `cc-pagina-${salonId}`
const QUIET_DAYS = 14

/** "Agora não" hides the card in Hoje for 14 days, on this device. */
export function setupSnoozed(salonId: string, now = Date.now()): boolean {
  try {
    const t = Number(localStorage.getItem(KEY(salonId)))
    return Boolean(t) && now - t < QUIET_DAYS * 86400000
  } catch { return false }
}
export function snoozeSetup(salonId: string, now = Date.now()) {
  try { localStorage.setItem(KEY(salonId), String(now)) } catch { /* private mode: shows again next time */ }
}
