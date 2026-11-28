/**
 * Build-time render of the public site (scripts/prerender.mjs): the home page and one page per kind
 * of business (lib/industries.ts), so Google and link previews read the text without running
 * JavaScript. The browser then renders the app as usual.
 */
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import { INDUSTRIES, type IndustryId } from './lib/industries'

export function render(id?: IndustryId): string {
  return renderToString(<StaticRouter location={id ? `/${id}` : '/'}><LandingPage industry={id} /></StaticRouter>)
}

/** Each sector page's address and search/preview texts. */
export const pages = INDUSTRIES.map(i => ({ id: i.id, title: i.meta.title, description: i.meta.description }))
