import { expect, it } from 'vitest'
import { pages, render } from './prerender'

it('renders the home page to HTML for crawlers, with no browser APIs', () => {
  const html = render()
  expect(html).toContain('Que tipo de negócio tem?')
  expect(html).toContain('href="/unhas"')
  expect(html).toContain('Perguntas frequentes')
  expect(html).not.toMatch(/automátic[oa]s? .{0,20}lembrete|lembretes? automátic/i)
  // The home page talks to every kind of business, not only barbers.
  expect(html).not.toMatch(/cadeiras? (ocupadas|vazia)|tempo para cortar/i)
})

it('renders each sector page with its own words and sign-up link', () => {
  expect(pages).toHaveLength(12)
  for (const p of pages) {
    const html = render(p.id)
    expect(html, p.id).toContain(`/painel?conta=nova&amp;setor=${p.id}`)
    expect(html, p.id).toContain(`/setores/${p.id}.webp`)
    expect(html, p.id).not.toMatch(/lembretes? automátic/i)
  }
  expect(render('unhas')).toContain('As suas mãos no trabalho.')
  expect(render('spa')).not.toContain('Antes e depois')
})
