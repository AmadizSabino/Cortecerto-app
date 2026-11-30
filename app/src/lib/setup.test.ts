import { expect, it } from 'vitest'
import { setupSteps, type SetupInput } from './setup'

const base: SetupInput = {
  services: 3, professionals: 1, openDays: 5, whatsapp: '912345678',
  depositCents: 0, mbway: null, hasBookings: false, marks: {},
}
const ids = (i: SetupInput) => setupSteps(i).map(s => s.id)
const done = (i: SetupInput) => setupSteps(i).filter(s => s.done).map(s => s.id)

it('shows the five wins and the goal once the wizard basics are done', () => {
  expect(ids(base)).toEqual(['avisos', 'teste', 'clientes', 'bio', 'poster', 'marcacao'])
  expect(done(base)).toEqual([])
  expect(done({ ...base, push: true, testBooking: true, clients: 12, marks: { bio: true, poster: true }, realOnline: true }))
    .toEqual(['avisos', 'teste', 'clientes', 'bio', 'poster', 'marcacao'])
})

it('brings back the basics while one is missing', () => {
  expect(ids({ ...base, whatsapp: null })).toContain('whatsapp')
  expect(done({ ...base, whatsapp: null })).toEqual(['servicos', 'equipa', 'sinal'])
})

it('needs an MB Way number only when the salon asks for a deposit', () => {
  expect(done({ ...base, depositCents: 500 })).not.toContain('sinal')
  expect(ids({ ...base, depositCents: 500, mbway: '912 345 678' })).not.toContain('sinal') // all basics done: hidden
})

it('counts any booking as the test, but only a real online one as the goal', () => {
  const s = setupSteps({ ...base, hasBookings: true })
  expect(s.find(x => x.id === 'teste')!.done).toBe(true)
  expect(s.find(x => x.id === 'marcacao')!.done).toBe(false)
})
