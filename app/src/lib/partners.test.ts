import { describe, expect, it } from 'vitest'
import { cleanPartnerIban, cleanPhone, isPaying, partnerLink, partnerStatement, partnerWelcome, suggestCode, validCode, type PartnerSalon } from './partners'

const salon = (patch: Partial<PartnerSalon>): PartnerSalon => ({
  partner_id: 'p', salon_id: 's', salon_name: 'Clínica', subscription: 'ativa', paid_until: '2030-01-01T00:00:00Z', joined_at: '2026-12-01T00:00:00Z',
  source: 'codigo', percent: 20, months: 12, first_paid_on: '2026-12-10', counts_until: '2027-12-10', paid_net_cents: 2000, commission_cents: 400, ...patch,
})

describe('partners', () => {
  it('suggests and checks codes', () => {
    expect(suggestCode('Ana Quiroprática')).toBe('ana-quiropratica')
    expect(validCode('ana-quiro')).toBe(true)
    expect(validCode('AN')).toBe(false)
    expect(validCode('ana quiro')).toBe(false)
  })

  it('builds a link that keeps each partner apart in Site', () => {
    expect(partnerLink('https://cortecerto.pt', 'ana-quiro')).toBe('https://cortecerto.pt/?ref=ana-quiro&src=p-ana-quiro')
  })

  it('cleans phones and IBANs', () => {
    expect(cleanPhone('912 345 678')).toBe('912345678')
    expect(cleanPhone('')).toBe('')
    expect(cleanPhone('12')).toBeNull()
    expect(cleanPartnerIban('pt50 0002 0123 1234 5678 9015 4')).toBe('PT50000201231234567890154')
    expect(cleanPartnerIban('ES91 2100 0418 4502 0005 1332')).toBe('ES9121000418450200051332')
    expect(cleanPartnerIban('123')).toBeNull()
  })

  it('knows who is paying', () => {
    const now = new Date('2026-12-15T00:00:00Z')
    expect(isPaying(salon({}), now)).toBe(true)
    expect(isPaying(salon({ subscription: 'experimental' }), now)).toBe(false)
    expect(isPaying(salon({ paid_until: '2026-12-01T00:00:00Z' }), now)).toBe(false)
  })

  it('writes the welcome and the statement', () => {
    const link = partnerLink('https://cortecerto.pt', 'ana-quiro')
    expect(partnerWelcome({ name: 'Ana Martins', code: 'ana-quiro', percent: 20, months: 12 }, link))
      .toMatch(/^Olá Ana! .* ana-quiro\. .* 20% .* primeiros 12 meses, sem IVA\. .*https:\/\/cortecerto\.pt\/\?ref=ana-quiro/)
    const now = new Date('2026-12-15T00:00:00Z')
    const owed = partnerStatement({ name: 'Ana', earned_cents: 800, paid_out_cents: 500, owed_cents: 300 }, [salon({}), salon({ subscription: 'experimental' })], now)
    expect(owed).toContain('2 negócios aderiram com o seu código, 1 a pagar.')
    expect(owed).toMatch(/Por pagar: 3,00\s€/)
    expect(partnerStatement({ name: 'Ana', earned_cents: 0, paid_out_cents: 0, owed_cents: 0 }, [], now)).toMatch(/Está tudo pago/)
  })
})
