// Writes dist/landing.html: the app shell with the landing page already rendered inside #root,
// plus structured data for search engines. The Worker serves it for "/" (worker/meta.ts).
// dist/index.html stays an empty shell, so other routes (/painel, /s/...) never flash the landing.
import { readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const dist = resolve('dist')
const { render, pages, homeFaq, sitePages } = await import(pathToFileURL(resolve('dist-ssr/prerender.js')).href)
const shell = readFileSync(resolve(dist, 'index.html'), 'utf8')
if (!shell.includes('<div id="root"></div>')) throw new Error('index.html has no empty #root')

const ld = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'CorteCerto',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web, iOS, Android',
  inLanguage: 'pt-PT',
  description: 'Software de marcações online para barbearias, cabeleireiros, unhas, estética, depilação, massagens, spas, quiropraxia, osteopatia e fisioterapia em Portugal: agenda online, lembretes por WhatsApp, fila de espera e ferramentas de IA.',
  offers: { '@type': 'Offer', price: '19.90', priceCurrency: 'EUR', description: 'Por mês, mais IVA. 30 dias grátis, sem cartão.' },
  publisher: { '@type': 'Organization', name: 'Amadiz Sabino Consulting, Lda.' },
}
const ORIGIN = 'https://cortecerto.pt'
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/** The shell with the page rendered inside #root, its own address for search engines and, for sectors, its own texts. */
/** The page's "Perguntas" as schema.org FAQPage, so Google and AI assistants read them as answers. */
const faqLd = (faq) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) })
// JSON inside <script>: "<" escaped so no text can close the tag.
const ldTag = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`

function build(body, { path, title, description, image, faq }) {
  let html = shell
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`)
    .replace('</head>', `<link rel="canonical" href="${ORIGIN}${path}" />${image ? `<link rel="preload" as="image" href="${image}" fetchpriority="high" />` : ''}${ldTag({ ...ld, url: ORIGIN + path })}${faq?.length ? ldTag(faqLd(faq)) : ''}</head>`)
  if (title) {
    html = html
      .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
      .replace(/(<meta name="description" content=")[^"]*"/, `$1${esc(description)}"`)
      .replace(/(<meta property="og:title" content=")[^"]*"/, `$1${esc(title)}"`)
      .replace(/(<meta property="og:description" content=")[^"]*"/, `$1${esc(description)}"`)
      .replace(/(<meta name="twitter:title" content=")[^"]*"/, `$1${esc(title)}"`)
      .replace(/(<meta name="twitter:description" content=")[^"]*"/, `$1${esc(description)}"`)
  }
  return html
}

// "/" -> dist/landing.html (served at /landing); "/unhas" -> dist/setor/unhas.html (served at /setor/unhas). See worker/meta.ts.
const home = build(render(), { path: '/', faq: homeFaq })
writeFileSync(resolve(dist, 'landing.html'), home)
mkdirSync(resolve(dist, 'setor'), { recursive: true })
for (const p of pages) {
  const html = build(render(p.id), { path: `/${p.id}`, title: p.title, description: p.description, image: `/setores/${p.id}.webp`, faq: p.faq })
  if (!html.includes(`<title>${esc(p.title)}</title>`)) throw new Error(`prerender: no title for ${p.id}`)
  writeFileSync(resolve(dist, 'setor', `${p.id}.html`), html)
}
// "/preco" -> dist/pagina/preco.html (served at /pagina/preco). See worker/meta.ts.
mkdirSync(resolve(dist, 'pagina'), { recursive: true })
for (const p of sitePages) {
  const html = build(p.html(), { path: `/${p.id}`, title: p.title, description: p.description, faq: p.faq })
  if (!html.includes(`<title>${esc(p.title)}</title>`)) throw new Error(`prerender: no title for ${p.id}`)
  writeFileSync(resolve(dist, 'pagina', `${p.id}.html`), html)
}
rmSync(resolve('dist-ssr'), { recursive: true, force: true })
console.log(`prerender: dist/landing.html (${Math.round(home.length / 1024)} KB), ${pages.length} sector pages in dist/setor/ and ${sitePages.length} pages in dist/pagina/`)
