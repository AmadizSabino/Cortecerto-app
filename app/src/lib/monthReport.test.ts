import { expect, it } from 'vitest'
import { reportMonth, reviewMessage } from './monthReport'

it('reports the previous month only in the first week', () => {
  expect(reportMonth('2027-01-03')).toEqual({ key: '2026-12', label: 'dezembro', from: '2026-12-01', to: '2027-01-01' })
  expect(reportMonth('2026-12-07')?.key).toBe('2026-11')
  expect(reportMonth('2026-12-08')).toBeNull()
})

it('writes the review request with the first name and the link', () => {
  expect(reviewMessage('Ana Silva', 'Barba e Beer', 'https://g.page/r/x')).toBe(
    'Olá Ana! Obrigado pela visita ao Barba e Beer. Se gostou, uma avaliação no Google ajuda-nos muito (é só um minuto): https://g.page/r/x')
})
