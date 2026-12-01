import { describe, expect, it } from 'vitest'
import { cleanCode, expired, filterVouchers, giftMessage, offerMessage, paidMessage, showCode, sourceText, voucherError, voucherLink, vouchersCaption, voucherState, voucherWhat } from './vouchers'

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

describe('gift vouchers, round 2 (migration 0049)', () => {
  const base = { id: 'x', salon_id: 's', kind: 'valor' as const, service_id: null, service_name: null, amount_cents: 2500, balance_cents: 2500,
    buyer_phone: '', to_name: null, message: null, pay: 'mbway' as const, source: 'online' as const, paid_at: null, created_at: '' }
  const now = new Date('2026-12-01T12:00:00Z')
  const list = [
    { ...base, id: 'a', code: 'AAAA2222', buyer_name: 'Rita Lopes', status: 'pedido' as const, expires_on: '2027-12-01' },
    { ...base, id: 'b', code: 'BBBB3333', buyer_name: 'Zé', to_name: 'Mãe', status: 'ativo' as const, expires_on: '2027-12-01' },
    { ...base, id: 'c', code: 'CCCC4444', buyer_name: 'Ana', status: 'ativo' as const, expires_on: '2026-11-01' },
  ]
  it('filters by state, telling expired from active', () => {
    expect(filterVouchers(list, 'ativo', '', now).map(v => v.id)).toEqual(['b'])
    expect(filterVouchers(list, 'expirado', '', now).map(v => v.id)).toEqual(['c'])
    expect(voucherState(list[2], now)).toBe('expirado')
  })
  it('searches by code or by name', () => {
    expect(filterVouchers(list, '', 'bbbb', now).map(v => v.id)).toEqual(['b'])
    expect(filterVouchers(list, '', 'mãe', now).map(v => v.id)).toEqual(['b'])
    expect(filterVouchers(list, '', 'rita', now).map(v => v.id)).toEqual(['a'])
  })
  it('says where a voucher came from', () => {
    expect(sourceText({ source: 'online', pay: 'mbway', src: 'redes' })).toBe('online, MB WAY, pelas redes sociais')
    expect(sourceText({ source: 'oferta', pay: 'salao', src: null })).toBe('oferta do salão')
  })
  it('writes the post caption and the gift message', () => {
    expect(vouchersCaption('Barba e Beer', [2500, 5000, 7500], true, 'https://x/s/b?vales=1').replace(/\s/g, ' ')).toContain('Vales de 25 €, 50 € ou 75 €, ou um serviço à escolha')
    const m = offerMessage({ to_name: 'Ana Costa', title: 'Parabéns!', message: 'Um presente nosso.', kind: 'valor', service_name: null, amount_cents: 2000, expires_on: '2027-03-01', code: 'AAAA2222' }, 'Barba e Beer', 'L')
    expect(m.split('\n')[0].replace(/\u00a0/g, ' ')).toBe('Olá Ana! Parabéns! O Barba e Beer tem um presente para si: um vale de 20,00 €. 🎁')
    expect(m).toContain('AAAA-2222')
  })
})
