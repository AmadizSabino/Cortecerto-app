/**
 * Build-time render of the public site (scripts/prerender.mjs): the home page and one page per kind
 * of business (lib/industries.ts), so Google and link previews read the text without running
 * JavaScript. The browser then renders the app as usual.
 */
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import LandingPage, { FAQ } from './pages/LandingPage'
import { INDUSTRIES, type IndustryId } from './lib/industries'
import SitePage from './pages/SitePage'
import { SITE_PAGES } from './lib/sitePages'

export function render(id?: IndustryId): string {
  return renderToString(<StaticRouter location={id ? `/${id}` : '/'}><LandingPage industry={id} /></StaticRouter>)
}

/** Each sector page's address and search/preview texts. */
export const pages = INDUSTRIES.map(i => ({ id: i.id, title: i.meta.title, description: i.meta.description, faq: [...i.faq, ...FAQ] }))

/** The questions shown on the home page, for search engines' question-and-answer results. */
export const homeFaq = FAQ

/** The feature, price and "who we are" pages (lib/sitePages.ts). */
export const sitePages = SITE_PAGES.map(p => ({ id: p.id, title: p.meta.title, description: p.meta.description, faq: p.faq,
  html: () => renderToString(<StaticRouter location={`/${p.id}`}><SitePage page={p} /></StaticRouter>) }))
