import { expect, test } from 'vitest'
import { canMake, leftText } from './ai'

test('the client sees how many AI photos are left today', () => {
  expect(leftText({ today: 3, dailyMax: 4, month: 40, monthlyMax: 50 }, 'client')).toBe('Pode gerar mais 3 fotos hoje (até 4 por dia).')
  expect(leftText({ today: 4, dailyMax: 4, month: 1, monthlyMax: 50 }, 'client')).toBe('Pode gerar mais 1 foto hoje (até 4 por dia).')
  expect(leftText({ today: 0, dailyMax: 4, month: 40, monthlyMax: 50 }, 'client')).toMatch(/Já usou as 4 fotos de hoje/)
  expect(leftText({ today: 2, dailyMax: 4, month: 0, monthlyMax: 50 }, 'client')).toMatch(/acabaram este mês/)
  expect(canMake({ today: 2, month: 0 })).toBe(0)
})

test('the salon sees what is left this month', () => {
  expect(leftText({ month: 188, monthlyMax: 200 }, 'salon')).toBe('Restam 188 fotos este mês, de 200. No dia 1 o contador recomeça.')
  expect(leftText({ month: 0, monthlyMax: 200 }, 'salon')).toMatch(/Já usou as 200 fotos deste mês/)
})
