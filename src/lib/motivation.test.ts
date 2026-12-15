import { describe, expect, it } from 'vitest'
import {
  answersIn,
  answersPerDay,
  examCountdown,
  examDateOf,
  formatGoal,
  kontoGoal,
  streakInfo,
  type RoundLike,
} from './motivation.ts'

/** local time in Berlin (tests run with TZ=Europe/Berlin) */
const at = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString()

const learn = (createdAt: string, answered: number, repeated = 0): RoundLike => ({
  mode: 'learn',
  createdAt,
  details: { answered, repeated },
})

describe('answersIn', () => {
  it('counts the answers of every mode', () => {
    expect(answersIn({ mode: 'millionaire', createdAt: at(1, 10), details: { answers: [1, 2, 3] } })).toBe(3)
    expect(answersIn(learn(at(1, 10), 12, 3))).toBe(15)
    expect(answersIn({ mode: 'weakness', createdAt: at(1, 10), details: { answered: 4 } })).toBe(4)
    expect(answersIn({ mode: 'exam', createdAt: at(1, 10), details: { answered: 18 } })).toBe(18)
    expect(answersIn({ mode: 'survival', createdAt: at(1, 10), details: { answered: 7 } })).toBe(7)
    expect(answersIn({ mode: 'carryover', createdAt: at(1, 10), details: {} })).toBe(0)
    expect(answersIn({ mode: 'badge', createdAt: at(1, 10), details: null })).toBe(0)
  })
})

describe('streakInfo', () => {
  it('counts days with at least 10 answers, a learning day ending at 4:00', () => {
    const perDay = answersPerDay([
      learn(at(12, 9), 10),
      learn(at(13, 23), 6),
      learn(at(14, 2), 4), // 2:00 at night still belongs to the 13th
      learn(at(14, 18), 12),
      learn(at(15, 8), 3),
    ])
    expect(perDay.get('2026-12-13')).toBe(10)
    expect(streakInfo(perDay, '2026-12-15')).toEqual({ current: 3, longest: 3, today: 3, todayDone: false })
  })

  it('includes today once it is done and breaks after a missed day', () => {
    const perDay = answersPerDay([
      learn(at(10, 9), 20),
      learn(at(12, 9), 10),
      learn(at(13, 9), 10),
      learn(at(14, 9), 10),
    ])
    expect(streakInfo(perDay, '2026-12-14')).toMatchObject({ current: 3, longest: 3, todayDone: true })
    expect(streakInfo(perDay, '2026-12-16')).toMatchObject({ current: 0, longest: 3, today: 0 })
  })
})

describe('goals', () => {
  it('starts with the million and continues 2, 5, 10 million …', () => {
    expect(kontoGoal(0)).toBe(1_000_000)
    expect(kontoGoal(999_999)).toBe(1_000_000)
    expect(kontoGoal(1_000_000)).toBe(2_000_000)
    expect(kontoGoal(3_000_000)).toBe(5_000_000)
    expect(kontoGoal(5_000_000)).toBe(10_000_000)
    expect(kontoGoal(12_000_000)).toBe(20_000_000)
    expect(formatGoal(1_000_000)).toBe('Million')
    expect(formatGoal(2_000_000)).toBe('2 Mio. €')
    expect(formatGoal(10_000_000)).toBe('10 Mio. €')
  })
})

describe('exam countdown', () => {
  it('prefers the date from the app over subjects.json', () => {
    const subject = { id: 'statik', examDate: '2027-02-10' }
    expect(examDateOf(subject, {})).toBe('2027-02-10')
    expect(examDateOf(subject, { statik: '2027-02-03' })).toBe('2027-02-03')
    expect(examDateOf({ id: 'bwl', examDate: null }, {})).toBeNull()
  })

  it('counts the days and hides past exams', () => {
    expect(examCountdown('2026-12-27', '2026-12-15')).toEqual({ days: 12, text: 'Prüfung in 12 Tagen' })
    expect(examCountdown('2026-12-16', '2026-12-15')?.text).toBe('Prüfung morgen')
    expect(examCountdown('2026-12-15', '2026-12-15')?.text).toBe('Prüfung heute')
    expect(examCountdown('2026-12-14', '2026-12-15')).toBeNull()
    expect(examCountdown(null, '2026-12-15')).toBeNull()
  })
})
