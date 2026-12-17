import { describe, expect, it } from 'vitest'
import { parseCsv } from '../lib/csv'
import { numberedToMarked, pinyinKey } from '../lib/pinyin'
import { studyDay, studyDayStart } from '../lib/studyDay'

describe('studyDay', () => {
  it('counts 00:00–05:59 as the previous day', () => {
    expect(studyDay(new Date(2026, 11, 17, 5, 59))).toBe('2026-12-16')
    expect(studyDay(new Date(2026, 11, 17, 6, 0))).toBe('2026-12-17')
    expect(studyDay(new Date(2026, 11, 17, 23, 0))).toBe('2026-12-17')
  })
  it('crosses month and year boundaries', () => {
    expect(studyDay(new Date(2027, 0, 1, 2, 0))).toBe('2026-12-31')
  })
  it('returns the 6 AM start', () => {
    expect(new Date(studyDayStart(new Date(2026, 11, 17, 3, 0).getTime())).getDate()).toBe(16)
    expect(new Date(studyDayStart(new Date(2026, 11, 17, 3, 0).getTime())).getHours()).toBe(6)
  })
})

describe('pinyin', () => {
  it('converts numbered pinyin', () => {
    expect(numberedToMarked('ni3 hao3')).toBe('nǐ hǎo')
    expect(numberedToMarked('xie4 xie5')).toBe('xiè xie')
    expect(numberedToMarked('lv4')).toBe('lǜ')
    expect(numberedToMarked('gou3')).toBe('gǒu')
    expect(numberedToMarked('dui4')).toBe('duì')
    expect(numberedToMarked('Zhong1')).toBe('Zhōng')
  })
  it('leaves marked pinyin alone', () => {
    expect(numberedToMarked('hàn yǔ')).toBe('hàn yǔ')
  })
  it('builds a tone-free key', () => {
    expect(pinyinKey('Nǐ hǎo')).toBe('nihao')
    expect(pinyinKey('ni3 hao3')).toBe('nihao')
  })
})

describe('parseCsv', () => {
  it('handles quotes, commas, CRLF and BOM', () => {
    const rows = parseCsv('\uFEFFa,b\r\n"x, y","say ""hi"""\r\n\r\n')
    expect(rows).toEqual([['a', 'b'], ['x, y', 'say "hi"']])
  })
})
