/**
 * Importing a salon's client list (Clientes › Importar): a CSV or Excel export from another system
 * (BUK, Fresha, Booksy, Treatwell, a spreadsheet), a contacts file (.vcf) from the phone, or lines of
 * text pasted in. Columns are recognised by their names; each client is kept by phone number, like the
 * rest of the app. Nothing here talks to the server.
 */
import { waNumber } from './whatsapp'

export interface ImportRow {
  name: string; phone: string; key: string
  email: string | null
  birthday_day: number | null; birthday_month: number | null
  notes: string
}
export interface ImportResult { rows: ImportRow[]; skipped: number; repeated: number; columns: string[] }

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** Column names seen in exports, by field (compared without accents or punctuation). */
const FIELDS: Record<'name' | 'first' | 'last' | 'phone' | 'email' | 'birthday' | 'notes', RegExp> = {
  first: /^(first name|primeiro nome|nome proprio|given name)$/,
  last: /^(last name|apelido|ultimo nome|sobrenome|family name|surname)$/,
  name: /^(nome|name|cliente|client|customer|customer name|client name|nome do cliente|nome completo|full name|contacto|contact)$/,
  phone: /(telemovel|telefone|telem|phone|mobile|movel|celular|contacto telefonico|numero|whatsapp|tel)/,
  email: /(e ?mail|correio)/,
  birthday: /(aniversario|nascimento|birthday|date of birth|birth date|dob|data nasc)/,
  notes: /^(notas|nota|notes|note|observacoes|obs|comentarios|comments)$/,
}

/** Splits CSV text, with quotes, on the separator Excel used (; in Portugal, otherwise , or tab). */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '')
  const first = clean.split(/\r?\n/, 1)[0] ?? ''
  const sep = [';', '\t', ','].map(s => [s, first.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0]
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i]
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"' && cell === '') quoted = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && clean[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.map(r => r.map(c => c.trim())).filter(r => r.some(Boolean))
}

/** "15/03", "1990-03-15", "15-03-1990", "15.03" -> day and month. */
export function parseBirthday(v: string): { day: number; month: number } | null {
  const s = v.trim()
  let d = 0, m = 0
  let x = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s)
  if (x) { m = +x[2]; d = +x[3] }
  else if ((x = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/.exec(s))) { d = +x[1]; m = +x[2] }
  else return null
  return d >= 1 && d <= 31 && m >= 1 && m <= 12 ? { day: d, month: m } : null
}

/** Rows from a table with a header line. Without a recognisable phone column, nothing can be imported. */
export function fromTable(table: string[][]): ImportResult {
  const [head = [], ...body] = table
  const names = head.map(norm)
  const col = (f: keyof typeof FIELDS) => names.findIndex(n => FIELDS[f].test(n))
  // A name column must not be taken by a phone or email look-alike ("Contacto" is a name only if nothing else is).
  // Prefer a mobile column; never a tax number or an id that happens to say "número".
  const phoneCols = names.map((n, i) => [n, i] as const).filter(([n]) => FIELDS.phone.test(n) && !/nif|contribuinte|fiscal|id|codigo|postal/.test(n))
  const phone = (phoneCols.find(([n]) => /telemovel|mobile|movel|celular|whatsapp/.test(n)) ?? phoneCols[0])?.[1] ?? -1
  const email = col('email'), first = col('first'), last = col('last'), birthday = col('birthday'), notes = col('notes')
  let name = names.findIndex((n, i) => FIELDS.name.test(n) && i !== phone && i !== email)
  if (name < 0 && first < 0) name = names.findIndex((n, i) => /nome|name/.test(n) && i !== phone && i !== email)
  const columns = [name, first, last, phone, email, birthday, notes].filter(i => i >= 0).map(i => head[i])
  if (phone < 0) return { rows: [], skipped: body.length, repeated: 0, columns }
  return collect(body.map(r => ({
    name: name >= 0 ? r[name] ?? '' : [r[first] ?? '', last >= 0 ? r[last] ?? '' : ''].join(' '),
    phone: r[phone] ?? '', email: email >= 0 ? r[email] ?? '' : '',
    birthday: birthday >= 0 ? r[birthday] ?? '' : '', notes: notes >= 0 ? r[notes] ?? '' : '',
  })), columns)
}

/** A contacts file (.vcf) exported from the phone: name (FN) and the first mobile-looking number. */
export function fromVcf(text: string): ImportResult {
  const cards = text.replace(/\r\n[ \t]/g, '').split(/BEGIN:VCARD/i).slice(1)
  return collect(cards.map(c => {
    const line = (k: string) => [...c.matchAll(new RegExp(`^${k}(?:;[^:\\n]*)?:(.*)$`, 'gim'))].map(m => m[1].trim())
    const tels = line('TEL')
    const tel = tels.find(t => /^9/.test(t.replace(/\D/g, '').replace(/^(00)?351/, ''))) ?? tels[0] ?? ''
    const bday = line('BDAY')[0] ?? ''
    return { name: (line('FN')[0] ?? '').replace(/\\,/g, ','), phone: tel, email: line('EMAIL')[0] ?? '', birthday: bday.replace(/^--(\d{2})-?(\d{2})$/, '2000-$1-$2'), notes: '' }
  }), ['Nome', 'Telemóvel'])
}

/** Pasted lines: "Ana Silva 912 345 678" or "Ana Silva; 912345678; ana@mail.pt". */
export function fromLines(text: string): ImportResult {
  return collect(text.split(/\r?\n/).filter(l => l.trim()).map(l => {
    const phone = /(?:\+|00)?[\d][\d\s.-]{7,}\d/.exec(l)?.[0] ?? ''
    const email = /[^\s;,]+@[^\s;,]+\.[^\s;,]+/.exec(l)?.[0] ?? ''
    const name = l.replace(phone, ' ').replace(email, ' ').replace(/[;,\t]+/g, ' ').replace(/\s+/g, ' ').trim()
    return { name, phone, email, birthday: '', notes: '' }
  }), ['Nome', 'Telemóvel'])
}

/** Reads a file by its extension. */
export function fromFile(fileName: string, text: string): ImportResult {
  if (/\.vcf$/i.test(fileName) || /^BEGIN:VCARD/im.test(text.slice(0, 200))) return fromVcf(text)
  return fromTable(parseCsv(text))
}

function collect(raw: { name: string; phone: string; email: string; birthday: string; notes: string }[], columns: string[]): ImportResult {
  const seen = new Set<string>()
  const rows: ImportRow[] = []
  let skipped = 0, repeated = 0
  for (const r of raw) {
    const key = waNumber(r.phone)
    if (key.length < 11 || key.length > 15) { skipped++; continue }
    if (seen.has(key)) { repeated++; continue }
    seen.add(key)
    const b = parseBirthday(r.birthday)
    const email = r.email.trim().toLowerCase()
    rows.push({
      name: r.name.replace(/\s+/g, ' ').trim().slice(0, 120) || 'Cliente', phone: r.phone.trim(), key,
      email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : null,
      birthday_day: b?.day ?? null, birthday_month: b?.month ?? null,
      notes: r.notes.trim().slice(0, 2000),
    })
  }
  return { rows, skipped, repeated, columns }
}
