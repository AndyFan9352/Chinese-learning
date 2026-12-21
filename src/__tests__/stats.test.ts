import { describe, expect, it } from 'vitest'
import type { SrsCard } from '../db/types'
import { addDays, addMonths, computeStreak, forecast, monthGrid, weekStart } from '../lib/stats'
import { newCard } from '../lib/srs'

const met = (...days: string[]) => days.map((day) => ({ day, goalMet: true }))

describe('day helpers', () => {
  it('adds days across months and finds Monday', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(weekStart('2026-12-17')).toBe('2026-12-14') // Thursday → Monday
    expect(weekStart('2026-12-20')).toBe('2026-12-14') // Sunday
    expect(weekStart('2026-12-21')).toBe('2026-12-21')
  })
})

describe('computeStreak', () => {
  it('counts consecutive goal days and today only once met', () => {
    const s = computeStreak(met('2026-12-14', '2026-12-15', '2026-12-16'), '2026-12-17')
    expect(s.current).toBe(3)
    expect(s.todayDone).toBe(false)
    expect(computeStreak(met('2026-12-15', '2026-12-16', '2026-12-17'), '2026-12-17').current).toBe(3)
  })
  it('uses the weekly freeze for one missed day', () => {
    const s = computeStreak(met('2026-12-14', '2026-12-15', '2026-12-17'), '2026-12-18')
    expect(s.current).toBe(3)
    expect([...s.frozenDays]).toEqual(['2026-12-16'])
    expect(s.freezeLeft).toBe(0)
  })
  it('breaks on a second missed day in the same week', () => {
    const s = computeStreak(met('2026-12-14', '2026-12-17'), '2026-12-18')
    expect(s.current).toBe(1)
    expect(s.longest).toBe(1)
  })
  it('gives a new freeze each week without stacking', () => {
    // Week 1 (Dec 7–13): every day met, freeze unused. Week 2: miss 15th and 16th.
    const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14']
    const s = computeStreak(met(...days), '2026-12-17')
    expect(s.frozenDays.has('2026-12-15')).toBe(true)
    expect(s.current).toBe(0)
    expect(s.longest).toBe(8)
    // The next week starts with a fresh freeze.
    expect(computeStreak(met(...days), '2026-12-21').freezeLeft).toBe(1)
  })
  it('keeps the streak through a missed day on a fresh week', () => {
    const s = computeStreak(met('2026-12-18', '2026-12-19', '2026-12-20', '2026-12-22'), '2026-12-23')
    expect(s.current).toBe(4)
    expect(s.frozenDays.has('2026-12-21')).toBe(true)
  })
  it('handles an empty history', () => {
    expect(computeStreak([], '2026-12-17')).toMatchObject({ current: 0, longest: 0, freezeLeft: 1 })
  })
})

describe('calendar and forecast', () => {
  it('lays out a month Monday-first with padding', () => {
    const rows = monthGrid([{ day: '2026-12-16', reviews: 25, newCards: 5, goalMet: true, readings: 1 }], '2026-12', '2026-12-17', new Set(['2026-12-10']))
    // 1 Dec 2026 is a Tuesday: one blank before it.
    expect(rows[0][0]).toBeNull()
    expect(rows[0][1]?.day).toBe('2026-12-01')
    expect(rows.flat().filter(Boolean)).toHaveLength(31)
    expect(rows.every((r) => r.length === 7)).toBe(true)
    const cell = rows.flat().find((c) => c?.day === '2026-12-16')
    expect(cell).toMatchObject({ reviews: 25, readings: 1, goalMet: true, future: false })
    expect(rows.flat().find((c) => c?.day === '2026-12-10')?.frozen).toBe(true)
    expect(rows.flat().find((c) => c?.day === '2026-12-18')?.future).toBe(true)
  })
  it('steps months across years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
    expect(addMonths('2026-03', -14)).toBe('2025-01')
  })
  it('puts overdue cards on today and skips new cards', () => {
    const now = new Date(2026, 11, 17, 10).getTime()
    const card = (due: number, state = 2): SrsCard => ({ ...newCard('word', String(due), now), state, due })
    const f = forecast([card(now - 86400_000 * 3), card(now + 86400_000), card(now + 86400_000, 0), card(now + 86400_000 * 30)], now, 6, 7)
    expect(f.map((d) => d.count)).toEqual([1, 1, 0, 0, 0, 0, 0])
    expect(f[0].day).toBe('2026-12-17')
  })
})
