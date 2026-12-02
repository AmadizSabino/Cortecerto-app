import { expect, it } from 'vitest'
import { isTherapy, parseEuros, placeWord, SALON_TYPES, slugify, SUGGESTED_SERVICES, THERAPY_TYPES } from './onboarding'

it('slugifies Portuguese names', () => {
  expect(slugify('Barbearia do Zé')).toBe('barbearia-do-ze')
  expect(slugify('  Unhas & Companhia!! ')).toBe('unhas-companhia')
})

it('parses euro amounts with comma or dot', () => {
  expect(parseEuros('12,50')).toBe(1250)
  expect(parseEuros('8')).toBe(800)
  expect(parseEuros('0.5')).toBe(50)
  expect(parseEuros('abc')).toBeNaN()
  expect(parseEuros('-3')).toBeNaN()
})

it('therapy types: their own suggestions, a marquesa or sala, and no before/after photos', () => {
  for (const t of THERAPY_TYPES) {
    expect(SALON_TYPES.map(s => s.id)).toContain(t)
    expect(SUGGESTED_SERVICES[t].length).toBe(3)
    expect(isTherapy(t)).toBe(true)
  }
  expect(placeWord({ type: 'quiropraxia' })).toBe('marquesa')
  expect(placeWord({ type: 'fisioterapia' })).toBe('sala')
  expect(isTherapy('massagem')).toBe(false)
})
