import { expect, it } from 'vitest'
import { ownCard, parseDraft, youtubeId } from './ownStyles'
import { cardImage, cardImages } from './styleCatalog'

it('reads the AI draft into the form fields', () => {
  const d = parseDraft(`Sobre: Degradé baixo com risca.
Para quem: **Cabelo liso ou ondulado**
Dura: 3 a 4 semanas
Tempo: 40 minutos
Material: Máquina, tesoura, navalha
Passos:
1. Separar a parte de cima.
2) Máquina 0 na nuca.
- Fazer a risca com navalha.`)
  expect(d).toEqual({ about: 'Degradé baixo com risca.', suits: 'Cabelo liso ou ondulado', upkeep: '3 a 4 semanas', minutes: 40, tools: 'Máquina, tesoura, navalha',
    steps: ['Separar a parte de cima.', 'Máquina 0 na nuca.', 'Fazer a risca com navalha.'] })
})

it('takes a YouTube id from a link', () => {
  expect(youtubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
  expect(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3')).toBe('dQw4w9WgXcQ')
  expect(youtubeId('https://youtube.com/shorts/abcDEF12345')).toBe('abcDEF12345')
  expect(youtubeId('não é um link')).toBeNull()
})

it('shows an own style with the salon photos', () => {
  const c = ownCard({ id: 'u1', salon_id: 's', name: 'Da casa', about: '', suits: '', upkeep: '', minutes: null, tools: '', steps: [], video: null, service_id: 'svc', photos: ['s/estilo-a.jpg'], photo_consent_at: 'x', active: true, position: 0 })
  expect(c.id).toBe('casa-u1')
  expect(cardImage(c)).toMatch(/salon-media\/s\/estilo-a\.jpg$/)
  expect(cardImages(c)).toHaveLength(1)
  expect(cardImage({ ...c, photos: [] })).toBe('')
})
