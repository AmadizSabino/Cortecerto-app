import { describe, expect, it } from 'vitest'
import { cleanDraft, pageText } from '../../../worker/setup'
import { draftDays, draftWhatsapp, priceText } from './setupDraft'

describe('cleanDraft (worker/setup.ts)', () => {
  it('keeps what was read and never invents a price', () => {
    const d = cleanDraft({
      name: ' Barbearia do Zé ', type: 'barbearia', phone: '+351 912 345 678',
      services: [
        { name: 'Corte', duration_min: 28, price_eur: 12 },
        { name: 'corte', duration_min: 30, price_eur: 13 }, // repeated
        { name: 'Barba', duration_min: 20, price_eur: null },
        { name: '', duration_min: 20, price_eur: 5 },
        { name: 'Pintura', duration_min: 9999, price_eur: -3 },
      ],
      hours: [{ weekday: 2, opens: '9:00', closes: '19h00' }, { weekday: 9, opens: '09:00', closes: '10:00' }, { weekday: 3, opens: '19:00', closes: '09:00' }],
      team: ['Zé', 'Zé', ''], unclear: '',
    })
    expect(d.name).toBe('Barbearia do Zé')
    expect(d.services).toEqual([
      { name: 'Corte', duration_min: 30, price_cents: 1200 },
      { name: 'Barba', duration_min: 20, price_cents: null },
      { name: 'Pintura', duration_min: 30, price_cents: null },
    ])
    expect(d.hours).toEqual([{ weekday: 2, opens: '09:00', closes: '19:00' }])
    expect(d.team).toEqual(['Zé'])
    expect(d.phone).toBe('+351 912 345 678')
  })

  it('falls back to the chosen sector, then barbearia, for an unknown type', () => {
    expect(cleanDraft({ type: 'loja' }, 'unhas').type).toBe('unhas')
    expect(cleanDraft(null).type).toBe('barbearia')
    expect(cleanDraft(null).services).toEqual([])
  })
})

describe('pageText (worker/setup.ts)', () => {
  it('reads preview tags and visible text, without scripts', () => {
    const t = pageText('<html><head><title>Salão Rosa</title><meta property="og:description" content="Unhas e pestanas em Setúbal"><script>var x = 1</script></head><body><p>Manicure 12&euro;</p><p>Verniz gel 22&euro;</p></body></html>')
    expect(t).toContain('Salão Rosa')
    expect(t).toContain('Unhas e pestanas em Setúbal')
    expect(t).toContain('Manicure 12€')
    expect(t).not.toContain('var x')
  })
  it('gives nothing for a login wall', () => {
    expect(pageText('<html><title>Login</title><body>Entrar</body></html>')).toBe('')
  })
})

describe('wizard helpers', () => {
  it('turns opening spans into one span a day', () => {
    const days = draftDays([{ weekday: 2, opens: '09:00', closes: '13:00' }, { weekday: 2, opens: '14:00', closes: '19:00' }, { weekday: 6, opens: '09:00', closes: '14:00' }])!
    expect(days[2]).toEqual({ open: true, opens: '09:00', closes: '19:00' })
    expect(days[6]).toEqual({ open: true, opens: '09:00', closes: '14:00' })
    expect(days[0].open).toBe(false)
    expect(draftDays([])).toBeNull()
  })
  it('keeps only a Portuguese mobile for WhatsApp', () => {
    expect(draftWhatsapp('+351 912 345 678')).toBe('912345678')
    expect(draftWhatsapp('265 123 456')).toBe('')
  })
  it('leaves a missing price empty', () => {
    expect(priceText(null)).toBe('')
    expect(priceText(1250)).toBe('12,50')
  })
})
