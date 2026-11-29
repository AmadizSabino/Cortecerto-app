import { describe, expect, it } from 'vitest'
import { cleanCode, expired, giftMessage, paidMessage, showCode, voucherError, voucherLink, voucherWhat } from './vouchers'

describe('gift vouchers (migration 0042)', () => {
  it('codes read in two halves and accept what people type', () => {
    expect(showCode('7K3PQ2MZ')).toBe('7K3P-Q2MZ')
    expect(cleanCode(' 7k3p-q2mz ')).toBe('7K3PQ2MZ')
  })
  it('a voucher is an amount or a service', () => {
    expect(voucherWhat({ kind: 'valor', service_name: null, amount_cents: 5000 })).toMatch(/^50,00\s?€$/)
    expect(voucherWhat({ kind: 'servico', service_name: 'Massagem relaxante', amount_cents: 4500 })).toBe('Massagem relaxante')
  })
  it('expires after its last day, Lisbon time', () => {
    expect(expired({ expires_on: '2026-11-28' }, new Date('2026-11-28T23:30:00Z'))).toBe(false)
    expect(expired({ expires_on: '2026-11-28' }, new Date('2026-11-29T00:30:00Z'))).toBe(true)
  })
  it('the messages carry the code and the link', () => {
    const link = voucherLink('https://cortecerto.pt', 'spa-oliva', '7K3PQ2MZ')
    expect(link).toBe('https://cortecerto.pt/s/spa-oliva?vale=7K3PQ2MZ')
    const paid = paidMessage({ buyer_name: 'Ana Costa', to_name: 'Mãe', kind: 'valor', service_name: null, amount_cents: 5000, expires_on: '2027-11-28', code: '7K3PQ2MZ' }, 'Spa Oliva', link)
    expect(paid).toContain('Olá Ana!')
    expect(paid).toContain('7K3P-Q2MZ')
    expect(paid).toContain(link)
    expect(giftMessage({ to_name: 'Mãe', kind: 'servico', service_name: 'Massagem', amount_cents: 4500 }, 'Spa Oliva', link)).toContain('Mãe, tenho um presente para si: um vale de Massagem no Spa Oliva')
  })
  it('database errors become plain Portuguese', () => {
    expect(voucherError('ERROR: vale_expirado')).toBe('Este vale já passou a validade.')
    expect(voucherError('something else')).toBe('Não foi possível. Tente de novo.')
  })
})
