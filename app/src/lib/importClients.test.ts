import { describe, expect, it } from 'vitest'
import { fromFile, fromLines, fromTable, parseBirthday, parseCsv } from './importClients'

describe('importClients', () => {
  it('reads a Portuguese Excel CSV with quotes and accents', () => {
    const t = parseCsv('﻿Nome;Telemóvel;Email\r\n"Silva; Ana";912 345 678;ANA@mail.pt\r\nRui;+351 913 000 111;\r\n')
    expect(t).toEqual([['Nome', 'Telemóvel', 'Email'], ['Silva; Ana', '912 345 678', 'ANA@mail.pt'], ['Rui', '+351 913 000 111', '']])
    const r = fromTable(t)
    expect(r.rows.map(x => [x.name, x.key, x.email])).toEqual([['Silva; Ana', '351912345678', 'ana@mail.pt'], ['Rui', '351913000111', null]])
  })

  it('reads a Fresha-style export with first and last names, and skips the NIF column', () => {
    const r = fromFile('clients.csv', 'First Name,Last Name,NIF,Mobile Number,Date of Birth,Notes\nAna,Costa,123456789,912345678,1990-03-15,Gosta de franja\nAna,Costa,,912345678,,\nSem,Telefone,,,,\n')
    expect(r.rows).toEqual([{ name: 'Ana Costa', phone: '912345678', key: '351912345678', email: null, birthday_day: 15, birthday_month: 3, notes: 'Gosta de franja' }])
    expect(r.repeated).toBe(1)
    expect(r.skipped).toBe(1)
  })

  it('says nothing can be imported without a phone column', () => {
    const r = fromTable([['Nome', 'Email'], ['Ana', 'a@b.pt']])
    expect(r.rows).toEqual([])
    expect(r.skipped).toBe(1)
  })

  it('reads a phone contacts file (.vcf)', () => {
    const vcf = 'BEGIN:VCARD\r\nVERSION:3.0\r\nFN:João Marcos\r\nTEL;TYPE=WORK:265 000 000\r\nTEL;TYPE=CELL:+351 966 111 222\r\nBDAY:--0704\r\nEND:VCARD\r\nBEGIN:VCARD\r\nFN:Sem número\r\nEND:VCARD\r\n'
    const r = fromFile('contactos.vcf', vcf)
    expect(r.rows.map(x => [x.name, x.key, x.birthday_day, x.birthday_month])).toEqual([['João Marcos', '351966111222', 4, 7]])
  })

  it('reads pasted lines', () => {
    const r = fromLines('Ana Silva 912 345 678\nRui; 913000111; rui@mail.pt\nlinha sem número')
    expect(r.rows.map(x => [x.name, x.key, x.email])).toEqual([['Ana Silva', '351912345678', null], ['Rui', '351913000111', 'rui@mail.pt']])
    expect(r.skipped).toBe(1)
  })

  it('reads birthdays in the usual formats', () => {
    expect(parseBirthday('15/03')).toEqual({ day: 15, month: 3 })
    expect(parseBirthday('15-03-1990')).toEqual({ day: 15, month: 3 })
    expect(parseBirthday('1990-03-15')).toEqual({ day: 15, month: 3 })
    expect(parseBirthday('31/13')).toBeNull()
  })
})
