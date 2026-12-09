import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { INDUSTRIES, INDUSTRY_IDS, signupFor } from './industries'
import { SALON_TYPES } from './onboarding'
import { prerenderedPath, SECTOR_PAGES, SITE_PAGES } from '../../../worker/meta'
import { SITE_PAGE_IDS, SITE_PAGES as SITE_CONTENT } from './sitePages'

/** WCAG relative luminance and contrast ratio. */
function lum(hex: string): number {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }

describe('sector pages', () => {
  it('has one entry per id, in order', () => {
    expect(INDUSTRIES.map(i => i.id)).toEqual([...INDUSTRY_IDS])
  })

  it('every palette passes AA: white on the button, the accent on the page', () => {
    for (const i of INDUSTRIES) {
      expect(contrast('#ffffff', i.palette.accent), i.id).toBeGreaterThanOrEqual(4.5)
      expect(contrast('#ffffff', i.palette.accentDark), i.id).toBeGreaterThanOrEqual(4.5)
      expect(contrast(i.palette.paper, i.palette.accent), i.id).toBeGreaterThanOrEqual(4.5)
      // Icons sit on the soft colour: non-text contrast (3:1) is enough there.
      expect(contrast(i.palette.soft, i.palette.accent), i.id).toBeGreaterThanOrEqual(3)
    }
  })

  it('every sector has its photos, a real salon type and three pains and features', () => {
    const types = SALON_TYPES.map(t => t.id as string)
    for (const i of INDUSTRIES) {
      expect(existsSync(resolve(__dirname, `../../public/setores/${i.id}.webp`)), i.id).toBe(true)
      expect(existsSync(resolve(__dirname, `../../public/setores/${i.id}-xs.webp`)), i.id).toBe(true)
      if (i.type) expect(types).toContain(i.type)
      for (const a of i.areas) expect(types).toContain(a)
      expect(i.pains).toHaveLength(3)
      expect(i.features).toHaveLength(3)
      expect(i.meta.title.length).toBeLessThanOrEqual(80)
      expect(i.meta.description.length).toBeLessThanOrEqual(170)
    }
  })

  it('never promises automatic reminders or invents numbers', () => {
    const text = JSON.stringify(INDUSTRIES).toLowerCase()
    expect(text).not.toMatch(/autom[aá]tic[oa]s? (lembrete|mensage)|lembretes? autom[aá]tic/)
    expect(text).not.toMatch(/\d+ ?%/)
  })

  it('the Worker serves the same pages, pre-rendered, and runs first for them', () => {
    expect(SECTOR_PAGES).toEqual([...INDUSTRY_IDS])
    expect(prerenderedPath('/')).toBe('/landing')
    expect(prerenderedPath('/unhas')).toBe('/setor/unhas')
    expect(prerenderedPath('/unhas/')).toBe('/setor/unhas')
    expect(prerenderedPath('/painel')).toBeNull()
    expect(prerenderedPath('/s/unhas')).toBeNull()
    const wrangler = readFileSync(resolve(__dirname, '../../../wrangler.jsonc'), 'utf8')
    for (const id of INDUSTRY_IDS) expect(wrangler).toContain(`"/${id}"`)
    expect(SITE_PAGES).toEqual([...SITE_PAGE_IDS])
    expect(prerenderedPath('/preco')).toBe('/pagina/preco')
    for (const id of SITE_PAGE_IDS) expect(wrangler).toContain(`"/${id}"`)
  })

  it('site pages have short titles and descriptions and invent no numbers', () => {
    for (const p of SITE_CONTENT) {
      expect(p.meta.title.length).toBeLessThanOrEqual(65)
      expect(p.meta.description.length).toBeLessThanOrEqual(170)
    }
    const text = JSON.stringify(SITE_CONTENT).toLowerCase()
    expect(text).not.toMatch(/\d+ ?%/)
    expect(text).not.toMatch(/autom[aá]tic[oa]s? (lembrete|mensage)|lembretes? autom[aá]tic/)
  })

  it('carries the sector into the sign-up link', () => {
    expect(signupFor('unhas')).toBe('/painel?conta=nova&setor=unhas')
    expect(signupFor()).toBe('/painel?conta=nova')
  })
})
